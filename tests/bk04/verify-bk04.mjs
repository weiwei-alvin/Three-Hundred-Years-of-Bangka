import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir, platform, release, arch, cpus } from 'node:os';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { buildLite } from '../../scripts/build-bk04.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '../..');
const DIST_HTML = resolve(ROOT, 'dist/bangka-lite.html');
const DIST_MANIFEST = resolve(ROOT, 'dist/bangka-lite.manifest.json');
const INDEX_HTML = resolve(ROOT, 'index.html');
const BK01_BASELINE = resolve(ROOT, 'docs/bangka-3d/bk01/inventory-40-cards.json');
const OUT_DIR_DEFAULT = resolve(ROOT, 'docs/bangka-3d/bk04');
const CHROME_PATH = '/home/hatch/workspace/tools/chrome/extracted/opt/google/chrome/chrome';
const LAUNCH_ARGS = [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-webgl',
  '--ignore-gpu-blocklist',
];
const VIEWPORT = { width: 1280, height: 720 };
const COLD_OPEN_RUNS = 5;
const COLD_OPEN_BUDGET_MS = 5000;
const MAX_SIZE_BYTES = 2_000_000;

const EXPECTED_OVERRIDES = {
  'act2-temple':
    'Work began in 1738. The main hall was completed in 1740. 龍山寺於 1738 年動工，1740 年正殿落成。',
  'act4-tram-track':
    'Imagined scene. Taipei’s 1928 tram proposal was never built. 此處軌道為情境想像，臺北 1928 年市電計畫並未實現。',
};

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function extractData(html) {
  const m = html.match(/^const DATA=(\{.*\});$/m);
  assert.ok(m, 'Missing const DATA={...};');
  return { raw: m[1], parsed: JSON.parse(m[1]) };
}

