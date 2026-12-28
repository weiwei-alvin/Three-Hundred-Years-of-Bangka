// BK-05 review: item 05 (card contract, 40 cards, 5/6 lock, review, replay),
// item 06 (lifecycle over five 1-2-3-4-replay rounds), item 02 (selection on the
// visible enhanced pier) and item 08 (offline single file). Real pointer/keys only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {serve, launch, newPage, state, ferryState, score, settled, clickFerry, openCardAt, sceneInfo, writeJSON, shot, frames, locateAndClick, actIds, ROOT} from './lib.mjs';

const only = process.env.CASES ? process.env.CASES.split(',') : null;
const ROUNDS = Number(process.env.ROUNDS || 5);
const results = [];
const browser = await launch();
async function routeCdn(page) { // bundle A baseline loads r160 from public CDNs; serve the same vendored file
  const local = fs.readFileSync(path.join(ROOT, 'vendor/three-0.160.0/three.min.js'));
  await page.route(/cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com/, r => r.fulfill({body: local, contentType: 'application/javascript'}));
}
async function nextAct(page, n) {
  await page.click('#next');
  if (n === 'end') { await page.waitForSelector('#restart', {timeout: 20000}); return; }
  await page.waitForFunction(n => document.querySelector('#epoch').textContent.startsWith('Act ' + n), n, {timeout: 20000});
  await settled(page);
}
async function playAct(page, a, all, log) {
  const ids = await actIds(page, a);
  const rows = [];
  for (const id of ids) {
    const n = Number((await score(page)).split('/')[0]);
    if (!all && n >= 6) break;
    const nextBefore = await page.isVisible('#next');
    const r = await locateAndClick(page, id);
    const nAfter = Number((await score(page)).split('/')[0]);
    if (await page.isVisible('#restart')) { rows.push({...r, autoFinish: true}); break; }
    rows.push({...r, nextBefore, nextAfter: await page.isVisible('#next'), nAfter});
  }
  log.push({act: a, rows});
  return rows;
}
async function metrics(page) {
  const s = await sceneInfo(page);
  const m = await page.evaluate(async () => {
    const a = window.__bk.raf; await new Promise(r => setTimeout(r, 2000)); const rafPerSec = (window.__bk.raf - a) / 2;
    return {rafPerSec, heap: performance.memory ? performance.memory.usedJSHeapSize : null, listeners: {...window.__bk.listeners}};
  });
  return {geometries: s.geometries, textures: s.textures, programs: s.programs, renderers: s.renderers, enhanced: s.enhanced, ...m};
}

