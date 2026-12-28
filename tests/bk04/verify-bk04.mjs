// BK-04 offline single-file verification.
//
// Opens the committed dist/bangka-lite.html from file:// with the browser offline and every
// non-file request aborted, then:
//   1. rebuilds the artifact in memory and checks it matches dist/ (size, shared DATA, edits);
//   2. cold-opens it N times (fresh browser process + empty profile each time) on a desktop
//      viewport and on a Pixel 7 emulation, recording load/engine/first-frame/unlock/first-input;
//   3. replays the BK-01 accepted 24- and 40-point routes (docs/bangka-3d/bk01/act1-fix/routes)
//      through website inputs only (journal, Locate, pointer click, Next, review, restart) and
//      compares IDs, per-act scores, landmarks, all DOM card fields, settlement and restart.
// The tested file is never modified or instrumented. Exit code is non-zero if any functional
// check fails; the 5-second open budget is reported per run with an explicit verdict.
//
//   npm ci --prefix tests/bk04
//   node tests/bk04/verify-bk04.mjs --out /tmp/bk04-run [--chromium /path/chromium] [--opens 5] [--rounds 2]
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { arch, cpus, platform, release } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium, devices } from 'playwright'
import { buildLite } from '../../scripts/build-bk04.mjs'

const require = createRequire(import.meta.url)
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const LITE = resolve(ROOT, 'dist/bangka-lite.html')
const LITE_MANIFEST = resolve(ROOT, 'dist/bangka-lite.manifest.json')
const BASELINE = resolve(ROOT, 'docs/bangka-3d/bk01/act1-fix/routes')
const BUDGET_MS = 5000
const MAX_BYTES = 2_000_000
const LAUNCH_ARGS = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']

function option(name, fallback) {
  const i = process.argv.indexOf(name)
  return i > 0 ? process.argv[i + 1] : fallback
}
const OUT = option('--out')
assert.ok(OUT, 'pass --out <new evidence directory>')
assert.ok(!existsSync(OUT), `--out ${OUT} must not exist yet`)
const CHROMIUM = option('--chromium', process.env.BK04_CHROMIUM || '/usr/bin/chromium')
const OPENS = Number(option('--opens', 5))
const ROUNDS = Number(option('--rounds', 2))
mkdirSync(OUT, { recursive: true })

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const save = (name, value) => writeFileSync(resolve(OUT, name), JSON.stringify(value, null, 2) + '\n')
const readJson = path => JSON.parse(readFileSync(path, 'utf8'))
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
const failures = []
function check(ok, message) {
  if (!ok) failures.push(message)
  return ok
}

// ---------------------------------------------------------------- 1. artifact
const liteBytes = readFileSync(LITE)
const liteUrl = pathToFileURL(LITE).href
const fresh = buildLite()
const indexHtml = readFileSync(resolve(ROOT, 'index.html'), 'utf8')
const committedManifest = readJson(LITE_MANIFEST)
const build = {
  file: 'dist/bangka-lite.html', bytes: liteBytes.length, maxBytes: MAX_BYTES, sha256: sha256(liteBytes),
  freshBuildSha256: fresh.manifest.htmlSha256, matchesFreshBuild: sha256(liteBytes) === fresh.manifest.htmlSha256,
  manifestMatches: JSON.stringify(committedManifest) === JSON.stringify(fresh.manifest),
  indexSha256: sha256(indexHtml), manifestIndexSha256: committedManifest.indexHtmlSha256,
  dataMatchesIndex: fresh.manifest.dataMatchesIndex, cards: fresh.manifest.cardCount,
  externalUrlsOutsideVendor: fresh.manifest.externalUrlsFound,
  vendorNonNetworkUrlLiterals: fresh.manifest.vendorNonNetworkUrlLiterals,
  threeSha256: fresh.manifest.threeJsSha256,
}
check(build.bytes <= MAX_BYTES, `artifact ${build.bytes} B exceeds 2 MB`)
check(build.matchesFreshBuild && build.manifestMatches, 'dist/ is stale: run node scripts/build-bk04.mjs')
check(build.indexSha256 === build.manifestIndexSha256, 'dist/ was built from another index.html')
check(build.dataMatchesIndex && build.cards === 40, 'card DATA differs from index.html')
check(build.externalUrlsOutsideVendor.length === 0, 'external URL outside the vendored engine')
check(build.threeSha256 === '170c6789f43217c96b3170f4b42fafe135de7f7cd48497a4218f9757ee1d49fa', 'engine is not three@0.160.0')
save('build.json', build)

