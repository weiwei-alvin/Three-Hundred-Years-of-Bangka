// BK-05 review: item 04 (cross-act async races), item 03 WebGL cases and
// rapid retry, item 09 (context-loss warning). Fresh context per case.
import assert from 'node:assert/strict';
import {serve, launch, newPage, state, ferryState, score, settled, clickFerry, sceneInfo, walk, writeJSON, shot, frames, locateAndClick, actIds} from './lib.mjs';

const GLB = '/assets/pier/high.glb';
const only = process.env.CASES ? process.env.CASES.split(',') : null;
const server = await serve();
const browser = await launch();
const results = [];
const cardOk = (x, re = /ferry pier/) => x && re.test(x.title);
async function collect(page, ids, need) {
  const out = [];
  for (const id of ids) {
    if (need && Number((await score(page)).split('/')[0]) >= need) break;
    out.push(await locateAndClick(page, id));
  }
  return out;
}
async function nextAct(page, n) {
  await page.click('#next');
  await page.waitForFunction(n => document.querySelector('#epoch').textContent.startsWith('Act ' + n), n, {timeout: 20000});
  await settled(page);
}
async function run(id, fn, init = '') {
  if (only && !only.includes(id)) return;
  server.log.length = 0; server.plan.clear();
  const {page, context, rec} = await newPage(browser, {init});
  const r = {id, checks: {}};
  try {
    await fn(page, r, rec);
    const s = await sceneInfo(page);
    r.pageErrors = rec.pageErrors; r.rejections = s.rejections; r.windowErrors = s.errors;
    if (rec.pageErrors.length || s.rejections.length || s.errors.length) r.failed.push('uncaught error');
    r.warnings = rec.console.filter(m => m.type === 'warning' && !/deprecated|GL Driver/.test(m.text));
    r.requests = rec.requests.filter(q => !/^\/(index\.html)?$/.test(q.url)); r.failedRequests = rec.failed; r.server = server.log.map(e => ({...e}));
    r.verdict = r.failed.length ? 'FAIL' : 'PASS';
  } catch (e) { r.verdict = 'FAIL'; r.error = String(e.stack || e); r.pageErrors = rec.pageErrors; try { await shot(page, id + '-error'); } catch {} }
  results.push(r);
  console.log(id, r.verdict, JSON.stringify(r.failed || []), r.error ? r.error.split('\n')[0] : '');
  await context.close();
}

