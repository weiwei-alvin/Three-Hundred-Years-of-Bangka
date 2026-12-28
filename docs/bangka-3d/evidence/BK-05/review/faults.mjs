// BK-05 review: item 02 (simple model first) and item 03 (fault fallback).
// Each case runs in a fresh browser context from the site entry.
import assert from 'node:assert/strict';
import {serve, launch, newPage, state, ferryState, score, settled, clickFerry, sceneInfo, walk, writeJSON, shot, frames} from './lib.mjs';

const GLB = '/assets/pier/high.glb'; // desktop default path
const only = process.env.CASES ? process.env.CASES.split(',') : null;
const cases = [
  {id: 'F01-http404', glb: ['404']},
  {id: 'F02-http500', glb: ['500']},
  {id: 'F03-garbage-body', glb: ['garbage']},
  {id: 'F04-truncated-glb', glb: ['truncated']},
  {id: 'F05-empty-200', glb: ['empty']},
  {id: 'F06-decode-failure', glb: ['decodefail']},
  {id: 'F07-required-draco-missing', glb: ['draco']},
  {id: 'F08-required-meshopt-missing', glb: ['meshopt']},
  {id: 'F09-loader-module-404', loader: ['404']},
  {id: 'F10-socket-disconnect', glb: ['disconnect']},
  {id: 'F11-offline-abort', offline: true},
  {id: 'F12-timeout-over-12s', glb: ['hold:t'], timeout: true},
];
const server = await serve();
const browser = await launch();
const results = [];
try {
  for (const c of cases) {
    if (only && !only.includes(c.id)) continue;
    server.log.length = 0;
    server.set(GLB, ...(c.glb || []));
    server.set('/vendor/three-0.160.0/gltf.js', ...(c.loader || []));
    const {page, context, rec} = await newPage(browser);
    if (c.offline) await page.route('**/*.glb', r => r.abort('internetdisconnected'), {times: 1});
    const r = {id: c.id, checks: {}};
    try {
      const t0 = Date.now();
      await page.goto(server.base + '/');
      await settled(page);
      const tSettled = Date.now() - t0;
      // 02: while the enhanced model is pending or has failed the simple model is operable.
      r.checks.stateAtEntry = await ferryState(page);
      const loading = r.checks.stateAtEntry === 'loading';
      if (c.timeout) {
        // Explore and open the card while the response is still held.
        r.checks.walkWhileLoading = await walk(page, 'a', 400);
        r.checks.cardWhileLoading = await clickFerry(page);
        r.checks.stateAfterCardWhileLoading = await ferryState(page);
      }
      const tf = Date.now();
      await state(page, 'fallback', 20000);
      r.checks.fallbackAfterMs = Date.now() - tf;
      r.checks.fallbackSinceEntryMs = Date.now() - t0;
      if (c.timeout) {
        const req = server.log.find(e => e.path === GLB);
        r.checks.timeoutRequestStartMs = req?.start;
        r.checks.heldAtFallback = server.held('t');
        r.checks.serverSawAbortBeforeRelease = req?.aborted;
        server.release('t');
        await page.waitForTimeout(800);
        r.checks.afterLateRelease = {state: await ferryState(page), ...(await sceneInfo(page))};
      }
      r.screenshotFallback = await shot(page, c.id + '-fallback');
      const s1 = await sceneInfo(page);
      r.checks.afterFailure = {enhanced: s1.enhanced, legacyVisible: s1.legacyVisible, parsed: s1.parsed, geometries: s1.geometries, textures: s1.textures};
      r.checks.walk = await walk(page, 'a', 500);
      r.checks.walk2 = await walk(page, 'd', 500);
      r.checks.retryVisible = await page.isVisible('#retry-ferry');
      if (!c.timeout) r.checks.card1 = await clickFerry(page);
      r.checks.card2 = await clickFerry(page);
      // Retry with a healthy response.
      await page.click('#retry-ferry');
      await state(page, 'ready', 20000);
      await frames(page, 3);
      r.screenshotReady = await shot(page, c.id + '-retry-ready');
      const s2 = await sceneInfo(page);
      r.checks.afterRetry = {enhanced: s2.enhanced, legacyVisible: s2.legacyVisible, parsed: s2.parsed, geometries: s2.geometries, textures: s2.textures, renderers: s2.renderers};
      r.checks.card3 = await clickFerry(page);
      r.checks.finalScore = await score(page);
      r.checks.pageErrors = rec.pageErrors; r.checks.rejections = s2.rejections; r.checks.windowErrors = s2.errors;
      r.checks.warnings = rec.console.filter(m => m.type === 'warning' && !/deprecated|GL Driver/.test(m.text));
      r.requests = rec.requests.filter(q => !/^\/(index\.html)?$/.test(q.url));
      r.failedRequests = rec.failed; r.server = server.log.map(e => ({...e}));
      r.tSettledMs = tSettled;
      // Verdict rules: fallback reached, simple model operable, card opens, retry no double count,
      // no uncaught error, failed resources not left in scene.
      const cardOk = x => x && /ferry pier/.test(x.title) && x.score === '1/10';
      const failed = [];
      if (!cardOk(c.timeout ? r.checks.cardWhileLoading : r.checks.card1)) failed.push('first card');
      if (!cardOk(r.checks.card2) || !/field notes/i.test(r.checks.card2.eyebrow)) failed.push('repeat card');
      if (!cardOk(r.checks.card3)) failed.push('card after retry');
      if (!r.checks.walk.moved && !r.checks.walk2.moved) failed.push('explore');
      if (r.checks.afterFailure.enhanced !== 0 || r.checks.afterFailure.legacyVisible !== true) failed.push('residual model after failure');
      if (r.checks.afterRetry.enhanced !== 1 || r.checks.afterRetry.legacyVisible !== false) failed.push('retry not single enhanced');
      if (!r.checks.retryVisible) failed.push('retry button hidden');
      if (rec.pageErrors.length || s2.rejections.length || s2.errors.length) failed.push('uncaught error');
      if (c.timeout && (r.checks.fallbackSinceEntryMs > tSettled + 13500 || r.checks.afterLateRelease.enhanced !== 0)) failed.push('timeout');
      for (const p of s2.parsed.slice(0, -1)) if (p.disposed.geometry < p.geometries || p.disposed.material < p.materials || p.disposed.texture < p.textures) failed.push('stale parse not disposed #' + p.n);
      r.verdict = failed.length ? 'FAIL' : 'PASS'; r.failed = failed;
    } catch (e) { r.verdict = 'FAIL'; r.error = String(e.stack || e); r.pageErrors = rec.pageErrors; try { await shot(page, c.id + '-error'); } catch {} }
    results.push(r);
    console.log(r.id, r.verdict, JSON.stringify(r.failed || r.error));
    await context.close();
  }
} finally { await browser.close(); await server.close(); }
writeJSON('faults.json', results);
const bad = results.filter(r => r.verdict !== 'PASS');
console.log(bad.length ? 'FAULT CASES FAILED: ' + bad.map(r => r.id).join(',') : 'ALL FAULT CASES PASS (' + results.length + ')');
assert.equal(bad.length, 0);