// ---------------------------------------------------------------- helpers
async function offlineContext(browser, contextOptions) {
  const context = await browser.newContext({ ...contextOptions, offline: true, serviceWorkers: 'block' })
  const requests = []
  const aborted = []
  await context.route('**/*', route => {
    const url = route.request().url()
    if (url.startsWith('file://')) return route.continue()
    aborted.push(url)
    return route.abort('internetdisconnected')
  })
  context.on('request', request => requests.push({ url: request.url(), type: request.resourceType() }))
  const page = await context.newPage()
  const errors = []
  const console = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => console.push({ type: message.type(), text: message.text() }))
  return { context, page, requests, aborted, errors, console }
}

async function waitForOpening(page, act) {
  await page.waitForFunction(a =>
    document.querySelector('#epoch').textContent.startsWith('Act ' + a + ' ')
    && document.querySelector('#curtain').hidden
    && getComputedStyle(document.querySelector('#mist')).visibility === 'hidden', act)
}

async function readCard(page) {
  return page.locator('#content').evaluate(content => {
    const text = selector => content.querySelector(selector).textContent.trim()
    const directText = selector => [...content.querySelector(selector).childNodes]
      .filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent).join('').trim()
    return {
      en: directText('h2'), pos: text('h2 em'), ja: text('[lang=ja]'), zh: text('[lang=zh-Hant]'),
      def_en: text('.sep'), def_zh: text('.sep + p'), display_label: text('.note small'),
      display_note: directText('.note'),
    }
  })
}

// ---------------------------------------------------------------- 2. cold opens
const OBSERVER = () => {
  // Observation only: timestamps of DOM changes the game makes by itself. No game state is read or set.
  const marks = {}
  window.__bk04Marks = marks
  const note = name => { if (!(name in marks)) marks[name] = performance.now() }
  new MutationObserver(() => {
    const canvas = document.querySelector('#view canvas')
    if (canvas?.dataset.engine) note('engineReady')
    const hud = document.querySelector('#hud')
    if (hud && hud.style.opacity === '1') note('firstFrameShown')
    const curtain = document.querySelector('#curtain')
    if (curtain && curtain.hidden && marks.firstFrameShown) note('unlocked')
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['hidden', 'style', 'data-engine'], childList: true })
}

