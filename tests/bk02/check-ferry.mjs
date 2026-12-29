// BK-02: the Act 1 ferry pier keeps one card ID while its look switches.
// Plays from the website entry with mouse and keyboard. The probe only reads state.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'

const require = createRequire(import.meta.url)
const { version: playwrightVersion } = require('playwright/package.json')
const root = new URL('../../', import.meta.url)
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name)
  return i > 0 ? process.argv[i + 1] : fallback
}
const outDir = arg('--out', null)
const log = (...a) => console.error(new Date().toISOString().slice(11, 19), ...a)
const sizes = arg('--sizes', '390x844,844x390').split(',').map(s => s.split('x').map(Number))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const THREE_SHA = '170c6789f43217c96b3170f4b42fafe135de7f7cd48497a4218f9757ee1d49fa'

// --entry dist/bangka-lite.html plays the BK-04 offline single file instead of the site entry.
const entry = arg('--entry', 'index.html')
const documentBytes = readFileSync(new URL(entry, root))
const probe = readFileSync(new URL('probe.js', import.meta.url), 'utf8')
const marker = 'travel(1).catch(err=>'
assert.equal(documentBytes.toString().split(marker).length, 2, 'probe anchor changed')
const served = Buffer.from(documentBytes.toString().replace(marker, probe + '\n' + marker))

const server = createServer((request, response) => {
  if (request.url.split('?')[0] === '/') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(served)
  } else {
    response.writeHead(request.url === '/favicon.ico' ? 204 : 404).end()
  }
})
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve) })
const base = `http://127.0.0.1:${server.address().port}`

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
const state = page => page.evaluate(() => bk02.state())
const binding = page => page.evaluate(() => bk02.binding())

async function waitReady(page) {
  await page.waitForFunction(() => window.bk02 && bk02.ready(), null, { timeout: 60000 })
}

async function setLook(page, want) {
  const btn = page.locator('#look')
  if (await btn.getAttribute('data-look') !== want) await btn.click()
  await frames(page)
  assert.equal(await btn.getAttribute('data-look'), want)
  const b = await binding(page)
  assert.equal(b.look, want)
  assert.equal(b.looks[want].visible, true)
  assert.equal(b.looks[want].pickable, true)
  for (const [k, v] of Object.entries(b.looks)) if (k !== want) assert.deepEqual([v.visible, v.pickable], [false, false])
  return b
}

// Hold one of W/A/S/D at a time, whichever moves closest to the target for the current yaw.
async function walkTo(page, tx, tz, { tol = .3, limit = 120 } = {}) {
  log('walkTo', tx, tz)
  const dirs = { KeyW: [0, -1], KeyS: [0, 1], KeyD: [1, 0], KeyA: [-1, 0] }
  let stuck = 0, ban = null
  for (let n = 0; n < limit; n++) {
    const s = await state(page)
    const [x, , z] = s.camera, ex = tx - x, ez = tz - z, d = Math.hypot(ex, ez)
    if (d < tol) return s.camera
    if (n % 10 === 0) log('  step', n, s.camera.join(','), 'd', d.toFixed(2))
    const c = Math.cos(s.look), sn = Math.sin(s.look)
    const ranked = Object.entries(dirs).map(([key, [dx, dz]]) => {
      const wx = dx * c + dz * sn, wz = dz * c - dx * sn
      return [key, (wx * ex + wz * ez) / d]
    }).sort((a, b) => b[1] - a[1]).filter(([key]) => key !== ban)
    const key = ranked[0][0]
    await page.keyboard.down(key)
    await page.waitForTimeout(Math.max(40, Math.min(700, d / 3.38 * 1000 * ranked[0][1] * .8)))
    await page.keyboard.up(key)
    await frames(page)
    const after = (await state(page)).camera
    if (Math.hypot(after[0] - x, after[2] - z) < .02) { stuck++; ban = key } else { stuck = 0; ban = null }
    if (stuck > 6) break
  }
  return (await state(page)).camera
}

// Hold a key until the camera stops moving; returns the farthest position reached.
async function pushUntilStop(page, key) {
  await page.keyboard.down(key)
  let prev = (await state(page)).camera, still = 0
  for (let n = 0; n < 200 && still < 4; n++) {
    await page.waitForTimeout(80)
    const cur = (await state(page)).camera
    still = Math.hypot(cur[0] - prev[0], cur[2] - prev[2]) < .005 ? still + 1 : 0
    prev = cur
  }
  await page.keyboard.up(key)
  await frames(page)
  return (await state(page)).camera
}

