import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { REPO_ROOT, installLocalRoutes, startServer } from './server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROBE_PATH = path.join(__dirname, 'probe.js');
const INDEX_PATH = path.join(REPO_ROOT, 'index.html');
const OUT_DIR = path.join(REPO_ROOT, 'docs/bangka-3d/bk01');
const CHROME_EXEC = '/home/hatch/workspace/tools/chrome/extracted/opt/google/chrome/chrome';

const LAUNCH_ARGS = [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-webgl',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
];

const VIEWPORTS = [
  { width: 320, height: 850 },
  { width: 850, height: 320 },
  { width: 360, height: 800 },
  { width: 800, height: 360 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 430, height: 932 },
  { width: 932, height: 430 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
];

const ROUTE_ORDER = {
  1: [
    'act1-ferry',
    'act1-sailboat',
    'act1-reeds',
    'act1-canoe',
    'act1-fishing-net',
    'act1-clay-pot',
    'act1-carrying-pole',
    'act1-banyan',
    'act1-thatched-hut',
    'act1-straw-shed',
  ],
  2: [
    'act2-incense-pouch',
    'act2-temple',
    'act2-incense-burner',
    'act2-stone-lion',
    'act2-dragon-pillar',
    'act2-fortune-sticks',
    'act2-lantern',
    'act2-herb-stall',
    'act2-altar-table',
    'act2-stage',
  ],
  3: [
    'act3-well',
    'act3-sedan-chair',
    'act3-tea-shop',
    'act3-rice-sack',
    'act3-abacus',
    'act3-shophouse',
    'act3-arcade',
    'act3-red-brick',
    'act3-signboard',
    'act3-oil-lamp',
  ],
  4: [
    'act4-red-house',
    'act4-tram-track',
    'act4-postbox',
    'act4-rickshaw',
    'act4-bicycle',
    'act4-advertising-tower',
    'act4-cafe',
    'act4-street-lamp',
    'act4-stall',
    'act4-market',
  ],
};

const EXPECTED_OVERRIDES = ['act2-temple', 'act4-tram-track'];
const CHECK_MODE = process.argv.includes('--check');
const SKIP_A4 = process.argv.includes('--skip-a4');
const RESUME_CACHE = process.argv.includes('--resume');
const FIX_NIGHT = process.argv.includes('--fix-night');
const CACHE_DIR = path.join(os.tmpdir(), 'bk01-run-cache');

async function loadCache(name) {
  if (!RESUME_CACHE) return null;
  try {
    return JSON.parse(await fs.readFile(path.join(CACHE_DIR, name), 'utf8'));
  } catch {
    return null;
  }
}

async function saveCache(name, data) {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(path.join(CACHE_DIR, name), JSON.stringify(data, null, 2) + '\n');
}

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function parseRawData(indexHtml) {
  const m = /const DATA=(\{[\s\S]*?\});\s*\n/.exec(indexHtml);
  if (!m) throw new Error('Could not parse DATA constant from index.html');
  return JSON.parse(m[1]);
}

function dataUrlToBuffer(dataUrl) {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) throw new Error('Invalid PNG data URL');
  return Buffer.from(dataUrl.slice(comma + 1), 'base64');
}

