// BK-05 review: sample GLB path (?pier=sample), phone emulation picks low.glb (SIMULATED,
// not a device), same-site request inventory and byte sizes for the first screen.
import assert from 'node:assert/strict';
import {serve, launch, newPage, state, score, settled, clickFerry, openCardAt, sceneInfo, writeJSON, shot, frames} from './lib.mjs';
const server = await serve(); const browser = await launch(); const out = [];
try {
  { // sample GLB
    const {page, context, rec} = await newPage(browser);
    await page.goto(server.base + '/?pier=sample'); await settled(page); await state(page, 'ready'); await frames(page, 3);
    const s = await sceneInfo(page);
    const r = {id: 'X1-sample-glb', glb: server.log.filter(e => /\.glb$/.test(e.path)).map(e => e.path), enhanced: s.enhanced, legacyVisible: s.legacyVisible,
      card: await clickFerry(page), card2: await clickFerry(page), shot: await shot(page, 'X1-sample-ready'), errors: rec.pageErrors};
    r.verdict = r.glb.join() === '/assets/ferry.glb' && s.enhanced === 1 && /ferry pier/.test(r.card?.title || '') && r.card2?.score === '1/10' && !rec.pageErrors.length ? 'PASS' : 'FAIL';
    out.push(r); await context.close(); server.log.length = 0;
  }
  { // phone emulation (Chromium device emulation, not a physical iPhone)
    const context = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 3,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'});
    const {INSTRUMENT} = await import('./lib.mjs'); await context.addInitScript(INSTRUMENT);
    const page = await context.newPage(); const errors = []; page.on('pageerror', e => errors.push(String(e)));
    await page.goto(server.base + '/'); await settled(page); await state(page, 'ready'); await frames(page, 3);
    const s = await sceneInfo(page);
    const r = {id: 'X2-phone-emulation-low', glb: server.log.filter(e => /\.glb$/.test(e.path)).map(e => e.path), enhanced: s.enhanced, shot: await shot(page, 'X2-phone-emulation-ready'), errors};
    // tap on the projected ferry anchor
    const pt = await page.evaluate(() => { const T = window.THREE, bk = window.__bk; const e = bk.scene.getObjectByName('enhanced-ferry'); const b = new T.Box3().setFromObject(e); const p = new T.Vector3((b.min.x + b.max.x) / 2, b.max.y, b.max.z - 1.5).project(bk.camera); const r = document.querySelector('#view').getBoundingClientRect(); return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height]; });
    await page.touchscreen.tap(pt[0], pt[1]);
    r.tap = await page.waitForSelector('#continue', {timeout: 3000}).then(async () => ({title: await page.innerText('#overlay h2'), score: await page.innerText('#score')}), () => null);
    r.verdict = r.glb.join() === '/assets/pier/low.glb' && s.enhanced === 1 && !errors.length ? 'SIMULATED' : 'FAIL';
    out.push(r); await context.close(); server.log.length = 0;
  }
  { // first screen request inventory and bytes (local, unthrottled: sizes only, timing not E2-compliant)
    const {page, context, rec} = await newPage(browser);
    const sizes = [];
    page.on('response', async res => { try { const b = await res.body(); sizes.push({url: res.url().replace(/^http:\/\/127\.0\.0\.1:\d+/, ''), bytes: b.length, status: res.status()}); } catch {} });
    const t0 = Date.now(); await page.goto(server.base + '/'); await settled(page); const tInteractive = Date.now() - t0;
    await state(page, 'ready'); const tReady = Date.now() - t0;
    const initial = sizes.filter(s => !/\.glb$|gltf\.js$/.test(s.url));
    const r = {id: 'X3-requests-and-bytes', sizes, initialBytes: initial.reduce((a, s) => a + s.bytes, 0), enhancementBytes: sizes.filter(s => /\.glb$|gltf\.js$/.test(s.url)).reduce((a, s) => a + s.bytes, 0),
      origins: [...new Set(rec.requests.map(q => q.url.startsWith('/') ? 'same-site' : q.url.startsWith('blob:http://127.0.0.1') ? 'same-site-blob' : q.url))], tInteractiveMs: tInteractive, tReadyMs: tReady,
      threeCopies: sizes.filter(s => /three\.min\.js$/.test(s.url)).length};
    r.verdict = r.origins.every(o => o.startsWith('same-site')) && r.threeCopies === 1 ? 'PASS' : 'FAIL';
    out.push(r); await context.close();
  }
} finally { await browser.close(); await server.close(); }
writeJSON('extras.json', out);
for (const r of out) console.log(r.id, r.verdict, JSON.stringify({glb: r.glb, card: r.card, tap: r.tap, initialBytes: r.initialBytes, enhancementBytes: r.enhancementBytes, origins: r.origins, t: [r.tInteractiveMs, r.tReadyMs], sizes: r.sizes?.map(s => s.url + ':' + s.bytes)}));
assert.ok(out.every(r => r.verdict !== 'FAIL'));