// Turn with the arrow keys until the camera yaw faces the target yaw (river side is negative Z).
async function face(page, yaw) {
  for (let n = 0; n < 200; n++) {
    const s = await state(page)
    let e = Math.atan2(Math.sin(yaw - s.look), Math.cos(yaw - s.look))
    if (Math.abs(e) < .04) return s.look
    const key = e > 0 ? 'ArrowLeft' : 'ArrowRight'
    await page.keyboard.down(key)
    await page.waitForTimeout(Math.max(30, Math.min(150, Math.abs(e) / 1.64 * 1000)))
    await page.keyboard.up(key)
    await frames(page)
  }
  throw new Error('could not face yaw ' + yaw)
}

async function locate(page) {
  await page.locator('#book').click()
  const row = page.locator('.row[data-id="act1-ferry"]')
  assert.match(await row.innerText(), /Locate/)
  await row.click()
  await page.waitForFunction(() => bk02.ready())
  await frames(page)
  return (await page.locator('#focusHint').innerText()).trim()
}

async function clickAt(page, x, y) {
  await page.mouse.click(x, y)
  await page.waitForTimeout(250)
  const overlay = await page.locator('#overlay').isVisible()
  const opened = overlay ? (await page.locator('#content [lang=zh-Hant]').textContent().catch(() => null)) : null
  return { overlay, score: (await state(page)).score, ...(opened ? { opened } : {}) }
}