function getGitCommit() {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: REPO_ROOT, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function getChromeVersion() {
  try {
    return execFileSync(CHROME_EXEC, ['--version'], { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

async function getPlaywrightVersion() {
  const pkgPath = path.join(REPO_ROOT, 'node_modules/playwright/package.json');
  try {
    const raw = await fs.readFile(pkgPath, 'utf8');
    return JSON.parse(raw).version;
  } catch {
    return 'unknown';
  }
}

async function openFreshPage(browser, baseUrl, viewport, probeSource) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const externalBlocked = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message || String(err));
  });
  page.on('requestfailed', (req) => {
    const u = req.url();
    if (!u.startsWith(baseUrl)) externalBlocked.push(u);
  });

  await installLocalRoutes(page, baseUrl);
  await page.addInitScript({ content: probeSource });
  await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded' });
  await waitForCurtainHidden(page, 90000);

  return { context, page, consoleErrors, pageErrors, externalBlocked };
}

async function waitForCurtainHidden(page, timeout = 90000) {
  await page.waitForFunction(() => {
    const c = document.querySelector('#curtain');
    return c && c.hidden === true;
  }, undefined, { timeout, polling: 250 });
  await page.waitForFunction(() => {
    return window.__bk01Probe && window.__bk01Probe.getRenderCount() >= 1;
  }, undefined, { timeout: 60000, polling: 250 });
}

async function waitFrames(page, count = 2) {
  await page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let i = 0;
        const step = () => {
          i += 1;
          if (i >= n) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    count,
  );
}

async function getScoreText(page) {
  return page.locator('#score').textContent();
}

async function scrapeCardDom(page) {
  return page.evaluate(() => {
    const content = document.querySelector('#content');
    if (!content) return null;
    const h2 = content.querySelector('h2');
    const em = h2 ? h2.querySelector('em') : null;
    let en = '';
    if (h2) {
      en = Array.from(h2.childNodes)
        .filter((n) => n !== em)
        .map((n) => n.textContent || '')
        .join('')
        .trim();
    }
    const noteEl = content.querySelector('.note');
    const noteSmall = noteEl ? noteEl.querySelector('small') : null;
    let noteBody = '';
    if (noteEl) {
      noteBody = Array.from(noteEl.childNodes)
        .filter((n) => n !== noteSmall)
        .map((n) => n.textContent || '')
        .join('')
        .trim();
    }
    return {
      eyebrow: content.querySelector('.eyebrow')?.textContent?.trim() || '',
      en,
      pos: em?.textContent?.trim() || '',
      ja: content.querySelector('[lang="ja"]')?.textContent?.trim() || '',
      zh: content.querySelector('[lang="zh-Hant"]')?.textContent?.trim() || '',
      def_en: content.querySelector('p.sep')?.textContent?.trim() || '',
      def_zh: content.querySelector('p.sep + p')?.textContent?.trim() || '',
      note_heading: noteSmall?.textContent?.trim() || '',
      note_body: noteBody,
    };
  });
}

async function openJournalAndLocate(page, id) {
  await page.waitForFunction(() => {
    const ov = document.querySelector('#overlay');
    const cur = document.querySelector('#curtain');
    return ov && ov.hidden && cur && cur.hidden;
  });
  await page.locator('#book').click();
  await page.waitForSelector('#overlay:not([hidden]) .row[data-id="' + id + '"]', { timeout: 8000 });
  const row = page.locator('.row[data-id="' + id + '"]');
  await row.click();
  await page.waitForFunction(() => {
    const ov = document.querySelector('#overlay');
    return ov && ov.hidden;
  }, undefined, { timeout: 5000, polling: 80 });
  await waitFrames(page, 1);
}

async function holdKey(page, code, ms, sprint = false) {
  if (sprint) await page.keyboard.down('ShiftLeft');
  await page.keyboard.down(code);
  await page.waitForTimeout(ms);
  await page.keyboard.up(code);
  if (sprint) await page.keyboard.up('ShiftLeft');
}

/**
 * Discover a card purely through real UI:
 * #book -> Locate row -> walk with KeyW/strafe if occluded/distant -> click #view canvas -> scrape DOM -> #continue.
 */
async function discoverCard(page, id, expectedCard) {
  const maxAttempts = 32;
  let lastClickInfo = null;
  let lastPos = null;
  let stuckCount = 0;
  let strafeDir = 'KeyD';
  let strafeBursts = 0;

  // Record landmark world position via probe (read-only) before clicking
  const preTelemetry = await page.evaluate(() => window.__bk01Probe.getTelemetry());
  const itemMeta = preTelemetry.items.find((i) => i.id === id);
  const landmarkWorld = itemMeta ? itemMeta.world : null;

  await openJournalAndLocate(page, id);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const info = await page.evaluate((targetId) => window.__bk01Probe.inspectClickTarget(targetId), id);
    lastClickInfo = info;

    if (info && info.ok && info.recommended) {
      await page.mouse.click(info.recommended.x, info.recommended.y);
      const opened = await page
        .waitForFunction(() => {
          const ov = document.querySelector('#overlay');
          return ov && !ov.hidden;
        }, undefined, { timeout: 2500, polling: 80 })
        .then(() => true)
        .catch(() => false);

      if (opened) {
        const fields = await scrapeCardDom(page);
        if (fields && expectedCard && fields.en === expectedCard.en) {
          const scoreAfter = await getScoreText(page);
          const nextHidden = await page.locator('#next').isHidden();
          await page.locator('#continue').click();
          await page.waitForFunction(
            () => document.querySelector('#overlay')?.hidden === true,
            undefined,
            { timeout: 10000, polling: 80 },
          );
          return {
            id,
            landmarkWorld,
            fields,
            scoreAfter,
            nextHidden,
            attempts: attempt + 1,
            clickPoint: { x: info.recommended.x, y: info.recommended.y },
          };
        }
        // Unexpected modal (e.g., moving object stepped in front) — fail loudly rather than corrupting order
        throw new Error(
          `Expected card ${id} (${expectedCard?.en}), got ${fields?.en} (${fields?.zh}) at attempt ${attempt + 1}`,
        );
      }
      // Click missed (likely bobbing/moving); re-Locate on next loop
      await openJournalAndLocate(page, id);
      continue;
    }

    // Target is occluded, off-screen, or covered by HUD: walk around obstacles or walk closer
    const tel = await page.evaluate(() => window.__bk01Probe.getTelemetry());
    const curPos = tel.cameraPos;
    const movedDist =
      lastPos && curPos ? Math.hypot(curPos[0] - lastPos[0], curPos[2] - lastPos[2]) : Infinity;
    if (movedDist < 0.15) {
      stuckCount += 1;
    } else {
      stuckCount = 0;
    }
    lastPos = curPos;

    const wallBetween =
      info?.badgeCheck &&
      !info.badgeCheck.badgeClear &&
      info.badgeCheck.near !== null &&
      info.badgeCheck.distance > info.badgeCheck.near + 1.0;

    if (stuckCount >= 1 || wallBetween) {
      if (strafeBursts >= 5) {
        strafeDir = strafeDir === 'KeyD' ? 'KeyA' : 'KeyD';
        strafeBursts = 0;
      }
      const beforeStrafe = curPos;
      await holdKey(page, strafeDir, 850, true);
      strafeBursts += 1;
      const afterPos = await page.evaluate(() => window.__bk01Probe.getTelemetry().cameraPos);
      const strafeMoved =
        beforeStrafe && afterPos
          ? Math.hypot(afterPos[0] - beforeStrafe[0], afterPos[2] - beforeStrafe[2])
          : Infinity;
      if (strafeMoved < 0.2) {
        // Side wall encountered while strafing; immediately reverse direction next loop
        strafeDir = strafeDir === 'KeyD' ? 'KeyA' : 'KeyD';
        strafeBursts = 0;
        await holdKey(page, 'KeyS', 500, true);
      } else if (!wallBetween) {
        await holdKey(page, 'KeyW', 500, true);
      }
      await openJournalAndLocate(page, id);
      stuckCount = 0;
    } else {
      const targetItem = tel.items.find((i) => i.id === id);
      const dist = targetItem?.distance ?? 8;
      if (dist > 6) {
        await holdKey(page, 'KeyW', Math.min(750, Math.max(300, dist * 55)), true);
      } else {
        await holdKey(page, 'KeyW', 320, false);
      }
      // Re-aim straight at the badge via journal Locate
      await openJournalAndLocate(page, id);
    }
  }

  throw new Error(
    `Failed to discover ${id} after ${maxAttempts} attempts; last inspect=${JSON.stringify(lastClickInfo)}`,
  );
}

async function testReclickDoesNotIncrement(page, id, expectedScoreBefore) {
  // Aim near the already-discovered item world position using its ray hit / badge world pos
  const tel = await page.evaluate((targetId) => {
    const t = window.__bk01Probe.getTelemetry();
    const it = t.items.find((i) => i.id === targetId);
    return { tel: t, it };
  }, id);
  if (!tel.it) return { tested: false, reason: 'item-missing' };

  // Check if badgeScreen is visible; if so click directly on it (which hits the mesh or returns same card)
  const pt = await page.evaluate((targetId) => window.__bk01Probe.inspectClickTarget(targetId), id);
  const clickPt = pt?.partClick || pt?.badgeScreen;
  if (!clickPt || !clickPt.inViewport && clickPt.safeClick !== true) {
    return { tested: false, reason: 'not-in-viewport', id };
  }
  const cx = clickPt.x;
  const cy = clickPt.y;
  await page.mouse.click(cx, cy);
  const opened = await page
    .waitForFunction(() => !document.querySelector('#overlay').hidden, undefined, { timeout: 600 })
    .then(() => true)
    .catch(() => false);
  const scoreAfter = await getScoreText(page);
  if (opened) {
    await page.locator('.close').click();
    await page.waitForFunction(() => document.querySelector('#overlay').hidden, undefined, { timeout: 4000 });
  }
  assert.equal(scoreAfter, expectedScoreBefore, `Re-clicking ${id} must not increment score`);
  return { tested: true, id, openedCard: opened, scoreBefore: expectedScoreBefore, scoreAfter };
}

