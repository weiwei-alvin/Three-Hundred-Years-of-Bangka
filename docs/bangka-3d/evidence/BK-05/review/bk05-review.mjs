// BK-05 independent review replay (Claude). Read-only against the reviewed SHA.
// Run from repo root: CHROME_PATH=<chrome> node docs/bangka-3d/evidence/BK-05/review/bk05-review.mjs
// Every case enters through http://localhost/ (index.html) and clicks real canvas coordinates.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const OUT = 'docs/bangka-3d/evidence/BK-05/review';
const SHOT = p => path.join(OUT, 'screens', p);
fs.mkdirSync(path.join(OUT, 'screens'), {recursive: true});

// ---- fixtures built in memory from the reviewed assets (nothing written to the impl tree)
function glbSplit(buf) {
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8').replace(/\s+$/, ''));
  const binStart = 20 + jsonLen;
  const bin = binStart < buf.length ? buf.subarray(binStart + 8, binStart + 8 + buf.readUInt32LE(binStart)) : Buffer.alloc(0);
  return {json, bin};
}
function glbJoin(json, bin, rawJson) {
  const pad = (b, c) => Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4, c)]);
  const j = pad(rawJson ?? Buffer.from(JSON.stringify(json)), 0x20);
  const b = pad(bin, 0);
  const total = 12 + 8 + j.length + (b.length ? 8 + b.length : 0);
  const h = Buffer.alloc(12); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(total, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(j.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const parts = [h, jh, j];
  if (b.length) { const bh = Buffer.alloc(8); bh.writeUInt32LE(b.length, 0); bh.writeUInt32LE(0x004e4942, 4); parts.push(bh, b); }
  return Buffer.concat(parts);
}
const sample = fs.readFileSync('assets/ferry.glb');
const high = fs.readFileSync('assets/pier/high.glb');
const fixtures = (() => {
  const {json, bin} = glbSplit(sample);
  // Real "decoder missing": Draco-required primitive, no DRACOLoader is configured in the page.
  const draco = structuredClone(json);
  draco.extensionsUsed = ['KHR_draco_mesh_compression'];
  draco.extensionsRequired = ['KHR_draco_mesh_compression'];
  draco.meshes[0].primitives[0].extensions = {KHR_draco_mesh_compression: {bufferView: 0, attributes: {POSITION: 0}}};
  return {
    short: Buffer.from('bad'),                                                     // not a GLB at all
    badJson: glbJoin(null, bin, Buffer.from('{"asset":{"version":"2.0"},"buffers":[')), // valid header, broken JSON
    truncBin: glbJoin(json, bin.subarray(0, 16)),                                  // valid JSON, BIN too short
    draco: glbJoin(draco, bin),
  };
})();

// ---- harness
const results = [];
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
console.log('browser', browser.version());

async function open({url = 'http://localhost/', viewport = {width: 640, height: 360}, mobile = false, glb = () => 'ok', gltfjs = () => 'ok'} = {}) {
  const ctx = await browser.newContext({viewport, isMobile: mobile, hasTouch: mobile});
  const p = await ctx.newPage();
  const log = {requests: [], external: [], errors: [], warnings: [], holds: [], t0: Date.now()};
  p.on('pageerror', e => log.errors.push(e.message));
  p.on('console', m => { if (m.type() === 'warning') log.warnings.push(m.text().slice(0, 200)); });
  await p.route('**/*', async r => {
    const u = new URL(r.request().url());
    log.requests.push({path: u.pathname, t: Date.now() - log.t0});
    if (u.origin !== 'http://localhost') { log.external.push(u.href); return r.abort(); }
    const file = '.' + (u.pathname === '/' ? '/index.html' : u.pathname);
    const serve = () => r.fulfill({contentType: u.pathname === '/' ? 'text/html' : undefined, path: file}).catch(e => log.holds.push('late fulfill rejected: ' + e.message.split('\n')[0]));
    if (u.pathname.endsWith('gltf.js')) { const m = gltfjs(); if (m === '404') return r.fulfill({status: 404}); }
    if (u.pathname.endsWith('.glb')) {
      const m = glb(u.pathname);
      if (m === '404') return r.fulfill({status: 404});
      if (fixtures[m]) return r.fulfill({status: 200, contentType: 'model/gltf-binary', body: fixtures[m]});
      if (m === 'hold') { await new Promise(res => log.holds.push(res)); return serve(); }
    }
    return serve();
  });
  // Page-clock timestamps: when #curtain first becomes hidden after the act card, and when fetch() for a GLB starts.
  await p.addInitScript(() => {
    window.__t = {glbFetch: []};
    const f = window.fetch;
    window.fetch = function (u, ...a) { if (String(u).endsWith('.glb')) window.__t.glbFetch.push({u: String(u), at: performance.now(), curtainHidden: !!document.querySelector('#curtain')?.hidden, bootMs: performance.now()}); return f.call(this, u, ...a); };
    document.addEventListener('DOMContentLoaded', () => {
      const c = document.querySelector('#curtain');
      new MutationObserver(() => { if (c.hidden && window.__t.curtainAt === undefined) window.__t.curtainAt = performance.now(); }).observe(c, {attributes: true, attributeFilter: ['hidden']});
    });
  });
  await p.goto(url);
  await p.waitForSelector('#curtain', {state: 'hidden', timeout: 60000});
  log.curtainHidden = Date.now() - log.t0;
  return {p, ctx, log};
}
const ferryState = (p, s, timeout = 30000) => p.waitForSelector('[data-ferry="' + s + '"]', {state: 'attached', timeout});
async function clickFerry(p, expectFresh) {
  await p.mouse.click(320, 215);
  await p.waitForSelector('#continue', {timeout: 5000});
  const h2 = await p.innerText('#overlay h2'), eyebrow = await p.innerText('#overlay .eyebrow'), score = await p.innerText('#score');
  await p.click('.close');
  assert.match(h2, /^ferry pier/i, 'card is act1-ferry');
  assert.equal(score, '1/10', 'score stays 1/10');
  if (expectFresh !== undefined) assert.match(eyebrow, expectFresh ? /Discovered/i : /Field notes/i);
  return {h2: h2.split('\n')[0], eyebrow: eyebrow.trim(), score};
}
// Wrap the real r160 parser to observe results and their disposal (does not alter behaviour).
const instrument = p => p.evaluate(() => {
  if (window.__probe) return;
  const proto = FerryGLTF.GLTFLoader.prototype, orig = proto.parseAsync;
  window.__probe = {calls: 0, results: []};
  proto.parseAsync = async function (...a) {
    window.__probe.calls++;
    const r = await orig.apply(this, a);
    const rec = {geo: 0, geoDisposed: 0, tex: 0, texDisposed: 0, mat: 0, matDisposed: 0};
    const seen = new Set();
    r.scene.traverse(o => {
      if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); rec.geo++; o.geometry.addEventListener('dispose', () => rec.geoDisposed++); }
      for (const m of [].concat(o.material || [])) {
        if (seen.has(m)) continue; seen.add(m); rec.mat++; m.addEventListener('dispose', () => rec.matDisposed++);
        for (const t of Object.values(m)) if (t?.isTexture && !seen.has(t)) { seen.add(t); rec.tex++; t.addEventListener('dispose', () => rec.texDisposed++); }
      }
    });
    window.__probe.results.push(rec);
    if (window.__probe.hold) await new Promise(res => window.__probe.release = res);
    return r;
  };
});
const probe = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__probe)));
const count = (log, re) => log.requests.filter(r => re.test(r.path)).length;
async function reachSix(p) {
  for (const id of ['banyan', 'thatched-hut', 'straw-shed', 'fishing-net', 'clay-pot', 'canoe', 'reeds', 'carrying-pole', 'sailboat']) {
    await p.click('#book');
    await p.click('[data-id="act1-' + id + '"]');
    await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    await p.mouse.click(320, 180);
    if (await p.isVisible('#continue')) await p.click('.close');
    if (await p.isVisible('#next')) break;
  }
  assert.equal(await p.innerText('#score'), '6/10');
}
async function run(id, title, fn) {
  const t = Date.now();
  try { const detail = await fn(); results.push({id, title, status: 'PASS', ms: Date.now() - t, detail}); console.log('PASS', id, title, JSON.stringify(detail)); }
  catch (e) { results.push({id, title, status: 'FAIL', ms: Date.now() - t, error: String(e.stack || e).split('\n').slice(0, 4).join(' | ')}); console.log('FAIL', id, title, e.message); }
}

