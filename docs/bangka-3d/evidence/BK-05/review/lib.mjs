// BK-05 independent review harness (Claude, review role). Read-only against the
// reviewed tree: serves the repository root over a local HTTP server with
// per-path fault injection and observes the page through instrumentation only.
// It never writes game state (found, score, act) and never calls card().
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright';

export const ROOT = path.resolve(process.env.BK_ROOT || process.cwd());
export const OUT = path.resolve(process.env.BK_OUT || path.join(ROOT, 'docs/bangka-3d/evidence/BK-05/review/out'));
fs.mkdirSync(OUT, {recursive: true});
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png', '.json': 'application/json'};

// ---- GLB helpers used to build realistic broken payloads -------------------
export function glbParts(buf) {
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const rest = buf.subarray(20 + jsonLen);
  return {json, rest};
}
export function glbBuild(json, rest) {
  let j = Buffer.from(JSON.stringify(json), 'utf8');
  const pad = (4 - (j.length % 4)) % 4;
  j = Buffer.concat([j, Buffer.alloc(pad, 0x20)]);
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + j.length + rest.length, 8);
  head.writeUInt32LE(j.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([head, j, rest]);
}
export function variant(file, kind) {
  const buf = fs.readFileSync(path.join(ROOT, file));
  const {json, rest} = glbParts(buf);
  if (kind === 'draco') {
    json.extensionsUsed = [...(json.extensionsUsed || []), 'KHR_draco_mesh_compression'];
    json.extensionsRequired = [...(json.extensionsRequired || []), 'KHR_draco_mesh_compression'];
    json.meshes[0].primitives[0].extensions = {KHR_draco_mesh_compression: {bufferView: 0, attributes: {POSITION: 0}}};
  } else if (kind === 'meshopt') {
    json.extensionsUsed = [...(json.extensionsUsed || []), 'EXT_meshopt_compression'];
    json.extensionsRequired = [...(json.extensionsRequired || []), 'EXT_meshopt_compression'];
    json.bufferViews[0].extensions = {EXT_meshopt_compression: {buffer: 0, byteOffset: 0, byteLength: json.bufferViews[0].byteLength, byteStride: 4, count: 1, mode: 'ATTRIBUTES'}};
  } else if (kind === 'decodefail') {
    // Valid header and JSON, but every accessor points at a missing bufferView.
    for (const a of json.accessors) a.bufferView = 9999;
  } else throw Error(kind);
  return glbBuild(json, rest);
}