async function coldOpen(profile, run) {
  const browser = await chromium.launch({ executablePath: CHROMIUM, headless: true, args: LAUNCH_ARGS })
  const env = await offlineContext(browser, profile.context)
  const { page } = env
  await page.addInitScript(OBSERVER)
  const result = { profile: profile.name, run, browser: browser.version() }
  try {
    await page.goto(liteUrl, { waitUntil: 'commit', timeout: 120000 })
    await page.waitForFunction(() => window.__bk04Marks?.unlocked, null, { timeout: 120000, polling: 'raf' })
    // First input: open the help sheet the way a visitor does and confirm the notice is there.
    const inputAt = await page.evaluate(() => performance.now())
    if (profile.context.hasTouch) await page.locator('#help').tap()
    else await page.locator('#help').click()
    await page.locator('#license-notice').waitFor({ state: 'visible', timeout: 10000 })
    const shownAt = await page.evaluate(() => performance.now())
    const notice = await page.locator('#license-notice').innerText()
    const nav = await page.evaluate(() => performance.getEntriesByType('navigation')[0].toJSON())
    const marks = await page.evaluate(() => window.__bk04Marks)
    await page.screenshot({ path: resolve(OUT, `open-${profile.name}-${run}-help.png`) })
    await page.locator('.close').click()
    await page.locator('#book').click()
    await page.locator('.row[data-id]').first().waitFor({ state: 'visible' })
    const journalRows = await page.locator('.row[data-id]').count()
    Object.assign(result, {
      downloadMs: nav.responseEnd, domContentLoadedMs: nav.domContentLoadedEventEnd, loadEventMs: nav.loadEventEnd,
      engineReadyMs: marks.engineReady, firstFrameShownMs: marks.firstFrameShown, unlockedMs: marks.unlocked,
      firstInputIssuedMs: inputAt, firstInputEffectiveMs: shownAt, journalRows,
      notice: { mit: /MIT License/.test(notice) && /Permission is hereby granted/.test(notice), sharedSource: /共用同一份詞卡資料來源/.test(notice) },
      renderer: await page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl')
        const ext = gl?.getExtension('WEBGL_debug_renderer_info')
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null
      }),
    })
  } catch (error) {
    result.error = String(error)
  } finally {
    Object.assign(result, {
      requests: env.requests, abortedNonFileRequests: env.aborted, pageErrors: env.errors,
      consoleErrors: env.console.filter(m => m.type === 'error'),
    })
    await browser.close()
  }
  result.withinBudget = !result.error && result.unlockedMs <= BUDGET_MS && result.firstInputEffectiveMs <= BUDGET_MS
  const functional = !result.error && result.requests.length === 1 && result.requests[0].url === liteUrl
    && result.abortedNonFileRequests.length === 0 && result.pageErrors.length === 0
    && result.notice.mit && result.notice.sharedSource && result.journalRows === 10
  check(functional, `cold open ${profile.name} #${run}: ${result.error || 'requests/notice/journal check failed'}`)
  console.log(`[bk04] open ${profile.name} #${run}: unlocked ${Math.round(result.unlockedMs)} ms, input ${Math.round(result.firstInputEffectiveMs)} ms, requests ${result.requests.length}`)
  return result
}

const PROFILES = [
  { name: 'desktop-1366x768', context: { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, locale: 'zh-TW' } },
  { name: 'pixel7-emulation', context: { ...devices['Pixel 7'], locale: 'zh-TW' } },
]
const opens = []
for (const profile of PROFILES) for (let run = 1; run <= OPENS; run++) opens.push(await coldOpen(profile, run))
const timing = Object.fromEntries(PROFILES.map(({ name }) => {
  const runs = opens.filter(o => o.profile === name)
  const unlocked = runs.map(o => o.unlockedMs).filter(Number.isFinite)
  const input = runs.map(o => o.firstInputEffectiveMs).filter(Number.isFinite)
  return [name, {
    runs: runs.length, allWithinBudget: runs.every(o => o.withinBudget), budgetMs: BUDGET_MS,
    unlockedMs: { min: Math.min(...unlocked), max: Math.max(...unlocked) },
    firstInputEffectiveMs: { min: Math.min(...input), max: Math.max(...input) },
  }]
}))
save('cold-opens.json', { liteUrl, budgetMs: BUDGET_MS, timing, runs: opens })

// ---------------------------------------------------------------- 3. routes
const inventory = new Map(readJson(resolve(BASELINE, 'observed-inventory.json')).cards.map(c => [c.id, c.actual]))
assert.equal(inventory.size, 40)