// R1 simple model clickable before GLB arrives; single core; GLB requested only after curtain lifts.
await run('R1', '簡模先可點、單一核心、解除鎖定後才請求', async () => {
  const {p, ctx, log} = await open({glb: () => 'hold'});
  try {
    await ferryState(p, 'loading');
    await p.screenshot({path: SHOT('R1-loading-simple.png')});
    const first = await clickFerry(p, true);
    while (!log.holds.length || typeof log.holds[0] !== 'function') await p.waitForTimeout(50);
    log.holds.shift()();
    await ferryState(p, 'ready');
    await p.screenshot({path: SHOT('R1-ready-glb.png')});
    const again = await clickFerry(p, false);
    const glbReq = log.requests.find(r => r.path.endsWith('.glb'));
    assert.equal(count(log, /three\.min\.js$/), 1, 'three.min.js once');
    assert.equal(count(log, /gltf\.js$/), 1, 'gltf.js once');
    assert.equal(count(log, /\.glb$/), 1, 'one GLB');
    assert.equal(glbReq.path, '/assets/pier/high.glb');
    const t = await p.evaluate(() => window.__t);
    assert.equal(t.glbFetch.length, 1);
    assert.equal(t.glbFetch[0].curtainHidden, true, 'GLB fetch starts only after the act curtain is hidden (lock released)');
    assert.deepEqual(log.external, [], 'no CDN');
    assert.deepEqual(log.errors, []);
    return {first, again, glb: glbReq, pageTiming: t, curtainHiddenMs: log.curtainHidden, requests: log.requests.map(r => r.path)};
  } finally { await ctx.close(); }
});