// ---- local server with fault queue ----------------------------------------
export async function serve(root = ROOT) {
  const plan = new Map(); // pathname -> array of modes, consumed in order
  const holds = new Map(); // id -> resolve
  const log = [];
  const t0 = Date.now();
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    let p = decodeURIComponent(u.pathname); if (p === '/') p = '/index.html';
    const queue = plan.get(p);
    const mode = queue && queue.length ? queue.shift() : 'ok';
    const entry = {path: p, mode, start: Date.now() - t0, end: null, status: null, aborted: false};
    log.push(entry);
    req.on('close', () => { if (!res.writableEnded) entry.aborted = true; });
    const send = (status, body, type) => {
      if (res.destroyed || entry.aborted) { entry.end = Date.now() - t0; entry.status = 'client-gone'; return; }
      res.writeHead(status, {'content-type': type || MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store'});
      res.end(body); entry.status = status; entry.end = Date.now() - t0;
    };
    const file = path.join(root, p);
    if (!file.startsWith(root)) return send(403, 'no');
    try {
      if (mode.startsWith('hold')) { // hold:<id>
        await new Promise(r => holds.set(mode.split(':')[1] || 'default', r));
      }
      if (mode.startsWith('delay:')) await new Promise(r => setTimeout(r, Number(mode.split(':')[1])));
      if (mode === '404') return send(404, 'not found', 'text/plain');
      if (mode === '500') return send(500, 'server error', 'text/plain');
      if (mode === 'empty') return send(200, Buffer.alloc(0));
      if (mode === 'garbage') return send(200, 'bad');
      if (mode === 'disconnect') { entry.status = 'socket-destroyed'; entry.end = Date.now() - t0; return req.socket.destroy(); }
      const real = fs.readFileSync(file);
      if (mode === 'truncated') return send(200, real.subarray(0, real.length >> 1));
      if (['draco', 'meshopt', 'decodefail'].includes(mode)) return send(200, variant(p.slice(1), mode));
      return send(200, real);
    } catch (e) { return send(404, String(e.message), 'text/plain'); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  return {
    base, log, plan,
    set(p, ...modes) { plan.set(p, modes); },
    release(id = 'default') { const r = holds.get(id); holds.delete(id); if (r) r(); return !!r; },
    held(id = 'default') { return holds.has(id); },
    close: () => new Promise(r => { for (const r2 of holds.values()) r2(); server.closeAllConnections?.(); server.close(r); }),
  };
}

// ---- browser and instrumentation ------------------------------------------
export async function launch() {
  return chromium.launch({executablePath: process.env.CHROME_PATH || undefined, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']});
}
// Observation hooks only. They record renderers, the rendered scene/camera,
// dispose events of every loader result, listener counts and rAF calls.
// Optional loader timing faults (hold/reject a decode) are injected only into
// GLTFLoader.parseAsync and never touch game state.
export const INSTRUMENT = `(() => {
 const bk = window.__bk = {errors:[],rejections:[],warns:[],renderers:0,raf:0,listeners:{},parsed:[],parseCalls:0,holdParse:null,rejectParse:false,disableWebGL:false};
 addEventListener('unhandledrejection', e => bk.rejections.push(String(e.reason && e.reason.stack || e.reason)));
 addEventListener('error', e => bk.errors.push(String(e.message)));
 const raf = window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame = cb => { bk.raf++; return raf(cb); };
 const add = EventTarget.prototype.addEventListener;
 EventTarget.prototype.addEventListener = function(type, ...rest) { bk.listeners[type] = (bk.listeners[type] || 0) + 1; return add.call(this, type, ...rest); };
 const getContext = HTMLCanvasElement.prototype.getContext;
 HTMLCanvasElement.prototype.getContext = function(type, ...rest) { if (bk.disableWebGL && /webgl/.test(type)) return null; return getContext.call(this, type, ...rest); };
 let three, ferry;
 Object.defineProperty(window, 'THREE', {configurable: true, get() { return three; }, set(v) { three = v; queueMicrotask(() => patch(v)); }});
 function patch(T) {
   if (!T || !T.WebGLRenderer || T.__bkPatched) return; T.__bkPatched = true;
   const R = T.WebGLRenderer;
   function Wrapped(...a) { const r = new R(...a); bk.renderers++; bk.renderer = r; const render = r.render.bind(r); r.render = (s, c) => { bk.scene = s; bk.camera = c; return render(s, c); }; return r; }
   Wrapped.prototype = R.prototype; T.WebGLRenderer = Wrapped;
 }
 Object.defineProperty(window, 'FerryGLTF', {configurable: true, get() { return ferry; }, set(v) { ferry = v; queueMicrotask(() => patchLoader(v)); }});
 function patchLoader(F) {
   if (!F || !F.GLTFLoader || F.__bkPatched) return; F.__bkPatched = true;
   const proto = F.GLTFLoader.prototype, parse = proto.parseAsync;
   proto.parseAsync = async function(...args) {
     const n = ++bk.parseCalls;
     const result = await parse.apply(this, args);
     const rec = {n, geometries:0, materials:0, textures:0, disposed:{geometry:0, material:0, texture:0}, released:false};
     const seen = new Set();
     result.scene.traverse(o => {
       if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); rec.geometries++; o.geometry.addEventListener('dispose', () => rec.disposed.geometry++); }
       for (const m of [].concat(o.material || [])) {
         if (seen.has(m)) continue; seen.add(m); rec.materials++; m.addEventListener('dispose', () => rec.disposed.material++);
         for (const t of Object.values(m)) if (t && t.isTexture && !seen.has(t)) { seen.add(t); rec.textures++; t.addEventListener('dispose', () => rec.disposed.texture++); }
       }
     });
     bk.parsed.push(rec);
     const hold = bk.holdParse;
     if (hold === 'all' || (hold === 'first' && n === 1)) {
       const reject = bk.rejectParse;
       await new Promise(r => { bk.releaseParse = r; });
       if (reject) throw new Error('injected late decode failure');
     }
     return result;
   };
 }
})();`;

export async function newPage(browser, {viewport = {width: 640, height: 360}, init = ''} = {}) {
  const context = await browser.newContext({viewport});
  await context.addInitScript(INSTRUMENT + init);
  const page = await context.newPage();
  const t0 = Date.now();
  const rec = {pageErrors: [], console: [], requests: [], failed: []};
  page.on('pageerror', e => rec.pageErrors.push(String(e.stack || e)));
  page.on('console', async msg => {
    const item = {type: msg.type(), text: msg.text().slice(0, 300), t: Date.now() - t0};
    if (msg.type() === 'warning' || msg.type() === 'error') {
      try { item.stack = await msg.args()[1]?.evaluate(e => e && e.stack ? String(e.stack) : null); } catch {}
    }
    rec.console.push(item);
  });
  page.on('request', r => rec.requests.push({url: r.url().replace(/^http:\/\/127\.0\.0\.1:\d+/, ''), t: Date.now() - t0}));
  page.on('requestfailed', r => rec.failed.push({url: r.url().replace(/^http:\/\/127\.0\.0\.1:\d+/, ''), error: r.failure()?.errorText, t: Date.now() - t0}));
  return {page, context, rec};
}

// ---- interaction helpers (real pointer / keyboard only) -------------------
export const state = (page, s, timeout = 30000) => page.waitForSelector('[data-ferry="' + s + '"]', {state: 'attached', timeout});
export const ferryState = page => page.evaluate(() => document.querySelector('#view').dataset.ferry || null);
export const score = page => page.innerText('#score');
export async function settled(page) { await page.waitForSelector('#curtain', {state: 'hidden', timeout: 30000}); }
export async function frames(page, n = 2) { await page.evaluate(n => new Promise(r => { let k = n; const f = () => (--k ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); }), n); }
export async function openCardAt(page, x, y) {
  await page.mouse.click(x, y);
  const ok = await page.waitForSelector('#continue', {timeout: 3000}).then(() => true, () => false);
  if (!ok) return null;
  const title = await page.innerText('#overlay h2');
  const eyebrow = await page.innerText('#overlay .eyebrow');
  const s = await score(page);
  await page.click('.close');
  return {title, eyebrow, score: s};
}
export const clickFerry = (page, vp = {width: 640, height: 360}) => openCardAt(page, vp.width / 2, vp.height * 215 / 360);
// Journal "Locate" (a real HUD control) then a real pointer click at the view centre.
export async function locateAndClick(page, id, vp = {width: 640, height: 360}) {
  await page.click('#book');
  const row = await page.$('[data-id="' + id + '"]');
  const disabled = await row.evaluate(b => b.disabled);
  if (disabled) { await page.click('.close'); return {id, skipped: 'disabled'}; }
  const label = await row.innerText();
  if (!/Locate/.test(label)) { // already found: open as review, count must not change
    const before = await score(page);
    await row.click();
    const eyebrow = await page.innerText('#overlay .eyebrow');
    const after = await score(page);
    await page.click('.close');
    return {id, review: true, eyebrow, before, after};
  }
  await row.click();
  await frames(page, 3);
  const r = await openCardAt(page, vp.width / 2, vp.height / 2);
  return {id, ...(r || {miss: true})};
}
export async function sceneInfo(page) {
  return page.evaluate(() => {
    const bk = window.__bk, s = bk.scene, info = bk.renderer?.info;
    let enhanced = 0, legacyVisible = null;
    if (s) s.traverse(o => {
      if (o.name === 'enhanced-ferry') enhanced++;
      const it = o.userData?.item; if (it?.id === 'act1-ferry' && o !== it.badge && o !== it.ring) legacyVisible = (legacyVisible ?? true) && o.visible;
    });
    return {enhanced, legacyVisible, geometries: info?.memory.geometries, textures: info?.memory.textures, programs: info?.programs?.length,
      renderers: bk.renderers, parsed: bk.parsed, rejections: bk.rejections, errors: bk.errors, camera: bk.camera?.position.toArray().map(v => +v.toFixed(3))};
  });
}
export async function walk(page, key = 'w', ms = 600) {
  const a = (await sceneInfo(page)).camera; await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); await frames(page, 2);
  const b = (await sceneInfo(page)).camera; return {from: a, to: b, moved: !!a && !!b && a.some((v, i) => Math.abs(v - b[i]) > 0.05)};
}
export function writeJSON(name, data) { fs.writeFileSync(path.join(OUT, name), JSON.stringify(data, null, 2) + '\n'); }
export async function shot(page, name) { await page.screenshot({path: path.join(OUT, name + '.png')}); return name + '.png'; }
export const actIds = (page, a) => page.evaluate(a => DATA.cards.filter(c => c.act === a).map(c => c.id), a);
