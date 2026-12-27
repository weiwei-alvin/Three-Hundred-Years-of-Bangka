import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'

const require = createRequire(import.meta.url)
const { version: playwrightVersion } = require('playwright/package.json')
const root = new URL('../../', import.meta.url)
const evidence = new URL('docs/bangka-3d/bk01/reference/routes/', root)
const readJson = (path) => JSON.parse(readFileSync(new URL(path, evidence), 'utf8'))
const knownRun = readJson('390x844-24-1/result.json')
const inventory = new Map(readJson('observed-inventory.json').cards.map(card => [card.id, card.actual]))
const clicks = readJson('390x844-24-1/events.json').filter(event => event.action === 'pointer click')
assert.deepEqual(clicks.map(click => click.id), knownRun.ids)
assert.equal(clicks.length, 24)
assert.equal(inventory.size, 40)

const documentBytes = readFileSync(new URL('index.html', root))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const documentHash = sha256(documentBytes)
assert.equal(documentHash, readJson('environment.json').indexSha256, 'index.html changed from the BK-01 baseline')

const server = createServer((request, response) => {
  if (request.url === '/' || request.url === '/index.html') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(documentBytes)
  } else {
    response.writeHead(request.url === '/favicon.ico' ? 204 : 404).end()
  }
})
await new Promise((resolve, reject) => {
  server.once('error', reject)
  server.listen(0, '127.0.0.1', resolve)
})

async function waitForOpening(page, era) {
  await page.waitForFunction((act) =>
    document.querySelector('#epoch').textContent.startsWith('Act ' + act + ' ')
    && document.querySelector('#curtain').hidden
    && getComputedStyle(document.querySelector('#mist')).visibility === 'hidden', era)
}

async function readCard(page) {
  return page.locator('#content').evaluate(content => {
    const text = selector => content.querySelector(selector).textContent.trim()
    const directText = selector => [...content.querySelector(selector).childNodes]
      .filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent).join('').trim()
    return {
      en: directText('h2'), pos: text('h2 em'), ja: text('[lang=ja]'), zh: text('[lang=zh-Hant]'),
      def_en: text('.sep'), def_zh: text('.sep + p'), display_label: text('.note small'),
      display_note: directText('.note')
    }
  })
}

let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.BK01_CHROMIUM || '/usr/bin/chromium',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  const [width, height] = knownRun.viewport
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, locale: 'zh-TW' })
  page.setDefaultTimeout(25000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const response = await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'domcontentloaded' })
  assert.equal(response.status(), 200)
  assert.equal(sha256(await response.body()), documentHash, 'browser received the committed entry')
  await waitForOpening(page, 1)
  assert.equal(await page.locator('#view canvas').getAttribute('data-engine'), 'three.js r160')

  const ids = []
  const acts = []
  for (const expectedAct of knownRun.acts) {
    await waitForOpening(page, expectedAct.act)
    if (expectedAct.act === 2) {
      // Let the normal night-to-day transition finish before replaying the recorded coordinates.
      await page.waitForFunction(() => getComputedStyle(document.querySelector('#mist')).visibility === 'visible')
      await waitForOpening(page, 2)
    }
    const landmark = (await page.locator('#eraName').textContent()).trim()
    assert.equal(landmark, expectedAct.landmark)
    const scores = []
    const cards = clicks.filter(click => click.id.startsWith(`act${expectedAct.act}-`))
    assert.equal(cards.length, 6)
    for (const [index, { id, x, y }] of cards.entries()) {
      await page.locator('#book').click()
      const row = page.locator(`.row[data-id="${id}"]`)
      assert.match(await row.innerText(), /Locate/)
      await row.click()
      assert.ok((await page.locator('#focusHint').innerText()).includes(inventory.get(id).zh), id)
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      await page.mouse.click(x, y)
      await page.locator('#continue').waitFor({ state: 'visible' })
      assert.deepEqual(await readCard(page), inventory.get(id), id)
      ids.push(id)
      scores.push(await page.locator('#score').textContent())
      assert.equal(scores.at(-1), `${index + 1}/10`, id)
      assert.equal(await page.locator('#next').isVisible(), index === 5, id)
      await page.locator('#continue').click()
    }
    acts.push({ act: expectedAct.act, landmark, scores })
    await page.locator('#next').click()
  }
  await page.locator('#restart').waitFor({ state: 'visible' })
  const settlement = await page.locator('#curtain p').innerText()
  assert.equal(settlement, '24 / 40 found')
  assert.deepEqual(ids, knownRun.ids)
  assert.deepEqual(acts, knownRun.acts)
  await page.locator('#restart').click()
  await waitForOpening(page, 1)
  const restart = await page.locator('#score').textContent()
  assert.equal(restart, '0/10')
  assert.deepEqual(errors, [])
  console.log(JSON.stringify({
    status: 'PASS', scope: 'Headless website entry and 24-point route; A4 recorded separately',
    playwrightVersion, browser: browser.version(), viewport: [width, height], documentHash,
    ids, acts, comparedDomFields: ids.length * 8, settlement, restart
  }, null, 2))
} finally {
  try {
    await browser?.close()
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  }
}