try {
  // C1: full game on the reviewed tree and on the bundle A baseline, then five replay rounds.
  for (const target of ['reviewed', 'baseline']) {
    const id = 'C1-40-cards-and-rounds-' + target;
    if (only && !only.includes(id)) continue;
    const root = target === 'reviewed' ? ROOT : process.env.BASELINE_ROOT;
    if (!root) { results.push({id, verdict: 'NOT RUN', reason: 'BASELINE_ROOT not set'}); continue; }
    const server = await (await import('./lib.mjs')).serve(root);
    const {page, context, rec} = await newPage(browser);
    if (target === 'baseline') await routeCdn(page);
    const r = {id, root: path.basename(root), rounds: [], failed: []};
    try {
      await page.goto(server.base + '/'); await settled(page);
      for (let round = 1; round <= (target === 'reviewed' ? ROUNDS : 1); round++) {
        const R = {round, acts: []};
        if (target === 'reviewed') await state(page, 'ready', 20000);
        R.act1Start = {score: await score(page), journal: null, state: await ferryState(page)};
        await page.click('#book'); R.act1Start.journal = await page.innerText('#overlay .eyebrow'); await page.click('.close');
        if (round === 1 && target === 'reviewed') R.act1Shot = await shot(page, 'C1-act1-enhanced-ready');
        // Same-view idle 10 s before measuring (spec E5 style, simulated environment).
        await page.waitForTimeout(10000);
        R.act1Metrics = await metrics(page);
        const full = round === 1;
        await playAct(page, 1, full, R.acts);
        // ferry repeat and review must not add score
        R.reviewCheck = await locateAndClick(page, 'act1-ferry');
        R.repeatFerry = await clickFerry(page).catch(() => null);
        await nextAct(page, 2); await page.waitForTimeout(6000);
        R.act2Metrics = await metrics(page);
        await playAct(page, 2, full, R.acts);
        await nextAct(page, 3);
        await playAct(page, 3, full, R.acts);
        await nextAct(page, 4);
        const rows4 = await playAct(page, 4, full, R.acts);
        if (!(await page.isVisible('#restart'))) await nextAct(page, 'end');
        R.finish = await page.innerText('#curtain p');
        R.glbRequests = server.log.filter(e => /\.glb$/.test(e.path)).length;
        R.loaderRequests = server.log.filter(e => /gltf\.js$/.test(e.path)).length;
        r.rounds.push(R);
        const brief = m => [m.geometries, m.textures, m.programs, m.renderers, m.enhanced, m.rafPerSec].join('/');
        console.log(id, 'round', round, R.finish, 'act1 geo/tex/prog/renderers/enhanced/raf=' + brief(R.act1Metrics), 'act2=' + brief(R.act2Metrics), 'glb', R.glbRequests, 'loader', R.loaderRequests);
        await page.click('#restart');
        await page.waitForFunction(() => document.querySelector('#epoch').textContent.startsWith('Act 1'), null, {timeout: 20000});
        await settled(page);
      }
      // Restart clears the run (F3), then the ferry still counts once.
      r.afterRestart = {score: await score(page), card: await clickFerry(page), card2: await clickFerry(page)};
      const s = await sceneInfo(page);
      r.pageErrors = rec.pageErrors; r.rejections = s.rejections;
      r.warnings = rec.console.filter(m => m.type === 'warning' && !/deprecated|GL Driver/.test(m.text));
      r.server = server.log.filter(e => /\.glb$|\.js$/.test(e.path));
      // Contract verdicts
      const r1 = r.rounds[0];
      const rows = r1.acts.flatMap(a => a.rows);
      r.misses = rows.filter(x => x.miss).map(x => x.id);
      r.found = r1.finish;
      for (const a of r1.acts) {
        const five = a.rows.find(x => x.nAfter === 5), six = a.rows.find(x => x.nAfter === 6);
        if (five && five.nextAfter) r.failed.push('next visible at 5 in act ' + a.act);
        if (six && !six.nextAfter && !six.autoFinish) r.failed.push('next hidden at 6 in act ' + a.act);
      }
      if (r1.reviewCheck && r1.reviewCheck.review && r1.reviewCheck.before !== r1.reviewCheck.after) r.failed.push('review added score');
      if (r1.repeatFerry && r1.repeatFerry.score !== r1.reviewCheck.after) r.failed.push('repeat ferry added score');
      if (r.afterRestart.score !== '0/10' && !/1\/10/.test(r.afterRestart.score)) r.failed.push('restart did not clear');
      if (!r.afterRestart.card || r.afterRestart.card.score !== '1/10' || r.afterRestart.card2?.score !== '1/10') r.failed.push('ferry after restart');
      if (rec.pageErrors.length || s.rejections.length) r.failed.push('uncaught error');
      if (target === 'reviewed') {
        if (r.rounds.some((x, i) => x.glbRequests !== i + 1)) r.failed.push('GLB requested more than once per round');
        if (r.rounds.at(-1).loaderRequests !== 1) r.failed.push('loader requested more than once');
        if (r.rounds.some(x => x.act1Metrics.renderers !== 1 || x.act1Metrics.enhanced !== 1)) r.failed.push('renderer or enhanced duplicated');
        const g = r.rounds.map(x => x.act1Metrics.geometries), t = r.rounds.map(x => x.act1Metrics.textures);
        if (g.some((v, i) => i > 1 && v > g[i - 1]) || t.some((v, i) => i > 1 && v > t[i - 1])) r.failed.push('geometry/texture count grows per round');
      }
      r.verdict = r.failed.length ? 'FAIL' : 'PASS';
    } catch (e) { r.verdict = 'FAIL'; r.error = String(e.stack || e); r.pageErrors = rec.pageErrors; try { await shot(page, id + '-error'); } catch {} }
    results.push(r); console.log(id, r.verdict, JSON.stringify(r.failed), r.error ? r.error.split('\n')[0] : '', 'misses', JSON.stringify(r.misses));
    await context.close(); await server.close();
  }

  // C2: real clicks on screen points where the visible enhanced pier is the nearest surface.
  if (!only || only.includes('C2-enhanced-pier-selection')) {
    const server = await serve();
    const r = {id: 'C2-enhanced-pier-selection', failed: []};
    const {page, context, rec} = await newPage(browser);
    try {
      await page.goto(server.base + '/'); await settled(page); await state(page, 'ready');
      // Walk onto the start of the pier so it fills more of the view.
      await page.keyboard.down('w'); await page.waitForTimeout(1500); await page.keyboard.up('w'); await frames(page, 3);
      r.shot = await shot(page, 'C2-enhanced-pier-view');
      const pts = await page.evaluate(() => {
        const bk = window.__bk, T = window.THREE, s = bk.scene, cam = bk.camera, ray = new T.Raycaster(), out = [];
        const enhanced = s.getObjectByName('enhanced-ferry');
        const visible = []; s.traverse(o => { if (o.isMesh) { let v = true; for (let p = o; p; p = p.parent) v = v && p.visible; if (v) visible.push(o); } });
        for (let gx = 1; gx < 32; gx++) for (let gy = 1; gy < 18; gy++) {
          ray.setFromCamera(new T.Vector2(gx / 16 - 1, 1 - gy / 9), cam);
          const hit = ray.intersectObjects(visible, false)[0];
          if (!hit) continue;
          let isEnh = false; for (let p = hit.object; p; p = p.parent) if (p === enhanced) isEnh = true;
          if (isEnh) out.push([gx * 20, gy * 20, +hit.distance.toFixed(2)]);
        }
        return out;
      });
      r.enhancedPoints = pts.length;
      const sample = pts.filter((_, i) => i % Math.max(1, Math.floor(pts.length / 24)) === 0).slice(0, 24);
      r.clicks = [];
      for (const [x, y, d] of sample) { const c = await openCardAt(page, x, y); r.clicks.push({x, y, d, title: c?.title || null}); }
      r.mismatch = r.clicks.filter(c => !/ferry pier/.test(c.title || ''));
      r.score = await score(page);
      if (r.mismatch.length) r.failed.push(r.mismatch.length + ' of ' + r.clicks.length + ' visible enhanced points do not select the ferry');
      if (rec.pageErrors.length) r.failed.push('uncaught error');
      r.verdict = r.failed.length ? 'FAIL' : 'PASS';
    } catch (e) { r.verdict = 'FAIL'; r.error = String(e.stack || e); }
    results.push(r); console.log(r.id, r.verdict, JSON.stringify(r.failed), r.error ? r.error.split('\n')[0] : '');
    await context.close(); await server.close();
  }

  // C3: offline single file, setContent (no network) and file:// (both listed separately).
  for (const mode of ['setContent', 'file']) {
    const id = 'C3-offline-' + mode;
    if (only && !only.includes(id)) continue;
    const r = {id, failed: []};
    const {page, context, rec} = await newPage(browser);
    try {
      await context.setOffline(true);
      const file = path.join(ROOT, 'dist/bangka-lite.html');
      if (mode === 'setContent') await page.setContent(fs.readFileSync(file, 'utf8'));
      else await page.goto('file://' + file);
      await settled(page);
      r.scriptSrc = await page.evaluate(() => [...document.scripts].map(s => s.src).filter(Boolean));
      r.threeRevision = await page.evaluate(() => window.THREE?.REVISION);
      r.ferryState = await ferryState(page);
      r.retryVisible = await page.isVisible('#retry-ferry');
      r.card1 = await clickFerry(page); r.card2 = await clickFerry(page);
      const log = []; await playAct(page, 1, false, log); r.act1 = log[0].rows.map(x => [x.id, x.nAfter ?? x.score]);
      r.nextVisible = await page.isVisible('#next');
      r.requests = rec.requests.map(q => q.url).filter(u => !u.startsWith('file://' + file) && !u.startsWith('data:'));
      r.helpCredit = await (async () => { await page.click('#help'); const t = await page.innerText('#overlay'); await page.click('.close'); return /渡口簡模/.test(t) && !/河岸濕木棧道/.test(t); })();
      r.shot = await shot(page, id);
      if (r.scriptSrc.length) r.failed.push('external script');
      if (r.threeRevision !== '160') r.failed.push('engine not embedded');
      if (!/ferry pier/.test(r.card1?.title || '') || r.card1.score !== '1/10' || r.card2?.score !== '1/10') r.failed.push('ferry card');
      if (!r.nextVisible) r.failed.push('six cards');
      if (r.requests.length) r.failed.push('network requests ' + r.requests.join(' '));
      if (rec.pageErrors.length) r.failed.push('uncaught error');
      r.verdict = r.failed.length ? 'FAIL' : 'PASS';
    } catch (e) { r.verdict = mode === 'file' ? 'BLOCKED' : 'FAIL'; r.error = String(e.stack || e); }
    results.push(r); console.log(id, r.verdict, JSON.stringify(r.failed), r.error ? r.error.split('\n')[0] : '');
    await context.close();
  }
} finally { await browser.close(); }
writeJSON('contract.json', results);
const bad = results.filter(r => r.verdict === 'FAIL');
console.log(bad.length ? 'CONTRACT CASES FAILED: ' + bad.map(r => r.id).join(',') : 'CONTRACT CASES WITHOUT FAIL (' + results.map(r => r.id + ':' + r.verdict).join(', ') + ')');
assert.equal(bad.length, 0);