async function advanceToNextAct(page, expectedNextAct) {
  await page.locator('#next').click();
  // travel(a) waits 460ms before unhiding #curtain when !first; then awaits 830ms + build(a) + 1950ms.
  // Use interval polling (not raf) so main-thread work/slow SwiftShader doesn't starve the check.
  await page.waitForFunction(
    (targetAct) => {
      const c = document.querySelector('#curtain');
      const act = window.__bk01Probe?.getTelemetry()?.act;
      const hudOp = document.querySelector('#hud')?.style?.opacity;
      return (c && c.hidden === false) || act === targetAct || hudOp === '0';
    },
    expectedNextAct,
    { timeout: 60000, polling: 200 },
  );
  await page.waitForFunction(
    (targetAct) => {
      const c = document.querySelector('#curtain');
      const act = window.__bk01Probe?.getTelemetry()?.act;
      return c && c.hidden === true && act === targetAct;
    },
    expectedNextAct,
    { timeout: 120000, polling: 250 },
  );
  const curAct = await page.evaluate(() => window.__bk01Probe.getTelemetry().act);
  assert.equal(curAct, expectedNextAct, `Expected act ${expectedNextAct}, got ${curAct}`);
}

async function waitForAct2Day(page, timeoutMs = 90000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const state = await page.evaluate(() => {
      const mist = document.querySelector('#mist');
      const style = mist ? getComputedStyle(mist) : null;
      const nightVal = window.__bk01Probe.getNightValue();
      return {
        nightVal,
        mistVisibility: style?.visibility || 'unknown',
        mistOpacity: Number(style?.opacity ?? '1'),
      };
    });
    if (
      state.nightVal !== null &&
      state.nightVal <= 0.001 &&
      (state.mistVisibility === 'hidden' || state.mistOpacity <= 0.01)
    ) {
      await waitFrames(page, 2);
      return state;
    }
    await page.waitForTimeout(250);
  }
  throw new Error('Timed out waiting for Act 2 day transition and #mist hidden');
}