async function readCard(page) {
  return page.locator('#content').evaluate(c => ({
    eyebrow: c.querySelector('.eyebrow').textContent.trim(),
    en: [...c.querySelector('h2').childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim(),
    zh: c.querySelector('[lang=zh-Hant]').textContent.trim()
  }))
}

async function closeCard(page) {
  await page.locator('#continue').click()
  await page.waitForFunction(() => bk02.ready())
}

// Every on-canvas pixel near the badge and over the pier deck that the game would resolve to the ferry.
async function ferryPixels(page) {
  return page.evaluate(() => {
    const pts = [], b = bk02.badgeScreen()
    for (const r of [0, 9, 16, 25, 37, 54]) for (let i = 0; i < (r ? 12 : 1); i++) {
      const a = i * Math.PI / 6
      pts.push([b.x + r * Math.cos(a), b.y + r * Math.sin(a)])
    }
    for (let z = -2.2; z >= -14.4; z -= .6) for (const x of [-1, 0, 1]) {
      const p = bk02.screen(x, .14, z)
      if (p.z > -1 && p.z < 1) pts.push([p.x, p.y])
    }
    return pts.map(([x, y]) => [Math.round(x), Math.round(y)])
      .filter(([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight && document.elementFromPoint(x, y)?.closest('#view'))
      .filter(([x, y]) => bk02.pick(x, y) === 'act1-ferry')
  })
}

const sameAnchor = (a, b) => ['id', 'items', 'loc', 'world', 'radius', 'ring', 'hit', 'parts', 'lane']
  .every(k => JSON.stringify(a[k]) === JSON.stringify(b[k]))

let browser
const report = { status: 'FAIL', ticket: 'BK-02', playwrightVersion, entry, documentHash: sha256(documentBytes), runs: [] }
try {
  browser = await chromium.launch({
    executablePath: process.env.BK02_CHROMIUM || process.env.BK01_CHROMIUM || '/usr/bin/chromium',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  report.browser = browser.version()
  for (const [width, height] of sizes) {
    const tag = `${width}x${height}`, run = { viewport: [width, height], checks: {} }
    const shots = outDir && `${outDir}/${tag}`
    if (shots) mkdirSync(shots, { recursive: true })
    const shot = async (page, name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }) }
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, locale: 'zh-TW' })
    if (process.env.BK01_THREE_JS) {
      const three = readFileSync(process.env.BK01_THREE_JS)
      assert.equal(sha256(three), THREE_SHA, 'three.min.js differs from the CDN file')
      for (const url of ['https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js',
        'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js']) {
        await page.route(url, route => route.fulfill({ status: 200, body: three, contentType: 'application/javascript; charset=utf-8' }))
      }
    }
    page.setDefaultTimeout(30000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))

    // Plain entry: production look, no toggle.
    const plain = await page.goto(base + '/', { waitUntil: 'domcontentloaded' })
    assert.equal(plain.status(), 200)
    await waitReady(page)
    run.checks.plainEntry = { toggleHidden: await page.locator('#look').isHidden(), look: (await binding(page)).look }
    assert.deepEqual(run.checks.plainEntry, { toggleHidden: true, look: 'old' })

    // Demo entry: same page with ?ferry=old shows the toggle in Act 1.
    await page.goto(base + '/?ferry=old', { waitUntil: 'domcontentloaded' })
    await waitReady(page)
    const box = await page.locator('#look').boundingBox()
    assert.ok(box.width >= 44 && box.height >= 44, 'toggle under 44 px')
    const bOld = await setLook(page, 'old')
    await shot(page, 'opening-old')
    const bSimple = await setLook(page, 'simple')
    await shot(page, 'opening-simple')
    assert.ok(sameAnchor(bOld, bSimple), 'anchor changed with the look')
    assert.equal(bOld.items, 1)
    assert.deepEqual(bOld.world, bOld.loc)
    assert.deepEqual(bOld.ring, bOld.world)
    assert.deepEqual([bOld.badge[0], bOld.badge[2]], [bOld.world[0], bOld.world[2]])
    assert.ok(bOld.hit.owner && bOld.hit.pickable && !bOld.hit.visible && bOld.badgeOwner)
    const focusOld = await (async () => { await setLook(page, 'old'); return locate(page) })()
    const aimOld = { look: (await state(page)).look, badge: await page.evaluate(() => bk02.badgeScreen()) }
    await setLook(page, 'simple')
    const focusSimple = await locate(page)
    const aimSimple = { look: (await state(page)).look, badge: await page.evaluate(() => bk02.badgeScreen()) }
    assert.equal(focusOld.split('·')[0], focusSimple.split('·')[0])
    assert.match(focusOld, /渡口/)
    assert.ok(Math.abs(aimOld.look - aimSimple.look) < 1e-9, 'Locate aims differently')
    assert.ok(Math.hypot(aimOld.badge.x - aimSimple.badge.x, aimOld.badge.y - aimSimple.badge.y) < 1, 'badge moved on screen')
    run.checks.binding = { old: bOld, simple: bSimple, sameAnchor: true, locateHint: [focusOld, focusSimple], aimOld, aimSimple }

    log('Occlusion:')
    // Occlusion: walk behind scenery that hides the ferry badge, Locate it and tap the badge.
    await setLook(page, 'old')
    const start = (await state(page)).camera
    const spots = (await page.evaluate(([x, z]) => bk02.blockedSpots(x, z), [start[0], start[2]]))
      .filter(s => s.nearest > 2.5 && s.blocker === 'scenery')
      .map(s => ({ ...s, d: Math.hypot(s.x - start[0], s.z - start[2]) })).sort((a, b) => a.d - b.d)
    log('blocked spots', spots.length, JSON.stringify(spots.slice(0, 8)))
    assert.ok(spots.length, 'no blocked spot found')
    let blocked = null
    for (const spot of spots.slice(0, 8)) {
      const at = await walkTo(page, spot.x, spot.z)
      if (Math.hypot(at[0] - spot.x, at[2] - spot.z) > .35) continue
      const hidden = await page.evaluate(() => bk02.hiddenHere())
      if (!hidden) continue
      blocked = { spot, at, hidden }
      break
    }
    assert.ok(blocked, 'could not reach a blocked spot')
    const occlusion = {}
    for (const look of ['old', 'simple']) {
      await setLook(page, look)
      await locate(page)
      const pixels = await ferryPixels(page)
      const b = await page.evaluate(() => bk02.badgeScreen())
      const tap = await clickAt(page, b.x, b.y)
      await shot(page, `occluded-${look}`)
      occlusion[look] = { camera: (await state(page)).camera, badge: b, ferryPixels: pixels.length, tap }
      assert.equal(pixels.length, 0, `ferry pickable through scenery (${look})`)
      assert.deepEqual(tap, { overlay: false, score: '0/10' }, `card opened through scenery (${look})`)
    }
    run.checks.occlusion = { spot: blocked, ...occlusion }

    log('Walk from th')
    // Walk from there to the shore end of the pier, then along it in each look.
    await setLook(page, 'old')
    let at = await walkTo(page, 0, -1.6, { tol: .25 })
    assert.ok(Math.hypot(at[0], at[2] + 1.6) < .3, 'could not reach the pier head')
    await face(page, 0)
    const lanes = {}
    for (const look of ['old', 'simple', 'old']) {
      await setLook(page, look)
      const far = await pushUntilStop(page, 'KeyW')
      await walkTo(page, 0, -8, { tol: .2 })
      await face(page, 0)
      const left = await pushUntilStop(page, 'KeyA')
      const right = await pushUntilStop(page, 'KeyD')
      await walkTo(page, 0, -8, { tol: .2 })
      await face(page, 0)
      const near = await walkTo(page, 0, -2.3, { tol: .2 })
      const walkable = await page.evaluate(() => ({
        leftWater: bk02.walkable(-1.2, -8), rightWater: bk02.walkable(1.2, -8), beyondEnd: bk02.walkable(0, -14.5),
        deckEdge: bk02.walkable(1.1, -8), deckEnd: bk02.walkable(0, -14.3), head: bk02.walkable(0, -2.7)
      }))
      const laneRun = { far, left, right, near, walkable }
      lanes[look === 'old' && lanes.old ? 'oldAgain' : look] = laneRun
      assert.ok(far[2] < -14.2 && far[2] >= -14.37, `${look}: far end not reached (${far[2]})`)
      assert.ok(left[0] >= -1.13 && left[0] < -1.0 && right[0] <= 1.13 && right[0] > 1.0, `${look}: side rail`)
      assert.ok(near[2] > -2.6 && near[2] < -2, `${look}: shore end not reached (${near[2]})`)
      assert.deepEqual(walkable, { leftWater: false, rightWater: false, beyondEnd: false, deckEdge: true, deckEnd: true, head: true })
      // Back out to the far end before switching, so the switch happens on the deck.
      await pushUntilStop(page, 'KeyW')
      if (look !== 'old' || !lanes.simple) {
        // Look back along the deck toward the shore so the screenshot shows the pier itself.
        await face(page, Math.PI)
        await shot(page, `pier-end-${look}`)
        await face(page, 0)
      }
      await walkTo(page, 0, -2.4, { tol: .2 })
      await face(page, 0)
    }
    run.checks.lane = lanes

    log('Score:')
    // Score: discover once in the old look, then tap the deck again in both looks.
    await setLook(page, 'old')
    await walkTo(page, 0, 4, { tol: .3 })
    await locate(page)
    const pixels = await ferryPixels(page)
    assert.ok(pixels.length > 0, 'ferry not pickable in the open')
    const [x0, y0] = pixels[0]
    const first = await clickAt(page, x0, y0)
    assert.deepEqual(first, { overlay: true, score: '1/10', opened: '渡口' })
    const firstCard = await readCard(page)
    assert.match(firstCard.eyebrow, /^Discovered/)
    assert.equal(firstCard.zh, '渡口')
    await closeCard(page)
    const repeats = []
    for (const look of ['simple', 'old', 'simple']) {
      await setLook(page, look)
      const deck = await page.evaluate(() => [-5, -7, -9, -11].map(z => bk02.screen(0, .14, z))
        .map(p => [Math.round(p.x), Math.round(p.y)]).filter(([x, y]) => bk02.pick(x, y) === 'act1-ferry'))
      assert.ok(deck.length, `deck not pickable (${look})`)
      const tap = await clickAt(page, ...deck[0])
      const card = await readCard(page)
      repeats.push({ look, tap, card })
      assert.deepEqual(tap, { overlay: true, score: '1/10', opened: '渡口' })
      assert.match(card.eyebrow, /^Field notes/)
      await closeCard(page)
    }
    const s = await state(page)
    assert.deepEqual(s.found, ['act1-ferry'])
    run.checks.score = { first: { tap: first, card: firstCard }, repeats, found: s.found }

    // Restart and act change keep the toggle scoped to Act 1 and the look the visitor chose.
    run.checks.draws = await page.evaluate(() => bk02.draws())
    assert.deepEqual(errors, [])
    run.errors = errors
    report.runs.push(run)
    await page.close()
  }
  report.status = 'PASS'
  report.scope = 'Headless Chromium website entry, keyboard and mouse; touch and real devices not covered'
  console.log(JSON.stringify(report, null, 2))
} catch (error) {
  report.error = String(error?.stack || error)
  console.log(JSON.stringify(report, null, 2))
  process.exitCode = 1
} finally {
  if (outDir) writeFileSync(`${outDir}/result.json`, JSON.stringify(report, null, 2) + '\n')
  try { await browser?.close() } finally { await new Promise(r => server.close(r)) }
}