try {
  // R1: the entry request itself is delayed; six cards are taken from the entry while it
  // is pending; the act changes; only after Act 2 is fully shown is the response released.
  await run('R1-network-late-after-act-switch', async (page, r) => {
    r.failed = [];
    server.set(GLB, 'hold:r1');
    const t0 = Date.now();
    await page.goto(server.base + '/'); await settled(page);
    r.checks.stateAtEntry = await ferryState(page);
    r.screenshotLoading = await shot(page, 'R1-act1-loading-simple');
    r.checks.cards = await collect(page, await actIds(page, 1), 6);
    r.checks.scoreAct1 = await score(page);
    r.checks.stateBeforeSwitch = await ferryState(page);
    r.checks.msBeforeSwitch = Date.now() - t0;
    r.checks.heldBeforeSwitch = server.held('r1');
    await nextAct(page, 2);
    // Act 2 has a scripted night-to-day change about 4 s after it opens, which uploads
    // its own resources. Sample until the counters are stable before releasing.
    r.checks.act2Samples = [];
    for (let i = 0; i < 8; i++) { await page.waitForTimeout(1000); const q = await sceneInfo(page); r.checks.act2Samples.push([q.geometries, q.textures]); }
    r.screenshotAct2Before = await shot(page, 'R1-act2-before-release');
    const before = await sceneInfo(page); const reqCount = page.__n = (await page.evaluate(() => performance.getEntriesByType('resource').length));
    r.checks.released = server.release('r1');
    await page.waitForTimeout(1500);
    const after = await sceneInfo(page);
    r.screenshotAct2After = await shot(page, 'R1-act2-after-release');
    r.checks.before = {enhanced: before.enhanced, geometries: before.geometries, textures: before.textures};
    r.checks.after = {enhanced: after.enhanced, geometries: after.geometries, textures: after.textures, parsed: after.parsed};
    r.checks.state = await ferryState(page); r.checks.scoreAct2 = await score(page);
    r.checks.newResourceEntries = (await page.evaluate(() => performance.getEntriesByType('resource').length)) - reqCount;
    const glbLog = server.log.filter(e => e.path === GLB);
    r.checks.serverGlb = glbLog;
    await page.click('#book'); r.checks.journalEyebrow = await page.innerText('#overlay .eyebrow'); await page.click('.close');
    if (r.checks.stateBeforeSwitch !== 'loading') r.failed.push('load not pending at switch (timeout fired first)');
    if (r.checks.scoreAct1 !== '6/10') r.failed.push('six cards');
    if (after.enhanced !== 0 || after.parsed.length !== 0) r.failed.push('late result attached or decoded');
    if (r.checks.scoreAct2 !== '0/10' || !/6\/40/.test(r.checks.journalEyebrow)) r.failed.push('score changed');
    if (after.geometries !== before.geometries || after.textures !== before.textures) r.failed.push('GPU resources changed after late response');
    if (!glbLog[0]?.aborted) r.failed.push('request not cancelled');
  });

  // R2: decode completes late (real parse held) after the act switch: late geometry,
  // material and texture must be disposed and never attached.
  await run('R2-decode-late-after-act-switch', async (page, r) => {
    r.failed = [];
    await page.goto(server.base + '/'); await settled(page);
    r.checks.stateAtEntry = await ferryState(page);
    // The first parse may already be done if the load raced ahead; check.
    r.checks.parseCallsAtEntry = await page.evaluate(() => window.__bk.parseCalls);
    r.checks.cards = await collect(page, await actIds(page, 1), 6);
    r.checks.stateBeforeSwitch = await ferryState(page);
    r.checks.parseHeld = await page.evaluate(() => !!window.__bk.releaseParse);
    await nextAct(page, 2); await page.waitForTimeout(1000);
    const before = await sceneInfo(page);
    await page.evaluate(() => window.__bk.releaseParse && window.__bk.releaseParse());
    await page.waitForTimeout(1000);
    const after = await sceneInfo(page);
    r.checks.before = {enhanced: before.enhanced, geometries: before.geometries, textures: before.textures};
    r.checks.after = {enhanced: after.enhanced, geometries: after.geometries, textures: after.textures, parsed: after.parsed};
    r.checks.scoreAct2 = await score(page); r.checks.state = await ferryState(page);
    if (!r.checks.parseHeld) r.failed.push('could not hold decode (load finished before hook)');
    const p = after.parsed[0];
    if (after.enhanced !== 0) r.failed.push('late model attached');
    if (!p || p.disposed.geometry < p.geometries || p.disposed.material < p.materials || p.disposed.texture < p.textures) r.failed.push('late resources not disposed');
    if (r.checks.scoreAct2 !== '0/10') r.failed.push('score');
  }, "window.__bk.holdParse='first';");

  // R3: old request succeeds only after a retry has already succeeded (order reversed).
  await run('R3-old-success-after-retry', async (page, r) => {
    r.failed = [];
    await page.goto(server.base + '/'); await settled(page);
    // Force the entry load to be the held one: if it already finished, fail clearly.
    r.checks.parseCallsAtEntry = await page.evaluate(() => window.__bk.parseCalls);
    await state(page, 'fallback', 20000); // 12 s watchdog while decode is held
    await page.click('#retry-ferry'); await state(page, 'ready', 20000);
    const mid = await sceneInfo(page);
    await page.evaluate(() => window.__bk.releaseParse && window.__bk.releaseParse());
    await page.waitForTimeout(1000);
    const after = await sceneInfo(page);
    r.checks.mid = {enhanced: mid.enhanced, geometries: mid.geometries};
    r.checks.after = {enhanced: after.enhanced, geometries: after.geometries, parsed: after.parsed, state: await ferryState(page)};
    r.checks.card = await clickFerry(page);
    const old = after.parsed.find(p => p.n === 1);
    if (r.checks.after.state !== 'ready' || after.enhanced !== 1) r.failed.push('state or duplicate model after old success');
    if (!old || old.disposed.geometry < old.geometries || old.disposed.texture < old.textures) r.failed.push('old result not disposed');
    if (!cardOk(r.checks.card) || r.checks.card.score !== '1/10') r.failed.push('card');
  }, "window.__bk.holdParse='first';");

  // R4: old request fails only after a retry has succeeded.
  await run('R4-old-failure-after-retry', async (page, r) => {
    r.failed = [];
    await page.goto(server.base + '/'); await settled(page);
    await state(page, 'fallback', 20000);
    await page.click('#retry-ferry'); await state(page, 'ready', 20000);
    await page.evaluate(() => window.__bk.releaseParse && window.__bk.releaseParse());
    await page.waitForTimeout(1000);
    const after = await sceneInfo(page);
    r.checks.after = {enhanced: after.enhanced, state: await ferryState(page), parsed: after.parsed};
    r.checks.card = await clickFerry(page);
    if (r.checks.after.state !== 'ready' || after.enhanced !== 1) r.failed.push('late failure flipped state');
    if (!cardOk(r.checks.card)) r.failed.push('card');
  }, "window.__bk.holdParse='first';window.__bk.rejectParse=true;");

  // R5: rapid repeated retry presses on the retry button (real pointer).
  await run('R5-rapid-retry', async (page, r) => {
    r.failed = [];
    server.set(GLB, '404', 'delay:1500');
    await page.goto(server.base + '/'); await settled(page); await state(page, 'fallback');
    const box = await page.locator('#retry-ferry').boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    for (let i = 0; i < 5; i++) await page.mouse.click(x, y, {delay: 10});
    r.checks.overlayOpenAfterBurst = await page.isVisible('#overlay');
    if (r.checks.overlayOpenAfterBurst) { r.checks.overlayTitle = await page.innerText('#overlay h2').catch(() => null); await page.click('.close'); }
    await state(page, 'ready', 20000);
    const s = await sceneInfo(page);
    r.checks.glbRequests = server.log.filter(e => e.path === GLB).length;
    r.checks.enhanced = s.enhanced; r.checks.score = await score(page);
    if (s.enhanced !== 1) r.failed.push('duplicate enhanced');
    if (r.checks.glbRequests !== 2) r.failed.push('extra requests ' + r.checks.glbRequests);
  });

  // R6: WebGL context loss while the enhanced model is shown (item 09 stack captured).
  await run('R6-context-loss-ready', async (page, r) => {
    r.failed = [];
    await page.goto(server.base + '/'); await settled(page); await state(page, 'ready');
    const pre = await sceneInfo(page);
    const parsedBefore = pre.parsed;
    await page.evaluate(() => document.querySelector('#view canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await state(page, 'canvas', 10000); await frames(page, 4);
    r.screenshotCanvas = await shot(page, 'R6-canvas-after-context-loss');
    const s = await sceneInfo(page);
    r.checks.parsed = s.parsed; r.checks.enhancedAfter = s.enhanced; r.checks.legacyVisible = s.legacyVisible;
    r.checks.card1 = await clickFerry(page); r.checks.card2 = await clickFerry(page);
    r.checks.walk = await walk(page, 'a', 500);
    // keep playing: six cards and travel to Act 2 in Canvas mode
    r.checks.cards = await collect(page, await actIds(page, 1), 6);
    await nextAct(page, 2); await page.waitForTimeout(800);
    r.checks.act2 = {state: await ferryState(page), score: await score(page)};
    r.screenshotAct2 = await shot(page, 'R6-canvas-act2');
    r.checks.retryVisible = await page.isVisible('#retry-ferry');
    const p = s.parsed[0];
    if (!cardOk(r.checks.card1) || r.checks.card1.score !== '1/10' || r.checks.card2.score !== '1/10') r.failed.push('card in Canvas');
    if (s.enhanced !== 0 || s.legacyVisible !== true) r.failed.push('enhanced not removed');
    if (!p || p.disposed.geometry < p.geometries || p.disposed.texture < p.textures) r.failed.push('enhanced not disposed');
    if (r.checks.act2.score !== '0/10') r.failed.push('act2');
  });

  // R7: WebGL context loss while the GLB response is still held.
  await run('R7-context-loss-during-load', async (page, r) => {
    r.failed = [];
    server.set(GLB, 'hold:r7');
    await page.goto(server.base + '/'); await settled(page);
    r.checks.stateAtEntry = await ferryState(page);
    await page.evaluate(() => document.querySelector('#view canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await state(page, 'canvas', 10000);
    r.checks.held = server.held('r7'); server.release('r7');
    await page.waitForTimeout(1200);
    const s = await sceneInfo(page);
    r.checks.after = {enhanced: s.enhanced, state: await ferryState(page), parsed: s.parsed};
    r.checks.serverGlb = server.log.filter(e => e.path === GLB);
    r.checks.card = await clickFerry(page);
    if (s.enhanced !== 0 || s.parsed.length) r.failed.push('late model in Canvas');
    if (!cardOk(r.checks.card)) r.failed.push('card');
  });

  // R8: WebGL unavailable from the start.
  await run('R8-webgl-unavailable', async (page, r) => {
    r.failed = [];
    await page.goto(server.base + '/'); await settled(page); await frames(page, 4);
    r.screenshot = await shot(page, 'R8-webgl-unavailable');
    r.checks.state = await ferryState(page);
    r.checks.retryVisible = await page.isVisible('#retry-ferry');
    r.checks.card1 = await clickFerry(page); r.checks.card2 = await clickFerry(page);
    r.checks.cards = await collect(page, await actIds(page, 1), 6);
    r.checks.nextVisible = await page.isVisible('#next');
    r.checks.glbOrLoaderRequests = server.log.filter(e => /\.glb$|gltf\.js$/.test(e.path)).map(e => e.path);
    if (!cardOk(r.checks.card1) || r.checks.card2.score !== '1/10') r.failed.push('card');
    if (r.checks.glbOrLoaderRequests.length) r.failed.push('enhanced requested without WebGL');
    if (!r.checks.nextVisible) r.failed.push('six cards');
  }, "window.__bk.disableWebGL=true;");
} finally { await browser.close(); await server.close(); }
writeJSON('races.json', results);
const bad = results.filter(r => r.verdict !== 'PASS');
console.log(bad.length ? 'RACE CASES FAILED: ' + bad.map(r => r.id).join(',') : 'ALL RACE CASES PASS (' + results.length + ')');
assert.equal(bad.length, 0);