// R2 faults in sequence on one visit: 404, short, bad JSON, truncated BIN, real Draco-missing, 12 s timeout + late arrival, retry OK, WebGL loss.
await run('R2', '四類故障＋逾時晚到＋重試＋WebGL 中斷', async () => {
  let mode = '404';
  const {p, ctx, log} = await open({glb: () => mode});
  try {
    const steps = [];
    await ferryState(p, 'fallback');
    await instrument(p);
    steps.push({mode, card: await clickFerry(p, true)});
    for (mode of ['short', 'badJson', 'truncBin', 'draco']) {
      const w0 = log.warnings.length;
      await p.click('#retry-ferry');
      await ferryState(p, 'fallback');
      steps.push({mode, warn: log.warnings.slice(w0).join(' / ').slice(0, 160), card: await clickFerry(p, false)});
    }
    mode = 'hold';
    const callsBefore = (await probe(p)).calls;
    const t = Date.now();
    await p.click('#retry-ferry');
    await ferryState(p, 'loading');
    await ferryState(p, 'fallback', 20000);
    const waited = Date.now() - t;
    assert.ok(waited >= 11500 && waited <= 14500, 'fallback near 12 s, got ' + waited);
    while (typeof log.holds[0] !== 'function') await p.waitForTimeout(50);
    log.holds.shift()();
    await p.waitForTimeout(1500);
    assert.equal(await p.getAttribute('#view', 'data-ferry'), 'fallback', 'late response did not flip state');
    assert.equal((await probe(p)).calls, callsBefore, 'late response never parsed');
    steps.push({mode: 'timeout+late', waitedMs: waited, card: await clickFerry(p, false)});
    mode = 'ok';
    await p.click('#retry-ferry');
    await ferryState(p, 'ready');
    steps.push({mode: 'retry-ok', card: await clickFerry(p, false)});
    await p.screenshot({path: SHOT('R2-retry-ready.png')});
    await p.evaluate(() => document.querySelector('#view canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await ferryState(p, 'canvas');
    await p.waitForTimeout(500);
    steps.push({mode: 'webgl-lost', card: await clickFerry(p, false)});
    await p.screenshot({path: SHOT('R2-canvas-after-loss.png')});
    const pr = await probe(p);
    const last = pr.results.at(-1);
    assert.ok(last && last.geoDisposed >= last.geo && last.texDisposed >= last.tex, 'enhanced resources released on WebGL loss ' + JSON.stringify(last));
    assert.equal(count(log, /three\.min\.js$/), 1);
    assert.equal(count(log, /gltf\.js$/), 1);
    assert.deepEqual(log.external, []);
    return {steps, probe: pr, glbRequests: count(log, /\.glb$/), lateFulfill: log.holds.filter(h => typeof h === 'string')};
  } finally { await ctx.close(); }
});

// R3 loader script 404, then retry re-requests only the loader.
await run('R3', 'GLTFLoader 腳本 404 後重試', async () => {
  let g = '404';
  const {p, ctx, log} = await open({gltfjs: () => g});
  try {
    await ferryState(p, 'fallback');
    const a = await clickFerry(p, true);
    g = 'ok';
    await p.click('#retry-ferry');
    await ferryState(p, 'ready');
    const b = await clickFerry(p, false);
    assert.equal(count(log, /three\.min\.js$/), 1);
    assert.equal(count(log, /gltf\.js$/), 2);
    return {a, b, gltfRequests: count(log, /gltf\.js$/)};
  } finally { await ctx.close(); }
});

// R4 network response held across the act switch (not only decode).
await run('R4', '網路回應延到切幕後才到', async () => {
  const {p, ctx, log} = await open({glb: () => 'hold'});
  try {
    await ferryState(p, 'loading');
    await clickFerry(p, true);
    await reachSix(p);
    await p.click('#next');
    await p.waitForFunction(() => document.querySelector('#epoch').textContent.startsWith('Act 2'));
    await p.waitForSelector('#curtain', {state: 'hidden', timeout: 60000});
    const n = log.requests.length;
    while (typeof log.holds[0] !== 'function') await p.waitForTimeout(50);
    log.holds.shift()();
    await p.waitForTimeout(2000);
    const st = await p.getAttribute('#view', 'data-ferry');
    const hasProbe = await p.evaluate(() => !!window.__probe);
    assert.equal(st, 'simple');
    assert.equal(await p.innerText('#score'), '0/10');
    assert.equal(log.requests.length, n, 'no new requests in Act 2');
    assert.equal(count(log, /\.glb$/), 1);
    assert.deepEqual(log.errors, []);
    await p.screenshot({path: SHOT('R4-act2-after-late.png')});
    return {state: st, lateFulfill: log.holds.filter(h => typeof h === 'string'), instrumented: hasProbe};
  } finally { await ctx.close(); }
});

// R5 ready GLB is released (geometry/material/texture) when leaving Act 1; Act 2 progress starts at 0.
await run('R5', '已顯示 GLB 於離幕時釋放', async () => {
  const {p, ctx, log} = await open({glb: () => 'hold'});
  try {
    await ferryState(p, 'loading');
    await p.waitForFunction(() => !!window.FerryGLTF);
    await instrument(p);
    while (typeof log.holds[0] !== 'function') await p.waitForTimeout(50);
    log.holds.shift()();
    await ferryState(p, 'ready');
    await clickFerry(p, true);
    await reachSix(p);
    await p.click('#next');
    await p.waitForFunction(() => document.querySelector('#epoch').textContent.startsWith('Act 2'));
    await p.waitForSelector('#curtain', {state: 'hidden', timeout: 60000});
    const pr = await probe(p), r = pr.results[0];
    assert.equal(pr.calls, 1);
    assert.ok(r.geoDisposed >= r.geo && r.matDisposed >= r.mat && r.texDisposed >= r.tex, JSON.stringify(r));
    assert.equal(await p.innerText('#score'), '0/10');
    assert.equal(await p.getAttribute('#view', 'data-ferry'), 'simple');
    return {resources: r};
  } finally { await ctx.close(); }
});

// R6 coarse pointer picks low LOD; ?pier=sample replays BK-05 sample.
await run('R6', '粗指標載低 LOD、?pier=sample 樣本', async () => {
  const out = {};
  for (const [k, opt] of Object.entries({mobile: {mobile: true, viewport: {width: 844, height: 390}}, sample: {url: 'http://localhost/?pier=sample'}})) {
    const {p, ctx, log} = await open(opt);
    try {
      await ferryState(p, 'ready');
      out[k] = log.requests.filter(r => r.path.endsWith('.glb')).map(r => r.path);
    } finally { await ctx.close(); }
  }
  assert.deepEqual(out.mobile, ['/assets/pier/low.glb']);
  assert.deepEqual(out.sample, ['/assets/ferry.glb']);
  return out;
});

// R7 offline single file: no enhanced load, zero requests, ferry card opens.
await run('R7', '離線單檔不啟動增強載入（setContent 斷網）', async () => {
  const ctx = await browser.newContext({viewport: {width: 640, height: 360}, offline: true});
  const p = await ctx.newPage(), req = [], errors = [];
  p.on('request', r => req.push(r.url())); p.on('pageerror', e => errors.push(e.message));
  try {
    await p.setContent(fs.readFileSync('dist/bangka-lite.html', 'utf8'), {waitUntil: 'load', timeout: 120000});
    await p.waitForSelector('#curtain', {state: 'hidden', timeout: 120000});
    const card = await clickFerry(p, true);
    const state = await p.getAttribute('#view', 'data-ferry');
    assert.notEqual(state, 'loading'); assert.notEqual(state, 'ready');
    assert.ok(await p.isHidden('#retry-ferry'));
    assert.deepEqual(req.filter(u => !u.startsWith('data:') && u !== 'about:blank'), []);
    await p.screenshot({path: SHOT('R7-offline-setcontent.png')});
    return {card, state, requests: req.length, errors};
  } finally { await ctx.close(); }
});

// R8 direct file:// open of the offline build (recorded as-is; not a substitute for a device test).
await run('R8', '離線單檔直接 file:// 開啟', async () => {
  const ctx = await browser.newContext({viewport: {width: 640, height: 360}});
  const p = await ctx.newPage(), req = [];
  p.on('request', r => req.push(r.url()));
  try {
    await p.goto('file://' + path.resolve('dist/bangka-lite.html'), {timeout: 60000});
    await p.waitForSelector('#curtain', {state: 'hidden', timeout: 120000});
    const card = await clickFerry(p, true);
    return {card, nonFileRequests: req.filter(u => !u.startsWith('file:') && !u.startsWith('data:'))};
  } finally { await ctx.close(); }
});

await browser.close();
fs.writeFileSync(path.join(OUT, 'review-results.json'), JSON.stringify({browser: 'see stdout', results}, null, 1) + '\n');
const failed = results.filter(r => r.status !== 'PASS');
console.log(`${results.length - failed.length}/${results.length} PASS`);
if (failed.length) process.exit(1);
