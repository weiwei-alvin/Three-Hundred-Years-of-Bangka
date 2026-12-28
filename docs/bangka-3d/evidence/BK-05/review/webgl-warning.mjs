// BK-05 review item 09: reproduce the r160 'trim' warning on WebGL context loss,
// capture its stack, check for unhandled rejections, residue and later play.
import assert from 'node:assert/strict';
import {serve, launch, newPage, state, ferryState, score, settled, clickFerry, sceneInfo, writeJSON, frames, locateAndClick, actIds, shot} from './lib.mjs';
const server = await serve(); const browser = await launch(); const out = [];
try {
  for (const when of ['immediately-at-ready', 'after-ready-plus-2s', 'during-loading', 'after-card-modal', 'implementer-sequence']) {
    const {page, context, rec} = await newPage(browser);
    if (when === 'during-loading') server.set('/assets/pier/high.glb', 'delay:3000');
    if (when === 'implementer-sequence') server.set('/assets/pier/high.glb', '404');
    await page.goto(server.base + '/'); await settled(page);
    if (when === 'implementer-sequence') { // 404 -> card -> retry ready -> card, as tests/bundle-b/delivery.mjs
      await page.evaluate(() => 0);
    }
    if (when !== 'during-loading') await state(page, when === 'implementer-sequence' ? 'fallback' : 'ready');
    if (when === 'implementer-sequence') { await clickFerry(page); await page.click('#retry-ferry'); await state(page, 'ready'); await clickFerry(page); }
    if (when === 'after-card-modal') await clickFerry(page);
    if (when === 'after-ready-plus-2s') await page.waitForTimeout(2000);
    await page.evaluate(() => document.querySelector('#view canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await state(page, 'canvas', 10000); await page.waitForTimeout(3500); await frames(page, 3);
    const s = await sceneInfo(page);
    const r = {when, warnings: rec.console.filter(m => (m.type === 'warning' || m.type === 'error') && !/deprecated|GL Driver/.test(m.text)),
      pageErrors: rec.pageErrors, rejections: s.rejections, enhanced: s.enhanced, legacyVisible: s.legacyVisible, parsed: s.parsed};
    r.card = await clickFerry(page); r.card2 = await clickFerry(page);
    if (['after-card-modal', 'implementer-sequence'].includes(when)) { r.card = {...r.card, score: r.card?.score}; }
    const ids = await actIds(page, 1); for (const id of ids) { if (Number((await score(page)).split('/')[0]) >= 6) break; await locateAndClick(page, id); }
    await page.click('#next'); await page.waitForFunction(() => document.querySelector('#epoch').textContent.startsWith('Act 2')); await settled(page);
    r.act2 = {score: await score(page), state: await ferryState(page)};
    r.finalRejections = (await sceneInfo(page)).rejections; r.finalPageErrors = rec.pageErrors;
    r.trim = r.warnings.find(w => /trim/.test(w.text)) || null;
    out.push(r); console.log(when, 'trim:', !!r.trim, 'rej:', r.finalRejections.length, 'err:', r.finalPageErrors.length, 'card:', r.card?.score, r.card2?.score, 'act2:', JSON.stringify(r.act2));
    if (r.trim) console.log(r.trim.stack);
    await context.close();
  }
} finally { await browser.close(); await server.close(); }
writeJSON('webgl-warning.json', out);
assert.ok(out.every(r => !r.finalRejections.length && !r.finalPageErrors.length && r.card?.score === '1/10' && r.card2?.score === '1/10'));
console.log('WEBGL WARNING CASES PASS');