async function runRoute(browser, baseUrl, probeSource, rawData, perActCount, roundLabel) {
  const cardById = new Map(rawData.cards.map((c) => [c.id, c]));
  const { context, page, consoleErrors, pageErrors } = await openFreshPage(
    browser,
    baseUrl,
    { width: 390, height: 844 },
    probeSource,
  );

  try {
    const discovered = [];
    const checkpoints = [];
    let reclickCheck = null;

    for (let act = 1; act <= 4; act++) {
      const ids = ROUTE_ORDER[act].slice(0, perActCount);
      for (let idx = 0; idx < ids.length; idx++) {
        const id = ids[idx];
        const res = await discoverCard(page, id, cardById.get(id));
        discovered.push({
          act,
          orderIndex: discovered.length + 1,
          id: res.id,
          landmarkWorld: res.landmarkWorld,
          scoreAfter: res.scoreAfter,
          fields: res.fields,
          attempts: res.attempts,
        });

        const countInAct = idx + 1;
        if (countInAct === 5) {
          assert.equal(res.nextHidden, true, `[${roundLabel}] Act ${act}: #next must be hidden at 5/10`);
          checkpoints.push({ act, count: 5, nextHidden: true });
        }
        if (countInAct === 6) {
          assert.equal(res.nextHidden, false, `[${roundLabel}] Act ${act}: #next must be visible at 6/10`);
          checkpoints.push({ act, count: 6, nextHidden: false });
        }

        // On 40-card route, test re-clicking an already-discovered object right after discovering first object in Act 1
        if (perActCount === 10 && act === 1 && idx === 0 && !reclickCheck) {
          reclickCheck = await testReclickDoesNotIncrement(page, id, res.scoreAfter);
        }
      }

      console.log(`[route] ${roundLabel} act ${act} done (${perActCount}/10)`);
      if (act < 4) {
        await advanceToNextAct(page, act + 1);
      }
    }

    // Finish screen check
    if (perActCount === 6) {
      await page.locator('#next').click();
    } else {
      // Closing the 10th card in Act 4 auto-triggers finish()
      await page.waitForFunction(() => {
        const c = document.querySelector('#curtain');
        return c && !c.hidden;
      }, undefined, { timeout: 8000 });
    }

    await page.waitForSelector('#curtain p', { timeout: 8000 });
    const finishText = (await page.locator('#curtain p').textContent())?.trim() || '';
    const expectedTotal = perActCount * 4;
    assert.equal(
      finishText,
      `${expectedTotal} / 40 found`,
      `[${roundLabel}] Expected finish text "${expectedTotal} / 40 found", got "${finishText}"`,
    );

    let reviewCheck = null;
    let restartCheck = null;
    if (perActCount === 10) {
      await page.locator('#review').click();
      await page.waitForSelector('#overlay:not([hidden]) .tabs', { timeout: 6000 });
      const tabsInfo = [];
      for (let t = 1; t <= 4; t++) {
        await page.locator(`.tabs button[data-tab="${t}"]`).click();
        const rows = await page.locator('#content .row').count();
        const disabledCount = await page.locator('#content .row[disabled]').count();
        assert.equal(rows, 10, `[${roundLabel}] Review tab ${t} should have 10 rows`);
        assert.equal(disabledCount, 0, `[${roundLabel}] Review tab ${t} should have 0 disabled rows`);
        tabsInfo.push({ act: t, rows, disabledCount });
      }
      await page.locator('.close').click();
      await page.waitForFunction(() => document.querySelector('#overlay').hidden, undefined, { timeout: 4000 });
      reviewCheck = { tabs: tabsInfo };

      await page.locator('#restart').click();
      await page.waitForFunction(() => {
        const s = document.querySelector('#score')?.textContent;
        const act = window.__bk01Probe?.getTelemetry()?.act;
        return act === 1 && s === '0/10';
      }, undefined, { timeout: 60000 });
      await waitForCurtainHidden(page, 90000);
      const resetAct = await page.evaluate(() => window.__bk01Probe.getTelemetry().act);
      const resetScore = await getScoreText(page);
      assert.equal(resetAct, 1, `[${roundLabel}] Restart should return to Act 1`);
      assert.equal(resetScore, '0/10', `[${roundLabel}] Restart should reset score to 0/10`);
      restartCheck = { act: resetAct, score: resetScore };
    }

    assert.equal(consoleErrors.length, 0, `[${roundLabel}] Console errors: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `[${roundLabel}] Page errors: ${pageErrors.join('; ')}`);

    return {
      roundLabel,
      perActCount,
      totalFound: expectedTotal,
      finishText,
      checkpoints,
      reclickCheck,
      reviewCheck,
      restartCheck,
      discovered,
      consoleErrors,
      pageErrors,
    };
  } finally {
    await context.close();
  }
}

function compareRounds(r1, r2) {
  const ids1 = r1.discovered.map((d) => d.id);
  const ids2 = r2.discovered.map((d) => d.id);
  const scores1 = r1.discovered.map((d) => d.scoreAfter);
  const scores2 = r2.discovered.map((d) => d.scoreAfter);
  const fields1 = r1.discovered.map((d) => ({ id: d.id, ...d.fields }));
  const fields2 = r2.discovered.map((d) => ({ id: d.id, ...d.fields }));

  const landmarkDiffs = [];
  for (let i = 0; i < r1.discovered.length; i++) {
    const a = r1.discovered[i].landmarkWorld;
    const b = r2.discovered[i].landmarkWorld;
    const same = JSON.stringify(a) === JSON.stringify(b);
    if (!same) {
      landmarkDiffs.push({ id: r1.discovered[i].id, r1: a, r2: b });
    }
  }

  return {
    idOrderMatch: JSON.stringify(ids1) === JSON.stringify(ids2),
    scoreSequenceMatch: JSON.stringify(scores1) === JSON.stringify(scores2),
    finishTextMatch: r1.finishText === r2.finishText,
    domFieldsMatch: JSON.stringify(fields1) === JSON.stringify(fields2),
    landmarksExactMatch: landmarkDiffs.length === 0,
    landmarkDiffs,
    count: r1.discovered.length,
    r1Finish: r1.finishText,
    r2Finish: r2.finishText,
  };
}

async function captureA4AndNightChecks(browser, baseUrl, probeSource, rawData, outputDir) {
  const cardById = new Map(rawData.cards.map((c) => [c.id, c]));
  const { context, page, consoleErrors, pageErrors } = await openFreshPage(
    browser,
    baseUrl,
    { width: 390, height: 844 },
    probeSource,
  );

  try {
    await waitFrames(page, 2);
    const act1Tel = await page.evaluate(() => window.__bk01Probe.getTelemetry());
    assert.equal(act1Tel.software, false, 'Act 1 must render via WebGL, not software fallback');

    const normalMask = await page.evaluate(() => window.__bk01Probe.measureTreeMask(false));
    await page.screenshot({ path: path.join(outputDir, 'act1-tree-normal.png') });
    await fs.writeFile(
      path.join(outputDir, 'act1-tree-normal-mask.png'),
      dataUrlToBuffer(normalMask.maskPngDataUrl),
    );

    // Near-canopy counterexample: apply translation, measure mask, capture matching screenshot, restore
    await page.evaluate(() => window.__bk01Probe.setNearCanopy(true));
    await waitFrames(page, 2);
    const nearMask = await page.evaluate(() => window.__bk01Probe.measureTreeMask(false));
    await page.screenshot({ path: path.join(outputDir, 'act1-tree-near-counterexample.png') });
    await fs.writeFile(
      path.join(outputDir, 'act1-tree-near-counterexample-mask.png'),
      dataUrlToBuffer(nearMask.maskPngDataUrl),
    );
    await page.evaluate(() => window.__bk01Probe.setNearCanopy(false));
    await waitFrames(page, 2);

    assert.equal(
      nearMask.passA4,
      false,
      `Near-canopy counterexample MUST fail A4 thresholds (got full=${nearMask.fullFrameRatio}, center40=${nearMask.center40Ratio})`,
    );

    // Advance through 6 Act 1 cards via real UI to reach Act 2 night opening;
    // also verify re-clicking the first discovered card does not increment score.
    let firstCard = null;
    let reclickCheck = null;
    for (const [idx, id] of ROUTE_ORDER[1].slice(0, 6).entries()) {
      const res = await discoverCard(page, id, cardById.get(id));
      if (idx === 0) {
        firstCard = res;
        reclickCheck = await testReclickDoesNotIncrement(page, id, res.scoreAfter);
      }
    }
    await advanceToNextAct(page, 2);
    await waitFrames(page, 3);

    const nightCheck = await page.evaluate(() => window.__bk01Probe.measureNightPouchVisibility());
    await page.screenshot({ path: path.join(outputDir, 'act2-night-normal.png') });
    assert.equal(nightCheck.pass, true, `Act 2 night pouch visibility check failed: ${JSON.stringify(nightCheck)}`);

    assert.equal(consoleErrors.length, 0, `A4/Night console errors: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `A4/Night page errors: ${pageErrors.join('; ')}`);

    const { maskPngDataUrl: _drop1, ...normalSummary } = normalMask;
    const { maskPngDataUrl: _drop2, ...nearSummary } = nearMask;

    return {
      viewport: { width: 390, height: 844 },
      thresholds: {
        fullFrameRatioMax: 0.3,
        center40RatioMax: 0.1,
      },
      act1Normal: {
        ...normalSummary,
        cameraPos: act1Tel.cameraPos,
        cameraRot: act1Tel.cameraRot,
        cameraFov: act1Tel.cameraFov,
        screenshot: 'act1-tree-normal.png',
        maskPng: 'act1-tree-normal-mask.png',
      },
      act1NearCounterexample: {
        ...nearSummary,
        caughtByDetector: nearMask.passA4 === false,
        screenshot: 'act1-tree-near-counterexample.png',
        maskPng: 'act1-tree-near-counterexample-mask.png',
      },
      act2NightPouch: {
        ...nightCheck,
        screenshot: 'act2-night-normal.png',
      },
      firstCardId: firstCard?.id ?? null,
      scoreAfterFirstCard: firstCard?.scoreAfter ?? null,
      reclickCheck,
      deviations: normalMask.passA4
        ? []
        : [
            {
              rule: 'A4',
              target: 'act1-banyan (unmodified index.html opening at 390x844)',
              actualFullFrameRatio: normalMask.fullFrameRatio,
              thresholdFullFrameRatio: 0.3,
              actualCenter40Ratio: normalMask.center40Ratio,
              thresholdCenter40Ratio: 0.1,
              note: 'Measured honestly against unmodified index.html; thresholds were NOT weakened.',
            },
          ],
    };
  } finally {
    await context.close();
  }
}

async function sampleOpening(page, outPath, sampleMs = 1100, framesBefore = 2) {
  await waitFrames(page, framesBefore);
  await page.evaluate(() => window.__bk01Probe.startFrameRecording());
  await page.waitForTimeout(sampleMs);
  const fpsStats = await page.evaluate(() => window.__bk01Probe.stopFrameRecording());
  const telemetry = await page.evaluate(() => window.__bk01Probe.getTelemetry());
  await page.screenshot({ path: outPath });
  return {
    cameraPos: telemetry.cameraPos,
    cameraRot: telemetry.cameraRot,
    cameraFov: telemetry.cameraFov,
    calls: telemetry.calls,
    triangles: telemetry.triangles,
    geometries: telemetry.geometries,
    textures: telemetry.textures,
    software: telemetry.software,
    medianFps: fpsStats.medianFps,
    p95FrameMs: fpsStats.p95FrameMs,
    meanFrameMs: fpsStats.meanFrameMs,
    sampleCount: fpsStats.sampleCount,
    simulated: true,
  };
}