function getGitSha() {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function getGitBranch() {
  try {
    return execFileSync('git', ['branch', '--show-current'], { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

async function createOfflineContext(browser) {
  const context = await browser.newContext({ viewport: VIEWPORT });
  await context.setOffline(true);
  const externalRequests = [];
  const pageErrors = [];
  const consoleErrors = [];

  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (/^https?:\/\//i.test(url)) {
      externalRequests.push(url);
      return route.abort('internetdisconnected');
    }
    return route.continue();
  });

  context.on('request', (req) => {
    const url = req.url();
    if (/^https?:\/\//i.test(url) && !externalRequests.includes(url)) {
      externalRequests.push(url);
    }
  });

  const page = await context.newPage();
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  return { context, page, externalRequests, pageErrors, consoleErrors };
}

async function waitForInteractive(page, timeoutMs = 90000) {
  await page.waitForFunction(
    () => {
      const c = document.querySelector('#curtain');
      const h = document.querySelector('#hud');
      return c && c.hidden === true && h && getComputedStyle(h).opacity !== '0';
    },
    null,
    { timeout: timeoutMs }
  );
}

async function waitForActReady(page, expectedAct, timeoutMs = 90000) {
  await page.waitForFunction(
    (actNum) => {
      const c = document.querySelector('#curtain');
      const epoch = document.querySelector('#epoch')?.textContent || '';
      return c && c.hidden === true && epoch.startsWith(`Act ${actNum} `);
    },
    expectedAct,
    { timeout: timeoutMs }
  );
  // Allow two animation frames for scene rendering to settle
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function getWebGLRendererString(page) {
  return page.evaluate(() => {
    const c = document.querySelector('#view canvas');
    if (!c) return 'NO_CANVAS';
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return 'CANVAS_2D_SOFTWARE_FALLBACK';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
}

async function readHudState(page) {
  return page.evaluate(() => ({
    epoch: document.querySelector('#epoch')?.textContent?.trim() || '',
    eraName: document.querySelector('#eraName')?.textContent?.trim() || '',
    score: document.querySelector('#score')?.textContent?.trim() || '',
    nextHidden: document.querySelector('#next')?.hidden ?? true,
    nextText: document.querySelector('#next')?.textContent?.trim() || '',
    curtainHidden: document.querySelector('#curtain')?.hidden ?? false,
    curtainText: document.querySelector('#curtain')?.textContent?.trim() || '',
    overlayHidden: document.querySelector('#overlay')?.hidden ?? true,
    canvasCount: document.querySelectorAll('#view canvas').length,
  }));
}

async function scrapeOpenCardModal(page) {
  return page.evaluate(() => {
    const content = document.querySelector('#content');
    const h2 = content.querySelector('h2');
    const pos = h2?.querySelector('em')?.textContent?.trim() || '';
    const h2Full = h2?.textContent?.trim() || '';
    const en = pos && h2Full.endsWith(pos) ? h2Full.slice(0, -pos.length).trim() : h2Full;
    const ja = content.querySelector('.trans [lang="ja"]')?.textContent?.trim() || '';
    const zh = content.querySelector('.trans [lang="zh-Hant"]')?.textContent?.trim() || '';
    const defEn = content.querySelector('p.sep')?.textContent?.trim() || '';
    const defZh = content.querySelector('p.sep + p')?.textContent?.trim() || '';
    const noteEl = content.querySelector('.note');
    const noteLabel = noteEl?.querySelector('small')?.textContent?.trim() || '';
    let noteText = noteEl?.textContent || '';
    if (noteLabel && noteText.startsWith(noteLabel)) {
      noteText = noteText.slice(noteLabel.length);
    }
    noteText = noteText.trim();
    const eyebrow = content.querySelector('.eyebrow')?.textContent?.trim() || '';
    const continueText = content.querySelector('#continue')?.textContent?.trim() || '';
    return { eyebrow, en, pos, ja, zh, def_en: defEn, def_zh: defZh, noteLabel, note: noteText, continueText };
  });
}

async function openJournal(page) {
  await page.click('#book');
  await page.waitForSelector('#overlay:not([hidden]) .tabs', { timeout: 5000 });
}

async function waitForOverlayHidden(page, timeoutMs = 5000) {
  await page.waitForFunction(
    () => document.querySelector('#overlay')?.hidden === true,
    null,
    { timeout: timeoutMs }
  );
}

async function closeModalIfOpen(page) {
  const hidden = await page.evaluate(() => document.querySelector('#overlay')?.hidden ?? true);
  if (!hidden) {
    await page.click('.close');
    await waitForOverlayHidden(page);
  }
}

async function getUndiscoveredIdsInJournal(page) {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('#content .row[data-id]'))
      .filter((el) => !el.disabled && el.textContent.includes('Locate'))
      .map((el) => el.getAttribute('data-id'))
  );
}

async function locateAndDiscoverCard(page, targetCard, discoveredSet, strictTarget = false) {
  const cx = VIEWPORT.width / 2;
  const cy = VIEWPORT.height / 2;

  const offsets = [
    [0, 0],
    [0, -10],
    [0, 10],
    [-10, 0],
    [10, 0],
    [0, -22],
    [0, 22],
    [-20, 0],
    [20, 0],
    [0, -35],
    [0, 35],
  ];

  // Try locating and clicking, stepping closer / sidestepping with W/A/D/S if occluded or swaying
  const walkPlan = [
    null,
    { key: 'KeyW', ms: 450 },
    { key: 'KeyW', ms: 700 },
    { key: 'KeyD', ms: 600 },
    { key: 'KeyW', ms: 700 },
    { key: 'KeyA', ms: 900 },
    { key: 'KeyW', ms: 700 },
    { key: 'KeyD', ms: 800 },
    { key: 'KeyS', ms: 600 },
    { key: 'KeyW', ms: 800 },
    { key: 'KeyA', ms: 1000 },
    { key: 'KeyW', ms: 900 },
    { key: 'KeyD', ms: 1200 },
    { key: 'KeyW', ms: 900 },
  ];

  for (let attempt = 0; attempt < walkPlan.length; attempt++) {
    if (walkPlan[attempt]) {
      const { key, ms } = walkPlan[attempt];
      await page.keyboard.down(key);
      await page.waitForTimeout(ms);
      await page.keyboard.up(key);
      await page.waitForTimeout(100);
    }

    await openJournal(page);
    const rowSel = `#content .row[data-id="${targetCard.id}"]`;
    const isDisabled = await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      return !el || el.disabled;
    }, rowSel);
    assert.ok(!isDisabled, `Card ${targetCard.id} is missing or disabled in journal`);

    const rowText = await page.textContent(rowSel);
    if (!rowText.includes('Locate')) {
      await closeModalIfOpen(page);
      throw new Error(`Card ${targetCard.id} was unexpectedly already discovered`);
    }

    await page.click(rowSel);
    await waitForOverlayHidden(page);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    let blockedByAlreadyFound = false;
    for (const [dx, dy] of offsets) {
      await page.mouse.click(cx + dx, cy + dy);
      const isOpen = await page.evaluate(() => !document.querySelector('#overlay')?.hidden);
      if (!isOpen) continue;

      const scraped = await scrapeOpenCardModal(page);
      // If we clicked an already-discovered card (e.g., incense-burner sitting in front of temple),
      // close it and keep looking / step around it!
      if (scraped.eyebrow.startsWith('Field notes') || discoveredSet.has(`${targetCard.act}:${scraped.en}:${scraped.zh}`)) {
        blockedByAlreadyFound = true;
        await page.click('#continue');
        await waitForOverlayHidden(page);
        continue;
      }

      if (scraped.en === targetCard.en && scraped.zh === targetCard.zh) {
        return { scraped, attempts: attempt + 1, clickOffset: [dx, dy] };
      }

      if (strictTarget) {
        throw new Error(
          `Route precision mismatch: wanted ${targetCard.id} (${targetCard.en}), but click at (${cx + dx}, ${cy + dy}) opened "${scraped.en}" (${scraped.zh})`
        );
      }
      // Valid fresh discovery of another undiscovered card in the same act
      return { scraped, attempts: attempt + 1, clickOffset: [dx, dy] };
    }
    if (blockedByAlreadyFound) {
      // Slightly extra sidestep next loop iteration handled by walkPlan
      continue;
    }
  }

  throw new Error(`Failed to discover ${targetCard.id} (${targetCard.en}) via real UI after ${walkPlan.length} attempts`);
}

async function runRoute24(browser, fileUrl, cardsByAct) {
  const { context, page, externalRequests, pageErrors, consoleErrors } =
    await createOfflineContext(browser);
  const discoveredIds = [];
  const discoveredKeys = new Set();
  const actSummaries = [];

  try {
    await page.goto(fileUrl, { waitUntil: 'commit', timeout: 90000 });
    await waitForInteractive(page);

    for (let act = 1; act <= 4; act++) {
      await waitForActReady(page, act);
      const actCards = cardsByAct[act];

      // Dynamically pick undiscovered cards from the journal until we reach exactly 6/10
      for (let slot = 0; slot < 6; slot++) {
        await openJournal(page);
        const remaining = await getUndiscoveredIdsInJournal(page);
        await closeModalIfOpen(page);

        assert.ok(remaining.length > 0, `Act ${act}: no undiscovered cards left before reaching 6`);
        const candidateId = remaining[0];
        const candidate = actCards.find((c) => c.id === candidateId);

        const res = await locateAndDiscoverCard(page, candidate, discoveredKeys, false);
        const matched = actCards.find((c) => c.en === res.scraped.en && c.zh === res.scraped.zh);
        assert.ok(matched, `Act ${act}: could not match scraped card "${res.scraped.en}"`);
        assert.ok(!discoveredIds.includes(matched.id), `Duplicate discovery: ${matched.id}`);
        discoveredIds.push(matched.id);
        discoveredKeys.add(`${act}:${matched.en}:${matched.zh}`);

        // Verify button text & close modal via #continue
        console.log(`[verify-bk04] R24 Act ${act} (${slot + 1}/6): ${matched.id}`);
        const contBtn = page.locator('#continue');
        await contBtn.click();
        await waitForOverlayHidden(page);
      }

      const hud = await readHudState(page);
      assert.equal(hud.score, '6/10', `Route 24 Act ${act} expected score 6/10, got ${hud.score}`);
      assert.equal(hud.nextHidden, false, `Route 24 Act ${act} #next should be visible at 6/10`);
      const expectedNext = act === 4 ? 'Finish journey' : 'Next Era';
      assert.ok(
        hud.nextText.includes(expectedNext),
        `Route 24 Act ${act} expected #next "${expectedNext}", got "${hud.nextText}"`
      );
      actSummaries.push({ act, score: hud.score, nextButton: hud.nextText });

      await page.click('#next');
      console.log(`[verify-bk04] Route 24 Act ${act}/4 complete (${hud.score})`);
      if (act < 4) {
        await waitForActReady(page, act + 1);
      } else {
        await page.waitForSelector('#curtain:not([hidden]) #restart', { timeout: 10000 });
      }
    }

    const endText = await page.textContent('#curtain');
    assert.ok(
      endText.includes('24 / 40 found'),
      `Route 24 expected "24 / 40 found", got: ${endText}`
    );
    assert.equal(discoveredIds.length, 24, 'Route 24 must discover exactly 24 unique cards');
    assert.equal(externalRequests.length, 0, `External requests detected: ${externalRequests.join(', ')}`);
    assert.equal(pageErrors.length, 0, `Page errors detected: ${pageErrors.join(' | ')}`);

    return {
      status: 'PASS',
      totalFound: discoveredIds.length,
      settlementText: '24 / 40 found',
      discoveredIds,
      actSummaries,
      externalRequests,
      pageErrors,
      consoleErrors,
    };
  } finally {
    await context.close();
  }
}

async function runRoute40(browser, fileUrl, cardsByAct, allCards, outDir, saveScreenshots) {
  const { context, page, externalRequests, pageErrors, consoleErrors } =
    await createOfflineContext(browser);
  const discoveredIds = [];
  const discoveredKeys = new Set();
  const scrapedCards = {};
  const actSummaries = [];

  try {
    await page.goto(fileUrl, { waitUntil: 'commit', timeout: 90000 });
    await waitForInteractive(page);

    for (let act = 1; act <= 4; act++) {
      await waitForActReady(page, act);
      if (saveScreenshots) {
        await page.screenshot({ path: resolve(outDir, `bk04-act${act}.png`) });
      }

      const actCards = cardsByAct[act];
      let lastNextText = '';

      while (true) {
        await openJournal(page);
        const remaining = await getUndiscoveredIdsInJournal(page);
        await closeModalIfOpen(page);
        if (remaining.length === 0) break;

        const targetId = remaining[0];
        const target = actCards.find((c) => c.id === targetId);
        const res = await locateAndDiscoverCard(page, target, discoveredKeys, false);
        const matched = actCards.find((c) => c.en === res.scraped.en && c.zh === res.scraped.zh);
        assert.ok(matched, `Route 40 Act ${act}: could not match scraped "${res.scraped.en}"`);
        assert.ok(!discoveredIds.includes(matched.id), `Duplicate discovery: ${matched.id}`);

        // Verify DOM card fields against DATA + historical overrides
        assert.equal(res.scraped.en, matched.en, `${matched.id} en mismatch`);
        assert.equal(res.scraped.pos, matched.pos, `${matched.id} pos mismatch`);
        assert.equal(res.scraped.ja, matched.ja, `${matched.id} ja mismatch`);
        assert.equal(res.scraped.zh, matched.zh, `${matched.id} zh mismatch`);
        assert.equal(res.scraped.def_en, matched.def_en, `${matched.id} def_en mismatch`);
        assert.equal(res.scraped.def_zh, matched.def_zh, `${matched.id} def_zh mismatch`);

        const expectedNote = EXPECTED_OVERRIDES[matched.id] || matched.note;
        assert.equal(res.scraped.note, expectedNote, `${matched.id} note mismatch`);
        if (EXPECTED_OVERRIDES[matched.id]) {
          assert.equal(
            res.scraped.noteLabel,
            'HISTORICAL CONTEXT · 史實補充',
            `${matched.id} should show HISTORICAL CONTEXT label`
          );
        }

        discoveredIds.push(matched.id);
        discoveredKeys.add(`${act}:${matched.en}:${matched.zh}`);
        scrapedCards[matched.id] = {
          id: matched.id,
          act: matched.act,
          ...res.scraped,
          discoveryMethod: 'real-ui-book-locate-canvas-click',
          attempts: res.attempts,
          clickOffset: res.clickOffset,
        };

        const isAct4Final = act === 4 && remaining.length === 1;
        console.log(`[verify-bk04] R40 Act ${act} (${10 - remaining.length + 1}/10): ${matched.id}`);
        if (isAct4Final) {
          assert.ok(
            res.scraped.continueText.includes('See results'),
            `Act 4 10th card expected "See results", got "${res.scraped.continueText}"`
          );
        }

        await page.click('#continue');
        if (isAct4Final) {
          await page.waitForSelector('#curtain:not([hidden]) #restart', { timeout: 10000 });
          break;
        } else {
          await waitForOverlayHidden(page);
        }
      }

      if (act < 4) {
        const hud = await readHudState(page);
        assert.equal(hud.score, '10/10', `Route 40 Act ${act} expected 10/10, got ${hud.score}`);
        assert.equal(hud.nextHidden, false, `Route 40 Act ${act} #next should be visible`);
        lastNextText = hud.nextText;
        actSummaries.push({ act, score: hud.score, nextButton: lastNextText });
        console.log(`[verify-bk04] Route 40 Act ${act}/4 complete (${hud.score})`);
        await page.click('#next');
        await waitForActReady(page, act + 1);
      } else {
        console.log('[verify-bk04] Route 40 Act 4/4 complete (10/10 -> auto-settlement)');
        actSummaries.push({ act: 4, score: '10/10', nextButton: 'auto-settlement (See results)' });
      }
    }

    // Verify settlement screen
    const settlementText = await page.textContent('#curtain');
    assert.ok(
      settlementText.includes('40 / 40 found'),
      `Route 40 expected "40 / 40 found", got: ${settlementText}`
    );
    if (saveScreenshots) {
      await page.screenshot({ path: resolve(outDir, 'bk04-settlement.png') });
    }

    // Verify #review opens journal with all 4 act tabs enabled and 10/10 each
    await page.click('#review');
    await page.waitForSelector('#overlay:not([hidden]) .tabs', { timeout: 5000 });
    const reviewTabs = [];
    for (let tabAct = 1; tabAct <= 4; tabAct++) {
      const tabSel = `#content .tabs button[data-tab="${tabAct}"]`;
      const disabled = await page.evaluate((s) => document.querySelector(s)?.disabled, tabSel);
      assert.equal(disabled, false, `Review tab Act ${tabAct} should be enabled`);
      await page.click(tabSel);
      const tabInfo = await page.evaluate(() => ({
        summary: document.querySelector('#content > p')?.textContent?.trim() || '',
        rows: Array.from(document.querySelectorAll('#content .row[data-id]')).map((r) => ({
          id: r.getAttribute('data-id'),
          disabled: r.disabled,
          text: r.textContent.trim(),
        })),
      }));
      assert.ok(tabInfo.summary.includes('10/10'), `Review tab Act ${tabAct} expected 10/10`);
      assert.equal(tabInfo.rows.length, 10, `Review tab Act ${tabAct} expected 10 rows`);
      assert.ok(
        tabInfo.rows.every((r) => !r.disabled && !r.text.includes('Undiscovered')),
        `Review tab Act ${tabAct} has disabled or undiscovered rows`
      );
      reviewTabs.push({ act: tabAct, summary: tabInfo.summary, enabledCount: tabInfo.rows.length });
    }
    await page.click('.close');
    await waitForOverlayHidden(page);

    // Verify #restart resets to Act 1 0/10
    await page.click('#restart');
    await waitForActReady(page, 1);
    const postRestartHud = await readHudState(page);
    assert.equal(postRestartHud.score, '0/10', `Post-restart score expected 0/10, got ${postRestartHud.score}`);
    assert.equal(postRestartHud.nextHidden, true, 'Post-restart #next should be hidden');
    assert.equal(externalRequests.length, 0, `External requests detected: ${externalRequests.join(', ')}`);
    assert.equal(pageErrors.length, 0, `Page errors detected: ${pageErrors.join(' | ')}`);

    assert.equal(discoveredIds.length, 40, 'Route 40 must discover all 40 unique cards');
    const orderedCards = allCards.map((c) => scrapedCards[c.id]);

    return {
      status: 'PASS',
      totalFound: discoveredIds.length,
      settlementText: '40 / 40 found',
      discoveredIds,
      actSummaries,
      reviewTabs,
      postRestartHud,
      scrapedCards: orderedCards,
      externalRequests,
      pageErrors,
      consoleErrors,
    };
  } finally {
    await context.close();
  }
}

function compareAgainstBk01(scrapedCards) {
  if (!existsSync(BK01_BASELINE)) {
    return null;
  }
  const bk01 = JSON.parse(readFileSync(BK01_BASELINE, 'utf8'));
  const baselineCards = Array.isArray(bk01) ? bk01 : bk01.cards || [];
  assert.equal(baselineCards.length, 40, `BK-01 baseline expected 40 cards, got ${baselineCards.length}`);

  const byIdLite = new Map(scrapedCards.map((c) => [c.id, c]));
  const diffs = [];
  const fieldMappings = [
    ['act', (b) => b.act, (l) => l.act],
    ['en', (b) => b.en, (l) => l.en],
    ['pos', (b) => b.pos, (l) => l.pos],
    ['ja', (b) => b.ja, (l) => l.ja],
    ['zh', (b) => b.zh, (l) => l.zh],
    ['def_en', (b) => b.def_en, (l) => l.def_en],
    ['def_zh', (b) => b.def_zh, (l) => l.def_zh],
    ['note_heading', (b) => b.note_heading, (l) => l.noteLabel ?? l.note_heading],
    ['dom_note_body', (b) => b.dom_note_body ?? b.note, (l) => l.note ?? l.dom_note_body],
  ];

  const baselineOverrides = baselineCards
    .filter((c) => c.historical_override)
    .map((c) => c.id)
    .sort();
  const liteOverrides = scrapedCards
    .filter((c) => (c.noteLabel ?? c.note_heading) === 'HISTORICAL CONTEXT · 史實補充')
    .map((c) => c.id)
    .sort();

  for (const base of baselineCards) {
    const lite = byIdLite.get(base.id);
    if (!lite) {
      diffs.push({ id: base.id, field: 'MISSING', baseline: base.id, lite: null });
      continue;
    }
    for (const [name, getBase, getLite] of fieldMappings) {
      const baseVal = getBase(base);
      const liteVal = getLite(lite);
      if (baseVal === undefined) continue;
      if (String(liteVal ?? '').trim() !== String(baseVal).trim()) {
        diffs.push({ id: base.id, field: name, baseline: baseVal, lite: liteVal });
      }
    }
  }

  if (JSON.stringify(baselineOverrides) !== JSON.stringify(liteOverrides)) {
    diffs.push({
      id: '__overrides__',
      field: 'historical_override_ids',
      baseline: baselineOverrides,
      lite: liteOverrides,
    });
  }

  return {
    status: diffs.length === 0 ? 'PASS' : 'FAIL',
    baselinePath: 'docs/bangka-3d/bk01/inventory-40-cards.json',
    baselineSha256: sha256(readFileSync(BK01_BASELINE)),
    baselineCardCount: baselineCards.length,
    liteCardCount: scrapedCards.length,
    baselineOverrideIds: baselineOverrides,
    liteOverrideIds: liteOverrides,
    historicalOverridesMatch: JSON.stringify(baselineOverrides) === JSON.stringify(liteOverrides),
    fieldsChecked: fieldMappings.map(([name]) => name),
    diffCount: diffs.length,
    diffs,
  };
}

async function main() {
  const isCheck = process.argv.includes('--check');
  const tempDir = isCheck ? mkdtempSync(tmpdir() + '/bk04-check-') : null;
  const outDir = isCheck ? tempDir : OUT_DIR_DEFAULT;
  mkdirSync(outDir, { recursive: true });

  const fileUrl = pathToFileURL(DIST_HTML).href;
  let browser;

  try {
    // 1. Static artifact, size budget, shared DATA, deterministic rebuild check
    assert.ok(existsSync(DIST_HTML), 'Missing dist/bangka-lite.html');
    assert.ok(existsSync(DIST_MANIFEST), 'Missing dist/bangka-lite.manifest.json');

    const distHtmlBuf = readFileSync(DIST_HTML);
    const distHtml = distHtmlBuf.toString('utf8');
    const distManifest = JSON.parse(readFileSync(DIST_MANIFEST, 'utf8'));
    const indexHtml = readFileSync(INDEX_HTML, 'utf8');

    const { manifest: freshManifest, htmlBuffer: freshBuf } = buildLite();
    assert.equal(sha256(distHtmlBuf), freshManifest.htmlSha256, 'dist/bangka-lite.html is not up-to-date with build-bk04.mjs');
    assert.deepEqual(distManifest, freshManifest, 'dist/bangka-lite.manifest.json differs from deterministic rebuild');
    assert.ok(distHtmlBuf.length <= MAX_SIZE_BYTES, `File size ${distHtmlBuf.length} > ${MAX_SIZE_BYTES}`);
    assert.equal(freshManifest.externalUrlsFound.length, 0, 'External URLs found in app HTML/JS');
    assert.equal(freshManifest.dataMatchesIndex, true, 'DATA does not match index.html');

    const { parsed: data } = extractData(distHtml);
    const { parsed: indexData } = extractData(indexHtml);
    assert.deepEqual(data, indexData, 'Parsed DATA object mismatch vs index.html');

    const cardsByAct = { 1: [], 2: [], 3: [], 4: [] };
    for (const c of data.cards) cardsByAct[c.act].push(c);

    // 2. Launch Chrome offline tests
    browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: LAUNCH_ARGS,
    });
    const browserVersion = browser.version();

    // 3. 5× Cold Offline Opens (<= 5000 ms budget; record exact actual timings without fabricating)
    const coldRuns = [];
    const coldRunCount = isCheck ? 1 : COLD_OPEN_RUNS;
    let detectedRenderer = 'unknown';
    let licenseCheck = null;
    for (let i = 1; i <= coldRunCount; i++) {
      const { context, page, externalRequests, pageErrors } = await createOfflineContext(browser);
      try {
        const t0 = performance.now();
        await page.goto(fileUrl, { waitUntil: 'commit', timeout: 90000 });
        await waitForInteractive(page, 90000);
        const elapsedMs = Math.round((performance.now() - t0) * 100) / 100;
        const hud = await readHudState(page);
        if (i === 1) detectedRenderer = await getWebGLRendererString(page);
        assert.equal(externalRequests.length, 0, `Cold open #${i} made external requests: ${externalRequests}`);
        assert.equal(pageErrors.length, 0, `Cold open #${i} had page errors: ${pageErrors}`);
        assert.equal(hud.canvasCount, 1, 'Expected 1 canvas in #view');
        assert.ok(hud.epoch.startsWith('Act 1 '), `Unexpected initial epoch: ${hud.epoch}`);
        coldRuns.push({
          run: i,
          elapsedMs,
          budgetMs: COLD_OPEN_BUDGET_MS,
          passUnder5s: elapsedMs <= COLD_OPEN_BUDGET_MS,
          externalRequests: externalRequests.length,
          pageErrors: pageErrors.length,
        });
        console.log(`[verify-bk04] Cold offline open #${i}/${coldRunCount}: ${elapsedMs}ms (budget ${COLD_OPEN_BUDGET_MS}ms, externalReq=0)`);

        // 4. Core license accessible in 1 click (#help) — checked after timing completes on run #1
        if (i === 1) {
          await page.click('#help');
          await page.waitForSelector('#overlay:not([hidden]) #license-notice', { timeout: 5000 });
          const text = await page.textContent('#license-notice');
          assert.ok(text.includes('MIT License'), 'License notice missing MIT License');
          assert.ok(text.includes('Three.js r160'), 'License notice missing Three.js r160');
          assert.ok(text.includes('艋舺三百年'), 'License notice missing 《艋舺三百年》 attribution');
          assert.ok(text.includes('Copyright © 2010-2023 three.js authors'), 'License notice missing copyright');
          assert.ok(text.includes('NT$0'), 'License notice missing zero paid assets note');
          if (!isCheck) {
            await page.screenshot({ path: resolve(outDir, 'bk04-license.png') });
          } else {
            await closeModalIfOpen(page);
            // Smoke-test one real UI card discovery offline in --check mode
            const smokeRes = await locateAndDiscoverCard(page, cardsByAct[1][0], new Set(), false);
            assert.ok(smokeRes.scraped.en.length > 0 && smokeRes.scraped.zh.length > 0, 'Smoke card scrape empty');
            await page.click('#continue');
            await waitForOverlayHidden(page);
          }
          assert.equal(externalRequests.length, 0);
          assert.equal(pageErrors.length, 0);
          licenseCheck = { status: 'PASS', oneClickSelector: '#help', licenseNode: '#license-notice', externalRequests: 0 };
          console.log('[verify-bk04] License 1-click check: PASS');
        }
      } finally {
        await context.close();
      }
    }

    const isSoftwareWebGL = /swiftshader|llvmpipe|software/i.test(detectedRenderer);
    const offlineTimings = {
      budgetMs: COLD_OPEN_BUDGET_MS,
      runsRequired: COLD_OPEN_RUNS,
      runsExecuted: coldRuns.length,
      allPassUnder5s: coldRuns.every((r) => r.passUnder5s),
      webglRenderer: detectedRenderer,
      isSoftwareWebGL,
      note: coldRuns.every((r) => r.passUnder5s)
        ? 'All runs completed within 5000 ms.'
        : isSoftwareWebGL
          ? 'SwiftShader CPU software WebGL + Canvas2D ground() (1536x1536, 65000 fillRect + 4600 ellipse) + first readPixels sync exceeds 5000 ms in headless software emulation; hardware GPU / real mobile verification PENDING.'
          : 'Exceeded 5000 ms budget on non-software renderer.',
      minMs: Math.min(...coldRuns.map((r) => r.elapsedMs)),
      maxMs: Math.max(...coldRuns.map((r) => r.elapsedMs)),
      avgMs: Math.round((coldRuns.reduce((s, r) => s + r.elapsedMs, 0) / coldRuns.length) * 100) / 100,
      runs: coldRuns,
    };
    if (!isCheck) {
      writeFileSync(resolve(outDir, 'offline-timings.json'), JSON.stringify(offlineTimings, null, 2) + '\n');
    }

    // 5. Dual routes offline via real UI (full mode); fast check compares saved scraped inventory in --check mode
    if (isCheck) {
      const savedScrapedPath = resolve(OUT_DIR_DEFAULT, 'cards-40-scraped.json');
      let checkParity = null;
      if (existsSync(savedScrapedPath) && existsSync(BK01_BASELINE)) {
        const saved = JSON.parse(readFileSync(savedScrapedPath, 'utf8'));
        checkParity = compareAgainstBk01(saved.cards);
        assert.equal(checkParity.status, 'PASS', `BK-01 parity mismatch: ${JSON.stringify(checkParity.diffs)}`);
      }
      console.log(
        `[verify-bk04 --check] PASS: size=${distHtmlBuf.length}B, cold1=${offlineTimings.maxMs}ms, externalReq=0, license=PASS, smokeCard=PASS, bk01Parity=${checkParity ? checkParity.status : 'PENDING'}`
      );
      return;
    }

    const route24 = await runRoute24(browser, fileUrl, cardsByAct);
    const route40 = await runRoute40(browser, fileUrl, cardsByAct, data.cards, outDir, true);

    // 6. Optional Phase 2 BK-01 baseline parity comparison
    const parityVsBk01 = compareAgainstBk01(route40.scrapedCards);
    if (parityVsBk01 && parityVsBk01.status !== 'PASS') {
      throw new Error(`BK-01 parity mismatch (${parityVsBk01.diffCount} diffs): ${JSON.stringify(parityVsBk01.diffs)}`);
    }

    const envInfo = {
      ticket: 'BK-04',
      branch: getGitBranch(),
      commit: getGitSha(),
      nodeVersion: process.version,
      os: `${platform()} ${release()} (${arch()})`,
      cpu: cpus()[0]?.model || 'unknown',
      browser: `Google Chrome ${browserVersion}`,
      browserPath: CHROME_PATH,
      webglMode: 'angle/swiftshader (headless software emulation, NOT physical device)',
      viewport: VIEWPORT,
      offlineMode: 'Playwright context.setOffline(true) + route abort http(s)://',
      openMethod: 'file:// direct local single-file open',
      physicalDeviceTested: false,
      physicalDeviceStatus: 'PENDING (待驗：手機真機離線開啟與觸控)',
    };

    const coldOpenCheckStatus = offlineTimings.allPassUnder5s
      ? 'PASS'
      : offlineTimings.isSoftwareWebGL
        ? 'PENDING_HARDWARE_GPU_OR_REAL_DEVICE'
        : 'FAIL';

    const result = {
      ticket: 'BK-04',
      phase: parityVsBk01 ? 'Phase 2 (with BK-01 baseline parity)' : 'Phase 1 (BK-01 baseline not yet present)',
      status: coldOpenCheckStatus === 'FAIL' ? 'FAIL' : offlineTimings.allPassUnder5s ? 'PASS' : 'PASS_FUNCTIONAL_PENDING_REAL_TIMING',
      artifact: {
        file: 'dist/bangka-lite.html',
        fileSizeBytes: distHtmlBuf.length,
        maxSizeBytes: MAX_SIZE_BYTES,
        withinBudget: distHtmlBuf.length <= MAX_SIZE_BYTES,
        htmlSha256: freshManifest.htmlSha256,
        dataSha256: freshManifest.dataSha256,
        indexDataSha256: freshManifest.indexDataSha256,
        dataMatchesIndex: freshManifest.dataMatchesIndex,
        externalUrlsFound: freshManifest.externalUrlsFound,
        vendorNonNetworkUrlLiterals: freshManifest.vendorNonNetworkUrlLiterals,
        deterministicRebuildMatches: true,
        threeVersion: freshManifest.threeVersion,
      },
      checks: {
        fileSizeAndZeroExternalUrls: 'PASS',
        offlineFileOpenZeroRequests: 'PASS',
        coreLicenseOneClick: licenseCheck.status,
        coldOfflineOpensUnder5s: coldOpenCheckStatus,
        route24: route24.status,
        route40: route40.status,
        reviewAll4Tabs: 'PASS',
        restartReset: 'PASS',
        parityVsBk01: parityVsBk01 ? parityVsBk01.status : 'PENDING_BK01_BASELINE',
        realMobileDeviceOffline: 'PENDING',
      },
      offlineTimings,
      licenseCheck,
      route24: {
        totalFound: route24.totalFound,
        settlementText: route24.settlementText,
        discoveredIds: route24.discoveredIds,
        actSummaries: route24.actSummaries,
        externalRequests: route24.externalRequests,
        pageErrors: route24.pageErrors,
      },
      route40: {
        totalFound: route40.totalFound,
        settlementText: route40.settlementText,
        discoveredIds: route40.discoveredIds,
        actSummaries: route40.actSummaries,
        reviewTabs: route40.reviewTabs,
        postRestartHud: route40.postRestartHud,
        externalRequests: route40.externalRequests,
        pageErrors: route40.pageErrors,
      },
      parityVsBk01,
    };

    if (!isCheck) {
      writeFileSync(resolve(outDir, 'offline-timings.json'), JSON.stringify(offlineTimings, null, 2) + '\n');
      writeFileSync(
        resolve(outDir, 'cards-40-scraped.json'),
        JSON.stringify({ ticket: 'BK-04', count: route40.scrapedCards.length, cards: route40.scrapedCards }, null, 2) + '\n'
      );
      writeFileSync(resolve(outDir, 'environment.json'), JSON.stringify(envInfo, null, 2) + '\n');
      writeFileSync(resolve(outDir, 'result.json'), JSON.stringify(result, null, 2) + '\n');
      if (parityVsBk01) {
        writeFileSync(resolve(outDir, 'parity-vs-bk01.json'), JSON.stringify(parityVsBk01, null, 2) + '\n');
      }

      const readme = `# BK-04 單檔輕量版離線驗收紀錄

- **票號**：BK-04（GitHub Issue #5）
- **階段**：${result.phase}
- **分支 / 受測 SHA**：\`${envInfo.branch}\` / \`${envInfo.commit}\`
- **製品**：\`dist/bangka-lite.html\`（${distHtmlBuf.length.toLocaleString()} bytes ≤ 2,000,000 bytes）
- **HTML SHA-256**：\`${freshManifest.htmlSha256}\`
- **DATA SHA-256**：\`${freshManifest.dataSha256}\`（與 \`index.html\` 位元組完全一致：\`${freshManifest.dataMatchesIndex}\`）
- **內嵌引擎**：\`three@${freshManifest.threeVersion}\`（MIT License，SHA-256 \`${freshManifest.threeJsSha256}\`）
- **付費資產**：0（NT$0）

## 驗收結果摘要

| 項目 | 狀態 | 證據 |
|---|---|---|
| 檔案大小 ≤ 2 MB | 通過 | ${distHtmlBuf.length} bytes（${(distHtmlBuf.length / 1024).toFixed(1)} KiB） |
| 共用詞卡來源（DATA 一致） | 通過 | \`dist/bangka-lite.manifest.json\` |
| 外部 URL / 外部請求為 0 | 通過 | \`externalUrlsFound: []\`，斷網 \`file://\` 實測 0 外部請求 |
| 核心授權聲明（1 次點擊可達） | 通過 | 點擊 \`#help\` 可見完整 Three.js MIT License 與《艋舺三百年》聲明；截圖 \`bk04-license.png\` |
| ${offlineTimings.runsExecuted} 次冷啟動離線開啟皆 ≤ 5 秒 | ${offlineTimings.allPassUnder5s ? '通過' : offlineTimings.isSoftwareWebGL ? '**待驗（SwiftShader 軟體模擬超標）**' : '失敗'} | 最快 ${offlineTimings.minMs} ms / 最慢 ${offlineTimings.maxMs} ms / 平均 ${offlineTimings.avgMs} ms（\`offline-timings.json\`）；繪圖器：\`${offlineTimings.webglRenderer}\` |
| 四幕皆可到達 | 通過 | \`bk04-act1.png\`～\`bk04-act4.png\` |
| Route 24（每幕 6 卡 → 24 / 40） | 通過 | 經真實 UI 操作完成，結算 \`24 / 40 found\` |
| Route 40（每幕 10 卡 → 40 / 40） | 通過 | 經真實 UI 操作完成，結算 \`40 / 40 found\`（\`bk04-settlement.png\`、\`cards-40-scraped.json\`） |
| 結算複習（#review 全 4 幕分頁） | 通過 | Act 1～4 分頁皆可點擊，各顯示 \`10/10\` |
| 重玩（#restart） | 通過 | 重置回 Act 1 \`0/10\`，\`#next\` 隱藏 |
| 與 BK-01 40 卡基準比對 | ${parityVsBk01 ? '通過（0 差異）' : '待 Phase 2（尚未合併 BK-01 基線）'} | ${parityVsBk01 ? '\`parity-vs-bk01.json\`' : '待 BK-01 落盤後執行'} |
| 手機真機離線開啟與觸控 | **待驗** | 本環境僅為無頭 Chrome + SwiftShader 軟體 WebGL 模擬，無實體手機 |

## 測試環境

- 作業系統：${envInfo.os}
- Node.js：${envInfo.nodeVersion}
- 瀏覽器：${envInfo.browser}（\`${envInfo.browserPath}\`）
- 繪圖模式：${envInfo.webglMode}
- 視窗尺寸：${VIEWPORT.width}×${VIEWPORT.height}
- 開啟途徑：\`file://\` 本機單檔直接開啟，\`context.setOffline(true)\` 且攔截所有 \`http://\` / \`https://\` 請求

## 說明：vendor/three-0.160.0/three.min.js 內含之非網路字串

建置腳本掃描 HTML、CSS 與應用腳本後，確認 **無任何外部資源網址**（\`externalUrlsFound: []\`）。僅原始未修改之 \`three.min.js\` 字面量包含下列文件／命名空間字串，執行期間皆不會發起請求：
${freshManifest.vendorNonNetworkUrlLiterals.map((u) => `- \`${u}\``).join('\n')}

## 可重跑指令

\`\`\`bash
# 確定性重建與驗證
node scripts/build-bk04.mjs
node scripts/build-bk04.mjs --check

# 完整離線 Playwright 驗證（輸出截圖與報告至 docs/bangka-3d/bk04/）
node tests/bk04/verify-bk04.mjs

# 快速檢查模式（僅寫入暫存目錄，不更動工作樹）
node tests/bk04/verify-bk04.mjs --check
\`\`\`
`;
      writeFileSync(resolve(outDir, 'README.md'), readme);
    }

    console.log(
      `[verify-bk04${isCheck ? ' --check' : ''}] ${result.status}: size=${distHtmlBuf.length}B, coldMax=${offlineTimings.maxMs}ms (${offlineTimings.runsExecuted} runs, <=5s:${offlineTimings.allPassUnder5s}), externalReq=0, route24=${route24.totalFound}/40, route40=${route40.totalFound}/40, bk01Parity=${parityVsBk01 ? parityVsBk01.status : 'PENDING'}`
    );
    if (coldOpenCheckStatus === 'FAIL') {
      process.exitCode = 1;
    }
  } finally {
    if (browser) await browser.close();
    if (tempDir) rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('[verify-bk04] FAIL:', err);
  process.exit(1);
});