async function replay(browser, score, round) {
  const recorded = `390x844-${score}-1`
  const known = readJson(resolve(BASELINE, recorded, 'result.json'))
  const clicks = new Map(readJson(resolve(BASELINE, recorded, 'events.json'))
    .filter(e => e.action === 'pointer click').map(e => [e.id, e]))
  assert.equal(clicks.size, score)
  const [width, height] = known.viewport
  const env = await offlineContext(browser, { viewport: { width, height }, deviceScaleFactor: 1, locale: 'zh-TW' })
  const { page } = env
  page.setDefaultTimeout(25000)
  const out = { score, round, baseline: `docs/bangka-3d/bk01/act1-fix/routes/${recorded}`, viewport: known.viewport,
    ids: [], acts: [], cardChecks: 0, reviews: [], misses: [], settlement: null, settlementReview: 0, restart: null, error: null }
  try {
    await page.goto(liteUrl, { waitUntil: 'commit', timeout: 120000 })
    for (const expected of known.acts) {
      const a = expected.act
      await waitForOpening(page, a)
      if (a === 2) {
        await page.waitForFunction(() => getComputedStyle(document.querySelector('#mist')).visibility === 'visible')
        await waitForOpening(page, 2)
      }
      const landmark = (await page.locator('#eraName').textContent()).trim()
      assert.equal(landmark, expected.landmark, `act ${a} landmark`)
      const scores = []
      const ids = known.ids.filter(id => id.startsWith(`act${a}-`))
      for (const [index, id] of ids.entries()) {
        const { x, y } = clicks.get(id)
        let opened = false
        for (let attempt = 1; attempt <= 3 && !opened; attempt++) {
          await page.locator('#book').click()
          const row = page.locator(`.row[data-id="${id}"]`)
          assert.match(await row.innerText(), /Locate/, `${id} not locatable`)
          await row.click()
          assert.ok((await page.locator('#focusHint').innerText()).includes(inventory.get(id).zh), `${id} hint`)
          await frames(page)
          await page.mouse.click(x, y)
          try {
            await page.locator('#continue').waitFor({ state: 'visible', timeout: 2500 })
            opened = true
          } catch {
            out.misses.push({ id, x, y, attempt })
          }
        }
        assert.ok(opened, `${id}: recorded pointer position opened no card`)
        assert.deepEqual(await readCard(page), inventory.get(id), `${id} DOM card`)
        out.cardChecks++
        out.ids.push(id)
        scores.push(await page.locator('#score').textContent())
        assert.equal(scores.at(-1), `${index + 1}/10`, `${id} score`)
        assert.equal(await page.locator('#next').isVisible(), index >= 5, `${id} progress gate`)
        await page.locator('#continue').click()
        if (index === 0) {
          await page.locator('#book').click()
          await page.locator(`.row[data-id="${id}"]`).click()
          const card = await readCard(page)
          const after = await page.locator('#score').textContent()
          assert.deepEqual(card, inventory.get(id), `${id} review card`)
          assert.equal(after, scores.at(-1), `${id} review changed the score`)
          out.reviews.push({ id, score: after })
          await page.locator('.close').click()
        }
      }
      out.acts.push({ act: a, landmark, scores })
      if (a < 4 || score === 24) await page.locator('#next').click()
    }
    await page.locator('#restart').waitFor({ state: 'visible' })
    out.settlement = await page.locator('#curtain p').innerText()
    assert.equal(out.settlement, `${score} / 40 found`)
    await page.screenshot({ path: resolve(OUT, `route-${score}-${round}-settlement.png`) })
    await page.locator('#review').click()
    for (let a = 1; a <= 4; a++) {
      await page.locator(`[data-tab="${a}"]`).click()
      const rows = await page.locator('.row[data-id]:enabled').evaluateAll(r => r.map(x => x.dataset.id))
      assert.equal(rows.length, score / 4, `act ${a} settlement journal count`)
      for (const id of rows) {
        await page.locator(`.row[data-id="${id}"]`).click()
        assert.deepEqual(await readCard(page), inventory.get(id), `${id} settlement review`)
        out.settlementReview++
        await page.locator('#continue').click()
      }
    }
    await page.locator('.close').click()
    await page.locator('#restart').click()
    await waitForOpening(page, 1)
    out.restart = await page.locator('#score').textContent()
    assert.equal(out.restart, '0/10')
    assert.deepEqual(out.ids, known.ids, 'ID order differs from BK-01')
    assert.deepEqual(out.acts, known.acts, 'per-act scores differ from BK-01')
    assert.equal(out.settlement, known.settlement)
    assert.equal(out.restart, known.restart)
  } catch (error) {
    out.error = String(error)
    try { await page.screenshot({ path: resolve(OUT, `route-${score}-${round}-failure.png`) }) } catch {}
  } finally {
    Object.assign(out, { requests: env.requests, abortedNonFileRequests: env.aborted, pageErrors: env.errors })
    await env.context.close()
  }
  check(!out.error, `route ${score} round ${round}: ${out.error}`)
  check(out.requests.length === 1 && out.abortedNonFileRequests.length === 0 && out.pageErrors.length === 0,
    `route ${score} round ${round}: unexpected requests or page errors`)
  console.log(`[bk04] route ${score} round ${round}: ${out.ids.length} IDs, ${out.settlement}, restart ${out.restart}, misses ${out.misses.length}${out.error ? ' ERROR ' + out.error : ''}`)
  return out
}