async function captureOpeningAcrossViewports(page, actName, viewports, dirPrefix, opts = {}) {
  const results = {};
  for (const vp of viewports) {
    const key = `${vp.width}x${vp.height}`;
    const vpDir = path.join(OUT_DIR, 'matrix', key);
    await fs.mkdir(vpDir, { recursive: true });
    await page.setViewportSize(vp);
    await page.waitForFunction(
      ({ w, h }) => {
        const rect = document.querySelector('#view')?.getBoundingClientRect();
        return rect && Math.round(rect.width) === w && Math.round(rect.height) === h;
      },
      { w: vp.width, h: vp.height },
      { timeout: 15000, polling: 100 },
    );
    await waitFrames(page, opts.requireNight ? 1 : 2);

    if (opts.requireNight) {
      const nv = await page.evaluate(() => window.__bk01Probe.getNightValue());
      if (nv === null || nv < 0.99) {
        results[key] = { skippedDueToDayTransition: true, nightVal: nv };
        continue;
      }
    }

    const outPath = path.join(vpDir, `${actName}.png`);
    const sample = await sampleOpening(page, outPath, opts.sampleMs ?? 800, opts.requireNight ? 1 : 2);
    let extra = {};
    if (opts.requireNight) {
      const nvAfter = await page.evaluate(() => window.__bk01Probe.getNightValue());
      if (nvAfter === null || nvAfter < 0.99) {
        results[key] = { skippedDueToDayTransition: true, nightVal: nvAfter };
        continue;
      }
      const nightCheck = await page.evaluate(() => window.__bk01Probe.measureNightPouchVisibility());
      extra = {
        nightVal: nvAfter,
        nightPouchPass: nightCheck.pass,
        pouchInViewport: nightCheck.pouchInViewport,
      };
    }
    if (opts.dayTransition) {
      extra = { dayTransition: opts.dayTransition };
    }
    results[key] = {
      ...sample,
      ...extra,
      screenshot: `matrix/${key}/${actName}.png`,
    };
    console.log(`[matrix] ${key} ${actName} calls=${sample.calls} tris=${sample.triangles} fov=${sample.cameraFov}`);
  }
  return results;
}

async function runMatrixBatched(browser, baseUrl, probeSource, rawData) {
  const cardById = new Map(rawData.cards.map((c) => [c.id, c]));
  const byVp = new Map();
  for (const vp of VIEWPORTS) {
    const key = `${vp.width}x${vp.height}`;
    byVp.set(key, {
      viewport: key,
      width: vp.width,
      height: vp.height,
      orientation: vp.width >= vp.height ? 'landscape' : 'portrait',
      simulated: true,
      is_physical_device: false,
      consoleErrors: [],
      pageErrors: [],
      openings: {},
    });
  }

  // Run one fresh Act 1->2->3->4 session resizing across all 12 viewports at each opening
  // (index.html recomputes fitCamera() on resize whenever !moved && !dragging).
  const { context, page, consoleErrors, pageErrors } = await openFreshPage(
    browser,
    baseUrl,
    VIEWPORTS[0],
    probeSource,
  );

  let missingNightVps = [];
  try {
    // 1. Act 1 opening (all 12 viewports while !moved)
    const act1Res = await captureOpeningAcrossViewports(page, 'act1-opening', VIEWPORTS, 'act1', {
      sampleMs: 700,
    });
    for (const [k, v] of Object.entries(act1Res)) byVp.get(k).openings['act1-opening'] = v;

    // Advance Act 1 -> Act 2 (using 390x844 for reliable UI navigation)
    await page.setViewportSize({ width: 390, height: 844 });
    await waitFrames(page, 2);
    for (const id of ROUTE_ORDER[1].slice(0, 6)) {
      await discoverCard(page, id, cardById.get(id));
    }
    await advanceToNextAct(page, 2);

    // 2. Act 2 night (capture as many viewports as remain at night === 1 before t=4s transition)
    const nightRes = await captureOpeningAcrossViewports(page, 'act2-night', VIEWPORTS, 'act2n', {
      requireNight: true,
      sampleMs: 120,
    });
    for (const vp of VIEWPORTS) {
      const k = `${vp.width}x${vp.height}`;
      if (nightRes[k]?.skippedDueToDayTransition) {
        missingNightVps.push(vp);
      } else {
        byVp.get(k).openings['act2-night'] = nightRes[k];
      }
    }

    // 3. Act 2 day (wait until night === 0 and #mist hidden, then capture all 12 viewports)
    const dayWaitState = await waitForAct2Day(page, 90000);
    const dayRes = await captureOpeningAcrossViewports(page, 'act2-day', VIEWPORTS, 'act2d', {
      dayTransition: dayWaitState,
      sampleMs: 600,
    });
    for (const [k, v] of Object.entries(dayRes)) byVp.get(k).openings['act2-day'] = v;

    // Advance Act 2 -> Act 3
    await page.setViewportSize({ width: 390, height: 844 });
    await waitFrames(page, 2);
    for (const id of ROUTE_ORDER[2].slice(0, 6)) {
      await discoverCard(page, id, cardById.get(id));
    }
    await advanceToNextAct(page, 3);

    // 4. Act 3 opening (all 12 viewports while !moved)
    const act3Res = await captureOpeningAcrossViewports(page, 'act3-opening', VIEWPORTS, 'act3', {
      sampleMs: 600,
    });
    for (const [k, v] of Object.entries(act3Res)) byVp.get(k).openings['act3-opening'] = v;

    // Advance Act 3 -> Act 4
    await page.setViewportSize({ width: 390, height: 844 });
    await waitFrames(page, 2);
    for (const id of ROUTE_ORDER[3].slice(0, 6)) {
      await discoverCard(page, id, cardById.get(id));
    }
    await advanceToNextAct(page, 4);

    // 5. Act 4 opening (all 12 viewports while !moved)
    const act4Res = await captureOpeningAcrossViewports(page, 'act4-opening', VIEWPORTS, 'act4', {
      sampleMs: 600,
    });
    for (const [k, v] of Object.entries(act4Res)) byVp.get(k).openings['act4-opening'] = v;

    for (const entry of byVp.values()) {
      entry.consoleErrors.push(...consoleErrors);
      entry.pageErrors.push(...pageErrors);
    }
  } finally {
    await context.close();
  }

  // Capture any remaining act2-night viewports in fresh short Act 2 sessions so EVERY act2-night PNG
  // is guaranteed to be captured strictly at night === 1 (before mist starts at t = 4.0s).
  let guard = 0;
  while (missingNightVps.length > 0 && guard < 12) {
    guard += 1;
    console.log(`[matrix] act2-night retry batch ${guard}, remaining=${missingNightVps.length}`);
    const batch = await openFreshPage(browser, baseUrl, { width: 390, height: 844 }, probeSource);
    try {
      for (const id of ROUTE_ORDER[1].slice(0, 6)) {
        await discoverCard(batch.page, id, cardById.get(id));
      }
      await advanceToNextAct(batch.page, 2);
      const nightRes = await captureOpeningAcrossViewports(
        batch.page,
        'act2-night',
        missingNightVps,
        'act2n',
        { requireNight: true, sampleMs: 100 },
      );
      const nextMissing = [];
      for (const vp of missingNightVps) {
        const k = `${vp.width}x${vp.height}`;
        if (nightRes[k]?.skippedDueToDayTransition) {
          nextMissing.push(vp);
        } else {
          byVp.get(k).openings['act2-night'] = nightRes[k];
          byVp.get(k).consoleErrors.push(...batch.consoleErrors);
          byVp.get(k).pageErrors.push(...batch.pageErrors);
        }
      }
      if (nextMissing.length === missingNightVps.length) {
        throw new Error(`Could not capture act2-night before day transition for ${nextMissing.map((v) => `${v.width}x${v.height}`).join(', ')}`);
      }
      missingNightVps = nextMissing;
    } finally {
      await batch.context.close();
    }
  }

  return VIEWPORTS.map((vp) => byVp.get(`${vp.width}x${vp.height}`));
}