const routeBrowser = await chromium.launch({ executablePath: CHROMIUM, headless: true, args: LAUNCH_ARGS })
const routes = []
try {
  for (const score of [24, 40]) for (let round = 1; round <= ROUNDS; round++) routes.push(await replay(routeBrowser, score, round))
} finally {
  await routeBrowser.close()
}
save('routes.json', routes)

// ---------------------------------------------------------------- summary
const environment = {
  sourceCommit: git('rev-parse', 'HEAD'), worktreeClean: git('status', '--porcelain', '--', 'index.html', 'dist', 'scripts', 'tests/bk04') === '',
  platform: `${platform()} ${release()} ${arch()}`, cpu: cpus()[0]?.model, cpuCount: cpus().length, node: process.version,
  playwright: require('playwright/package.json').version, chromium: CHROMIUM, launchArgs: LAUNCH_ARGS,
  openPath: 'file:// local file, context offline, every non-file request aborted, fresh browser process per cold open',
  simulation: 'Headless Chromium with SwiftShader software WebGL; Pixel 7 is device emulation, not a phone.',
}
save('environment.json', environment)
const allOpensWithinBudget = Object.values(timing).every(t => t.allWithinBudget)
const summary = {
  status: failures.length ? 'FAIL' : 'PASS', failures,
  // Ticket criteria as measured here. The open budget is measured, not waived: a miss is reported
  // as a miss in this environment and real devices stay pending either way.
  criteria: {
    offlineNoExternalRequestsNoticeUnder2MB: failures.some(f => /cold open|artifact|external|engine|DATA|stale/.test(f)) ? 'FAIL' : 'PASS',
    fiveOfflineOpensWithin5s: allOpensWithinBudget ? 'PASS (simulation)' : 'FAIL (simulation; real devices pending)',
    allFourActsReachable: routes.every(r => !r.error && r.acts.length === 4) ? 'PASS' : 'FAIL',
    routes24And40MatchBaselineWithReviewAndRestart: routes.every(r => !r.error) ? 'PASS' : 'FAIL',
    realPhone: 'PENDING (no physical device in this environment)',
  },
  build, timing,
  routes: routes.map(r => ({ score: r.score, round: r.round, settlement: r.settlement, restart: r.restart, ids: r.ids.length,
    cardChecks: r.cardChecks, reviews: r.reviews.length, settlementReview: r.settlementReview, misses: r.misses.length,
    requests: r.requests.length, error: r.error })),
  environment,
}
save('summary.json', summary)
console.log(JSON.stringify(summary, null, 2))
process.exitCode = failures.length ? 1 : 0