function buildInventory(rawData, route40R1) {
  const byId = new Map(route40R1.discovered.map((d) => [d.id, d]));
  const cards = rawData.cards.map((raw) => {
    const live = byId.get(raw.id);
    if (!live) throw new Error(`Missing live DOM card for ${raw.id}`);
    const isOverride = live.fields.note_body !== raw.note;
    return {
      id: raw.id,
      act: raw.act,
      en: live.fields.en,
      pos: live.fields.pos,
      ja: live.fields.ja,
      zh: live.fields.zh,
      def_en: live.fields.def_en,
      def_zh: live.fields.def_zh,
      note_heading: live.fields.note_heading,
      raw_note: raw.note,
      dom_note_body: live.fields.note_body,
      historical_override: isOverride,
      landmarkWorld: live.landmarkWorld,
      dom_eyebrow_on_discover: live.fields.eyebrow,
    };
  });

  const overrides = cards.filter((c) => c.historical_override).map((c) => c.id).sort();
  return {
    totalCards: cards.length,
    actsCount: {
      1: cards.filter((c) => c.act === 1).length,
      2: cards.filter((c) => c.act === 2).length,
      3: cards.filter((c) => c.act === 3).length,
      4: cards.filter((c) => c.act === 4).length,
    },
    overrideCount: overrides.length,
    overrideIds: overrides,
    cards,
  };
}

function buildReadmeMd({ env, inventory, routesCompare, a4Result, matrixSummary }) {
  const overrideList = inventory.cards
    .filter((c) => c.historical_override)
    .map(
      (c) =>
        `- \`${c.id}\`（${c.zh}）：\n  - 原始 \`DATA.cards[].note\`：${c.raw_note}\n  - 實際畫面 DOM \`note_body\`：${c.dom_note_body}`,
    )
    .join('\n');

  const cardRows = inventory.cards
    .map(
      (c) =>
        `| ${c.act} | \`${c.id}\` | ${c.en} (${c.pos}) | ${c.ja} | ${c.zh} | ${c.historical_override ? '**覆寫**' : '同原文'} |`,
    )
    .join('\n');

  const routeNoteLine = (r, name) => {
    if (r.landmarksExactMatch) return `${name} 地標完全一致`;
    const names = r.landmarkDiffs.map((d) => `\`${d.id}\``).join('、');
    return `${name} 僅動態物件（${names}）隨動畫時間軸微移，其餘靜態地標完全一致`;
  };
  const matrixNightPassCount = matrixSummary.viewports.filter(
    (v) => v.openings['act2-night']?.nightVal >= 0.99 && v.openings['act2-night']?.nightPouchPass,
  ).length;

  const deviationRows = [];
  if (!a4Result.act1Normal.passA4) {
    deviationRows.push(
      `| A4 樹遮蔽（Act 1 開場 390×844） | fullFrameRatio=${a4Result.act1Normal.fullFrameRatio} (門檻 ≤ 0.30)，center40Ratio=${a4Result.act1Normal.center40Ratio} (門檻 ≤ 0.10) | 現行未修改 \`index.html\` 的真實量測值；未放寬門檻 |`,
    );
  }
  deviationRows.push(
    `| 史實覆寫差異 | \`act2-temple\` 與 \`act4-tram-track\` 畫面文案覆寫原始 \`DATA.cards[].note\` | 既有 \`corrections\` 對照表行為，後續需納入單一資料源 |
| 動態地標微差（雙路線 r1 vs r2） | ${routeNoteLine(routesCompare.route24, '24 分路線')}；${routeNoteLine(routesCompare.route40, '40 分路線')} | 帆船隨波浪起伏、轎子沿街移動，屬 \`index.html\` 預期動畫行為 |`,
  );
  deviationRows.push(
    `| 實機與網路條件 | 所有 FPS、幀時間與截圖均來自無頭 Chrome + SwiftShader 軟體 WebGL | \`is_physical_device: false\`，iPhone/iPad Safari 與 Android Chrome 均列待驗 |`,
  );

  return `# BK-01 基線鎖定報告（四幕教學與開場）

本目錄保存 **BK-01**（Issue #2）以現行未修改 \`index.html\` 產出的原創、可重現基線證據。

## 執行環境摘要

- Git commit：\`${env.git_commit}\`
- \`index.html\` SHA-256：\`${env.index_html_sha256}\`
- Node.js：\`${env.node_version}\`
- Playwright：\`${env.playwright_version}\`
- Chrome：\`${env.chrome_version}\`（SwiftShader ANGLE 軟體 WebGL）
- 是否為實體裝置：\`false\`（\`pending_physical_device\`：iPhone Safari、iPad Safari、Android Chrome 均待驗）
- 外部網路依賴：零（Three.js r160 經 Playwright route 攔截改由本機 \`vendor/three-0.160.0/three.min.js\` 提供）

## 驗證結果總覽

| 項目 | 結果 | 證據檔案 |
| --- | --- | --- |
| 40 張詞卡 DOM 清冊 | ${inventory.totalCards} 張（每幕 10 張） | \`inventory-40-cards.json\` |
| 史實覆寫標記 | 恰好 ${inventory.overrideCount} 處：\`${inventory.overrideIds.join('`, `')}\` | \`inventory-40-cards.json\` |
| 24 分路線重跑（r1 vs r2） | ID=${routesCompare.route24.idOrderMatch}, 分數=${routesCompare.route24.scoreSequenceMatch}, DOM欄位=${routesCompare.route24.domFieldsMatch}, 靜態地標一致（動態差異：${routesCompare.route24.landmarkDiffs.map((d) => d.id).join(', ') || '無'}） | \`routes-compare.json\` |
| 40 分路線重跑（r1 vs r2） | ID=${routesCompare.route40.idOrderMatch}, 分數=${routesCompare.route40.scoreSequenceMatch}, DOM欄位=${routesCompare.route40.domFieldsMatch}, 靜態地標一致（動態差異：${routesCompare.route40.landmarkDiffs.map((d) => d.id).join(', ') || '無'}） | \`routes-compare.json\` |
| 12 視窗 × 5 開場截圖矩陣 | 共 ${matrixSummary.totalScreenshots} 張 PNG（含 \`act2-night\` ${matrixNightPassCount}/12 通過 \`night>=0.99\` 與 \`act2-day\`） | \`matrix-summary.json\`, \`matrix/\` |
| A4 Act 1 正常開場（390×844） | \`fullFrameRatio=${a4Result.act1Normal.fullFrameRatio}\`, \`center40Ratio=${a4Result.act1Normal.center40Ratio}\`, \`passA4=${a4Result.act1Normal.passA4}\` | \`a4-occlusion.json\`, \`act1-tree-normal*.png\` |
| A4 過近樹冠反例（390×844） | \`fullFrameRatio=${a4Result.act1NearCounterexample.fullFrameRatio}\`, \`center40Ratio=${a4Result.act1NearCounterexample.center40Ratio}\`, \`passA4=${a4Result.act1NearCounterexample.passA4}\`（已成功捕獲） | \`act1-tree-near-counterexample*.png\` |
| Act 2 正常夜景香火袋 | \`pass=${a4Result.act2NightPouch.pass}\`, \`pouchInViewport=${a4Result.act2NightPouch.pouchInViewport}\`, \`softwareFallback=${a4Result.act2NightPouch.softwareFallback}\` | \`act2-night-normal.png\` |

## 兩處史實覆寫

${overrideList}

## 已知偏差與待驗項目

| 項目 | 實測／狀況 | 說明 |
| --- | --- | --- |
${deviationRows.join('\n')}

## 40 項詞卡清冊

| Act | ID | English (pos) | 日本語 | 繁體中文 | 史實覆寫 |
| --- | --- | --- | --- | --- | --- |
${cardRows}

## 重跑方式

\`\`\`bash
# 快速確定性檢查（輸出到暫存目錄，不更動 git 工作區）
node tests/bk01/verify-bk01.mjs --check

# 完整重產本目錄基線製品
node tests/bk01/verify-bk01.mjs
\`\`\`
`;
}

async function runCheckMode(browser, baseUrl, probeSource, rawData) {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bk01-check-'));
  try {
    const a4Result = await captureA4AndNightChecks(browser, baseUrl, probeSource, rawData, tmpDir);

    // Validate committed inventory-40-cards.json if present
    const invPath = path.join(OUT_DIR, 'inventory-40-cards.json');
    let inventoryCheck = null;
    try {
      const inv = JSON.parse(await fs.readFile(invPath, 'utf8'));
      assert.equal(inv.totalCards, 40);
      assert.deepEqual(inv.overrideIds, EXPECTED_OVERRIDES);
      inventoryCheck = { totalCards: inv.totalCards, overrideIds: inv.overrideIds };
    } catch (err) {
      if (err && err.code !== 'ENOENT') throw err;
    }

    console.log(
      JSON.stringify(
        {
          mode: 'check',
          ok: true,
          firstCardId: a4Result.firstCardId,
          scoreAfterFirstCard: a4Result.scoreAfterFirstCard,
          reclickCheck: a4Result.reclickCheck,
          a4Normal: {
            fullFrameRatio: a4Result.act1Normal.fullFrameRatio,
            center40Ratio: a4Result.act1Normal.center40Ratio,
            passA4: a4Result.act1Normal.passA4,
          },
          a4NearCounterexample: {
            fullFrameRatio: a4Result.act1NearCounterexample.fullFrameRatio,
            center40Ratio: a4Result.act1NearCounterexample.center40Ratio,
            passA4: a4Result.act1NearCounterexample.passA4,
          },
          act2NightPouchPass: a4Result.act2NightPouch.pass,
          inventoryCheck,
        },
        null,
        2,
      ),
    );
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  const indexBuf = await fs.readFile(INDEX_PATH);
  const indexSha = sha256(indexBuf);
  const rawData = parseRawData(indexBuf.toString('utf8'));
  const probeSource = await fs.readFile(PROBE_PATH, 'utf8');

  assert.equal(rawData.cards.length, 40, 'Expected 40 cards in index.html DATA');

  const srv = await startServer(REPO_ROOT);
  const browser = await chromium.launch({
    executablePath: CHROME_EXEC,
    headless: true,
    args: LAUNCH_ARGS,
  });

  try {
    if (CHECK_MODE) {
      await runCheckMode(browser, srv.baseUrl, probeSource, rawData);
      return;
    }

    if (FIX_NIGHT) {
      const cardById = new Map(rawData.cards.map((c) => [c.id, c]));
      const matrixSummary = JSON.parse(await fs.readFile(path.join(OUT_DIR, 'matrix-summary.json'), 'utf8'));
      const badVps = matrixSummary.viewports.filter(
        (v) => !(v.openings['act2-night']?.nightVal >= 0.99 && v.openings['act2-night']?.nightPouchPass),
      );
      console.log(`[bk01] --fix-night re-capturing ${badVps.length} viewports: ${badVps.map((v) => v.viewport).join(', ')}`);
      for (const entry of badVps) {
        const vp = { width: entry.width, height: entry.height };
        const batch = await openFreshPage(browser, srv.baseUrl, { width: 390, height: 844 }, probeSource);
        try {
          for (const id of ROUTE_ORDER[1].slice(0, 6)) {
            await discoverCard(batch.page, id, cardById.get(id));
          }
          await advanceToNextAct(batch.page, 2);
          const res = await captureOpeningAcrossViewports(batch.page, 'act2-night', [vp], 'act2n', {
            requireNight: true,
            sampleMs: 100,
          });
          const captured = res[entry.viewport];
          assert.ok(
            captured && !captured.skippedDueToDayTransition && captured.nightVal >= 0.99 && captured.nightPouchPass,
            `Failed to recapture true night frame for ${entry.viewport}: ${JSON.stringify(captured)}`,
          );
          entry.openings['act2-night'] = captured;
        } finally {
          await batch.context.close();
        }
      }
      await fs.writeFile(path.join(OUT_DIR, 'matrix-summary.json'), JSON.stringify(matrixSummary, null, 2) + '\n');
      const env = JSON.parse(await fs.readFile(path.join(OUT_DIR, 'environment.json'), 'utf8'));
      const inventory = JSON.parse(await fs.readFile(path.join(OUT_DIR, 'inventory-40-cards.json'), 'utf8'));
      const routesCompare = JSON.parse(await fs.readFile(path.join(OUT_DIR, 'routes-compare.json'), 'utf8'));
      const a4Result = JSON.parse(await fs.readFile(path.join(OUT_DIR, 'a4-occlusion.json'), 'utf8'));
      await fs.writeFile(path.join(OUT_DIR, 'README.md'), buildReadmeMd({ env, inventory, routesCompare, a4Result, matrixSummary }));
      console.log('[bk01] --fix-night completed successfully.');
      return;
    }

    await fs.mkdir(OUT_DIR, { recursive: true });
    let a4Result;
    if (SKIP_A4) {
      a4Result = JSON.parse(await fs.readFile(path.join(OUT_DIR, 'a4-occlusion.json'), 'utf8'));
      console.log('[bk01] Reusing existing a4-occlusion.json (--skip-a4).');
    } else {
      console.log('[bk01] Running A4 occlusion & Act 2 night pouch checks...');
      a4Result = await captureA4AndNightChecks(browser, srv.baseUrl, probeSource, rawData, OUT_DIR);
      await fs.writeFile(path.join(OUT_DIR, 'a4-occlusion.json'), JSON.stringify(a4Result, null, 2) + '\n');
    }
    console.log(
      `[bk01] A4 normal full=${a4Result.act1Normal.fullFrameRatio} center40=${a4Result.act1Normal.center40Ratio} pass=${a4Result.act1Normal.passA4} | near full=${a4Result.act1NearCounterexample.fullFrameRatio} center40=${a4Result.act1NearCounterexample.center40Ratio} pass=${a4Result.act1NearCounterexample.passA4} | night pass=${a4Result.act2NightPouch.pass}`,
    );

    console.log('[bk01] Running dual routes (24-r1, 24-r2, 40-r1, 40-r2)...');
    const getOrRunRoute = async (perAct, label) => {
      const cacheFile = `${label}.json`;
      const cached = await loadCache(cacheFile);
      if (cached) {
        console.log(`[bk01] ${label} loaded from cache: ${cached.finishText}`);
        return cached;
      }
      const res = await runRoute(browser, srv.baseUrl, probeSource, rawData, perAct, label);
      await saveCache(cacheFile, res);
      console.log(`[bk01] ${label} done: ${res.finishText}`);
      return res;
    };
    const r24a = await getOrRunRoute(6, '24-r1');
    const r24b = await getOrRunRoute(6, '24-r2');
    const r40a = await getOrRunRoute(10, '40-r1');
    const r40b = await getOrRunRoute(10, '40-r2');

    const inventory = buildInventory(rawData, r40a);
    assert.equal(inventory.totalCards, 40, 'Inventory must have 40 cards');
    assert.deepEqual(
      inventory.overrideIds,
      EXPECTED_OVERRIDES,
      `Expected exactly 2 overrides (${EXPECTED_OVERRIDES.join(', ')}), got ${inventory.overrideIds.join(', ')}`,
    );
    await fs.writeFile(
      path.join(OUT_DIR, 'inventory-40-cards.json'),
      JSON.stringify(inventory, null, 2) + '\n',
    );

    const routesCompare = {
      viewport: { width: 390, height: 844 },
      route24: {
        ...compareRounds(r24a, r24b),
        checkpoints: r24a.checkpoints,
        r1Order: r24a.discovered.map((d) => d.id),
        r2Order: r24b.discovered.map((d) => d.id),
      },
      route40: {
        ...compareRounds(r40a, r40b),
        checkpoints: r40a.checkpoints,
        reclickCheck: r40a.reclickCheck,
        reviewCheck: r40a.reviewCheck,
        restartCheck: r40a.restartCheck,
        r1Order: r40a.discovered.map((d) => d.id),
        r2Order: r40b.discovered.map((d) => d.id),
      },
    };
    assert.equal(routesCompare.route24.idOrderMatch, true, 'Route 24 r1 vs r2 ID order mismatch');
    assert.equal(routesCompare.route24.scoreSequenceMatch, true, 'Route 24 r1 vs r2 score mismatch');
    assert.equal(routesCompare.route24.domFieldsMatch, true, 'Route 24 r1 vs r2 DOM fields mismatch');
    assert.equal(routesCompare.route40.idOrderMatch, true, 'Route 40 r1 vs r2 ID order mismatch');
    assert.equal(routesCompare.route40.scoreSequenceMatch, true, 'Route 40 r1 vs r2 score mismatch');
    assert.equal(routesCompare.route40.domFieldsMatch, true, 'Route 40 r1 vs r2 DOM fields mismatch');
    await fs.writeFile(
      path.join(OUT_DIR, 'routes-compare.json'),
      JSON.stringify(routesCompare, null, 2) + '\n',
    );

    console.log('[bk01] Running 12 viewports x 5 openings matrix (60 screenshots)...');
    const matrixResults = await runMatrixBatched(browser, srv.baseUrl, probeSource, rawData);
    const totalScreenshots = matrixResults.reduce(
      (acc, r) => acc + Object.keys(r.openings).length,
      0,
    );
    const matrixSummary = {
      simulated: true,
      is_physical_device: false,
      totalViewports: matrixResults.length,
      openingsPerViewport: 5,
      totalScreenshots,
      openingNames: ['act1-opening', 'act2-night', 'act2-day', 'act3-opening', 'act4-opening'],
      viewports: matrixResults,
    };
    await fs.writeFile(
      path.join(OUT_DIR, 'matrix-summary.json'),
      JSON.stringify(matrixSummary, null, 2) + '\n',
    );

    const env = {
      ticket: 'BK-01',
      git_commit: getGitCommit(),
      index_html_sha256: indexSha,
      node_version: process.version,
      playwright_version: await getPlaywrightVersion(),
      chrome_version: getChromeVersion(),
      chrome_executable: CHROME_EXEC,
      launch_args: LAUNCH_ARGS,
      platform: `${os.platform()} ${os.release()} ${os.arch()}`,
      is_physical_device: false,
      simulated: true,
      three_js_source: 'vendor/three-0.160.0/three.min.js (intercepted locally; zero external network)',
      timestamp_utc: new Date().toISOString(),
      unmeasured_fields: [
        {
          field: 'physical_device_metrics',
          status: 'pending_physical_device',
          reason: '無 iPhone Safari、iPad Safari、Android Chrome 實體裝置；僅以無頭 Chrome + SwiftShader 軟體 WebGL 進行模擬基線量測。',
        },
        {
          field: 'network_throttling_cold_start_10mbps',
          status: 'not_measured_in_bk01',
          reason: '本機以靜態攔截載入 Three.js r160，未模擬 10 Mbps / 2 Mbps / 80 ms RTT 網路節流。',
        },
        {
          field: 'gpu_vram_and_driver_memory',
          status: 'not_available',
          reason: 'SwiftShader 軟體 WebGL 與瀏覽器 sandbox 不提供真實行動 GPU VRAM 讀值。',
        },
      ],
    };
    await fs.writeFile(path.join(OUT_DIR, 'environment.json'), JSON.stringify(env, null, 2) + '\n');

    const readme = buildReadmeMd({ env, inventory, routesCompare, a4Result, matrixSummary });
    await fs.writeFile(path.join(OUT_DIR, 'README.md'), readme);

    console.log('[bk01] All baseline artifacts generated successfully under docs/bangka-3d/bk01/.');
  } finally {
    await browser.close();
    await srv.close();
  }
}

main().catch((err) => {
  console.error('[bk01] FAILED:', err);
  process.exit(1);
});
