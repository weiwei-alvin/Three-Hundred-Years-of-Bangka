import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const checkMode = process.argv.includes('--check');
const outDir = checkMode
  ? fs.mkdtempSync(path.join(os.tmpdir(), 'bk02-verify-'))
  : path.join(repoRoot, 'docs/bangka-3d/bk02');

const CHROME_PATH = '/home/hatch/workspace/tools/chrome/extracted/opt/google/chrome/chrome';
const CHROME_ARGS = [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--enable-webgl',
  '--ignore-gpu-blocklist'
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

const EXPECTED_THREE_JS = path.join(repoRoot, 'vendor/three-0.160.0/three.min.js');
const BK01_BASELINE_PATH = path.join(repoRoot, 'docs/bangka-3d/bk01/inventory-40-cards.json');
const DIST_HTML_PATH = path.join(repoRoot, 'dist/bk02-ferry.html');

function ensureBuild() {
  execFileSync(process.execPath, [path.join(repoRoot, 'scripts/build-bk02.mjs')], {
    cwd: repoRoot,
    stdio: 'pipe'
  });
  assert.ok(fs.existsSync(DIST_HTML_PATH), 'dist/bk02-ferry.html must exist after build');
}

function getGitSha() {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repoRoot, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function getGitBranch() {
  try {
    return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: repoRoot, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function startStaticServer(root) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const rel = urlPath === '/' ? 'dist/bk02-ferry.html' : urlPath.replace(/^\/+/, '');
      const filePath = path.resolve(root, rel);
      if (!filePath.startsWith(root)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      fs.readFile(filePath, (err, data) => {
        if (err) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function waitForActReady(page, actNum, timeoutMs = 120000) {
  await page.waitForFunction(
    (expectedAct) => {
      const curtain = document.getElementById('curtain');
      const epoch = document.getElementById('epoch');
      const isReady = curtain && curtain.hidden && epoch && epoch.textContent.includes(`Act ${expectedAct}`);
      if (!isReady) return false;
      if (expectedAct === 1) {
        const st = window.__bk02Proxy?.getState();
        return Boolean(st && st.active && st.buttonVisible);
      }
      return true;
    },
    actNum,
    { timeout: timeoutMs }
  );
  // Wait for two animation frames so WebGL scene & markers settle cleanly.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function clickPierPoint(page, z = -4.0, y = 0.25) {
  const pt = await page.evaluate(
    ([tz, ty]) => window.__bk02Proxy.projectToScreen(0, ty, tz),
    [z, y]
  );
  assert.ok(pt && pt.inView, `Pier target (0, ${y}, ${z}) should be in view, got ${JSON.stringify(pt)}`);
  await page.mouse.move(pt.x, pt.y);
  await page.waitForTimeout(80);
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(220);
  return pt;
}

async function dismissOverlayIfOpen(page) {
  for (let i = 0; i < 3; i++) {
    const isOpen = await page.evaluate(() => {
      const el = document.getElementById('overlay');
      return Boolean(el && !el.hidden);
    });
    if (!isOpen) return;
    await page.locator('.close').click();
    await page.waitForTimeout(120);
  }
}

async function readCardOverlayFields(page, id) {
  return page.evaluate((cardId) => {
    const overlay = document.getElementById('overlay');
    if (!overlay || overlay.hidden) return null;
    const h2 = overlay.querySelector('h2');
    const em = h2 ? h2.querySelector('em') : null;
    const enText = h2 ? h2.childNodes[0]?.textContent?.trim() || '' : '';
    const posText = em ? em.textContent.trim() : '';
    const transSpans = overlay.querySelectorAll('.trans span');
    const ja = transSpans[0] ? transSpans[0].textContent.trim() : '';
    const zh = transSpans[1] ? transSpans[1].textContent.trim() : '';
    const ps = Array.from(overlay.querySelectorAll('.sheet > #content > p'));
    const def_en = ps[0] ? ps[0].textContent.trim() : '';
    const def_zh = ps[1] ? ps[1].textContent.trim() : '';
    const noteBox = overlay.querySelector('.note');
    const noteLabel = noteBox?.querySelector('small')?.textContent?.trim() || '';
    let noteText = '';
    if (noteBox) {
      const clone = noteBox.cloneNode(true);
      const sm = clone.querySelector('small');
      if (sm) sm.remove();
      noteText = clone.textContent.trim();
    }
    const eyebrow = overlay.querySelector('.eyebrow')?.textContent?.trim() || '';
    return {
      id: cardId,
      eyebrow,
      en: enText,
      pos: posText,
      ja,
      zh,
      def_en,
      def_zh,
      noteLabel,
      note: noteText
    };
  }, id);
}

async function readScoreText(page) {
  return page.locator('#score').textContent();
}

async function computePngPixelDiff(page, bufA, bufB) {
  const b64A = bufA.toString('base64');
  const b64B = bufB.toString('base64');
  return page.evaluate(
    async ([a, b]) => {
      async function loadPixels(b64) {
        const img = new Image();
        img.src = 'data:image/png;base64,' + b64;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        return { width: c.width, height: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data };
      }
      const pA = await loadPixels(a);
      const pB = await loadPixels(b);
      if (pA.width !== pB.width || pA.height !== pB.height) {
        return { sameSize: false, diffPixels: -1, totalPixels: pA.width * pA.height, diffRatio: 1 };
      }
      let diffPixels = 0;
      let sumAbsDiff = 0;
      const total = pA.width * pA.height;
      for (let i = 0; i < pA.data.length; i += 4) {
        const dr = Math.abs(pA.data[i] - pB.data[i]);
        const dg = Math.abs(pA.data[i + 1] - pB.data[i + 1]);
        const db = Math.abs(pA.data[i + 2] - pB.data[i + 2]);
        const maxD = Math.max(dr, dg, db);
        sumAbsDiff += dr + dg + db;
        if (maxD > 8) diffPixels++;
      }
      return {
        sameSize: true,
        width: pA.width,
        height: pA.height,
        diffPixels,
        totalPixels: total,
        diffRatio: Number((diffPixels / total).toFixed(6)),
        meanChannelDiff: Number((sumAbsDiff / (total * 3)).toFixed(4))
      };
    },
    [b64A, b64B]
  );
}

async function waitFrames(page, n = 2) {
  await page.evaluate(
    (count) =>
      new Promise((resolve) => {
        let i = 0;
        function step() {
          if (++i >= count) resolve();
          else requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }),
    n
  );
}

async function holdKeyUntil(page, keys, predicate, maxMs = 120000) {
  for (const k of keys) await page.keyboard.down(k);
  const deadline = Date.now() + maxMs;
  let pos = await page.evaluate(() => window.__bk02Proxy.getCameraState().position);
  let lastLogged = 0;
  try {
    while (Date.now() < deadline && !predicate(pos)) {
      await waitFrames(page, 2);
      pos = await page.evaluate(() => window.__bk02Proxy.getCameraState().position);
      if (Date.now() - lastLogged > 5000) {
        lastLogged = Date.now();
        console.log(`[walk] keys=${keys.join('+')} pos=(${pos.x}, ${pos.y}, ${pos.z})`);
      }
    }
  } finally {
    for (const k of [...keys].reverse()) await page.keyboard.up(k);
  }
  await waitFrames(page, 1);
  return page.evaluate(() => window.__bk02Proxy.getCameraState().position);
}

async function holdKeyForProgress(page, keys, minFrames = 4, settleStable = true, maxMs = 45000) {
  for (const k of keys) await page.keyboard.down(k);
  const deadline = Date.now() + maxMs;
  let prev = await page.evaluate(() => window.__bk02Proxy.getCameraState().position);
  let frames = 0;
  let stableCount = 0;
  try {
    while (Date.now() < deadline) {
      await waitFrames(page, 2);
      frames += 2;
      const cur = await page.evaluate(() => window.__bk02Proxy.getCameraState().position);
      const dist = Math.hypot(cur.x - prev.x, cur.z - prev.z);
      prev = cur;
      if (settleStable && frames >= minFrames) {
        if (dist < 0.005) {
          stableCount++;
          if (stableCount >= 2) break;
        } else {
          stableCount = 0;
        }
      } else if (!settleStable && frames >= minFrames) {
        break;
      }
    }
  } finally {
    for (const k of [...keys].reverse()) await page.keyboard.up(k);
  }
  await waitFrames(page, 1);
  return page.evaluate(() => window.__bk02Proxy.getCameraState().position);
}

async function runWalkTestForMode(page, mode, takePierEndShot = false) {
  const curState = await page.evaluate(() => window.__bk02Proxy.getState());
  if (curState.mode !== mode) {
    await page.click('#bk02-toggle');
    await waitFrames(page, 2);
  }
  const st0 = await page.evaluate(() => window.__bk02Proxy.getState());
  assert.equal(st0.mode, mode, `Expected mode ${mode}`);

  const startPos = await page.evaluate(() => window.__bk02Proxy.getCameraState().position);
  console.log(`[walk:${mode}] start=(${startPos.x}, ${startPos.y}, ${startPos.z})`);

  // Ensure centered enough before walking down the pier
  if (startPos.x > 0.25) {
    await holdKeyUntil(page, ['ShiftLeft', 'KeyA'], (p) => p.x <= 0.15, 20000);
  } else if (startPos.x < -0.25) {
    await holdKeyUntil(page, ['ShiftLeft', 'KeyD'], (p) => p.x >= -0.15, 20000);
  }

  // Walk straight onto pier front and all the way to the pier end (z ≈ -14.0).
  const atEnd = await holdKeyUntil(page, ['ShiftLeft', 'KeyW'], (p) => p.z <= -13.9, 120000);
  assert.ok(atEnd.z <= -13.5, `[${mode}] Should walk to pier end (z <= -13.5), got z=${atEnd.z}`);
  assert.ok(Math.abs(atEnd.x) <= 1.15, `[${mode}] End position x within pier bounds, got x=${atEnd.x}`);

  // Save pier-end screenshot while in proxy-alt (back up slightly to frame the lantern portal arch).
  let pierEndShot = null;
  if (takePierEndShot) {
    await holdKeyUntil(page, ['ShiftLeft', 'KeyS'], (p) => p.z >= -8.8, 60000);
    await waitFrames(page, 2);
    pierEndShot = await page.screenshot({ path: path.join(outDir, 'bk02-pier-end.png') });
    await holdKeyUntil(page, ['ShiftLeft', 'KeyW'], (p) => p.z <= -13.8, 60000);
  }

  // Test LEFT side guardrail (KeyA) at pier end (z < -2.58)
  const leftEnd = await holdKeyForProgress(page, ['ShiftLeft', 'KeyA'], 4, true, 45000);
  assert.ok(Math.abs(leftEnd.x) <= 1.15 && leftEnd.x < -0.6, `[${mode}] Left guardrail failed at end: ${JSON.stringify(leftEnd)}`);

  // Test RIGHT side guardrail (KeyD) at pier end
  const rightEnd = await holdKeyForProgress(page, ['ShiftLeft', 'KeyD'], 4, true, 45000);
  assert.ok(Math.abs(rightEnd.x) <= 1.15 && rightEnd.x > 0.6, `[${mode}] Right guardrail failed at end: ${JSON.stringify(rightEnd)}`);

  // Center X gently and walk back to mid-pier (z ≈ -7.0)
  await holdKeyUntil(page, ['KeyA'], (p) => p.x <= 0.15, 30000);
  const midPier = await holdKeyUntil(page, ['ShiftLeft', 'KeyS'], (p) => p.z >= -7.0, 60000);
  assert.ok(midPier.z > -10 && midPier.z < -2.6, `[${mode}] Mid-pier check failed, got ${JSON.stringify(midPier)}`);

  // Side guardrails near mid-pier
  const leftMid = await holdKeyForProgress(page, ['ShiftLeft', 'KeyA'], 4, true, 45000);
  assert.ok(Math.abs(leftMid.x) <= 1.15 && leftMid.x < -0.6, `[${mode}] Left guardrail failed mid-pier: ${JSON.stringify(leftMid)}`);

  const rightMid = await holdKeyForProgress(page, ['ShiftLeft', 'KeyD'], 4, true, 45000);
  assert.ok(Math.abs(rightMid.x) <= 1.15 && rightMid.x > 0.6, `[${mode}] Right guardrail failed mid-pier: ${JSON.stringify(rightMid)}`);

  // Walk fully off front end back onto shore
  await holdKeyUntil(page, ['KeyA'], (p) => p.x <= 0.15, 30000);
  const backOnShore = await holdKeyUntil(page, ['ShiftLeft', 'KeyS'], (p) => p.z >= 0.5, 90000);
  assert.ok(backOnShore.z > -1.0, `[${mode}] Should be able to walk back off front end onto shore, got z=${backOnShore.z}`);

  console.log(`[walk:${mode}] PASS endZ=${atEnd.z} leftX=${leftEnd.x} rightX=${rightEnd.x} shoreZ=${backOnShore.z}`);
  return {
    mode,
    startPos,
    atEnd,
    leftEnd,
    rightEnd,
    midPier,
    leftMid,
    rightMid,
    backOnShore,
    maxAbsXOnPier: Number(
      Math.max(
        Math.abs(atEnd.x),
        Math.abs(leftEnd.x),
        Math.abs(rightEnd.x),
        Math.abs(leftMid.x),
        Math.abs(rightMid.x)
      ).toFixed(4)
    ),
    pierEndShotSaved: Boolean(pierEndShot)
  };
}

async function discoverCardViaJournalLocate(page, cardId, depth = 0) {
  assert.ok(depth < 4, `Exceeded max re-locate recursion for card '${cardId}'`);
  await dismissOverlayIfOpen(page);
  await page.click('#book');
  await page.waitForSelector('.sheet .row[data-id]');
  const row = page.locator(`.sheet .row[data-id="${cardId}"]`);
  const rowTextBefore = await row.textContent();
  if (rowTextBefore && !rowTextBefore.includes('Locate')) {
    // Already discovered earlier in this act; open its field notes to read exact DOM fields.
    await row.click();
    await page.waitForSelector('#overlay:not([hidden]) #content h2');
    const fields = await readCardOverlayFields(page, cardId);
    await dismissOverlayIfOpen(page);
    await waitFrames(page, 1);
    return fields;
  }

  await row.click();
  await waitFrames(page, 2);

  const vp = page.viewportSize();
  const cx = vp.width / 2;
  const cy = vp.height / 2;

  let fields = null;
  const dodgeMoves = [
    ['ShiftLeft', 'KeyW'],
    ['ShiftLeft', 'KeyS'],
    ['ShiftLeft', 'KeyD'],
    ['ShiftLeft', 'KeyA'],
    ['ShiftLeft', 'KeyS', 'KeyA'],
    ['ShiftLeft', 'KeyS', 'KeyD'],
    ['ShiftLeft', 'KeyW', 'KeyD'],
    ['ShiftLeft', 'KeyW', 'KeyA']
  ];
  for (let attempt = 0; attempt <= dodgeMoves.length; attempt++) {
    await page.mouse.move(cx, cy);
    await page.mouse.click(cx, cy);
    await page.waitForTimeout(120);

    const isOpen = await page.evaluate(() => !document.getElementById('overlay').hidden);
    if (isOpen) {
      const f = await readCardOverlayFields(page, cardId);
      if (f && f.eyebrow.includes('Discovered')) {
        fields = f;
        break;
      }
      // Clicked an already-discovered overlapping card (Field notes); dismiss and dodge.
      await dismissOverlayIfOpen(page);
    }

    if (attempt === dodgeMoves.length) break;
    const moveKeys = dodgeMoves[attempt];
    console.log(`[route] retry ${attempt + 1} for ${cardId}, moving ${moveKeys.join('+')}`);
    await holdKeyForProgress(page, moveKeys, 4, false, 12000);
    await page.click('#book');
    await page.waitForSelector(`.sheet .row[data-id="${cardId}"]`);
    const retryRowText = await page.locator(`.sheet .row[data-id="${cardId}"]`).textContent();
    if (retryRowText && !retryRowText.includes('Locate')) {
      await page.locator(`.sheet .row[data-id="${cardId}"]`).click();
      await page.waitForSelector('#overlay:not([hidden]) #content h2');
      fields = await readCardOverlayFields(page, cardId);
      break;
    }
    await page.locator(`.sheet .row[data-id="${cardId}"]`).click();
    await waitFrames(page, 2);
  }

  // Fallback tiny grid around center for edge badge alignment
  if (!fields) {
    const offsets = [[0, -10], [0, 10], [-10, 0], [10, 0], [0, -20], [0, 20]];
    for (const [dx, dy] of offsets) {
      await page.mouse.click(cx + dx, cy + dy);
      await page.waitForTimeout(100);
      const isOpen = await page.evaluate(() => !document.getElementById('overlay').hidden);
      if (isOpen) {
        const f = await readCardOverlayFields(page, cardId);
        if (f && f.eyebrow.includes('Discovered')) {
          fields = f;
          break;
        }
        await dismissOverlayIfOpen(page);
      }
    }
  }

  assert.ok(fields, `Failed to discover card '${cardId}' via real Journal Locate + canvas click`);

  // Close the card overlay cleanly (note: review cards' #continue returns to journal instead of closing).
  // Calling dismissOverlayIfOpen clicks .close -> dismiss(), which also triggers finish() on Act 4 card 10.
  await dismissOverlayIfOpen(page);
  await waitFrames(page, 1);

  // If the clicked card turned out to be a DIFFERENT undiscovered card blocking the ray,
  // check whether `cardId` itself is now discovered in the Journal; if not, retry once cleanly.
  const finishVisible = await page.evaluate(() => Boolean(document.getElementById('restart')));
  if (!finishVisible) {
    await page.click('#book');
    await page.waitForSelector('.sheet .row[data-id]');
    const afterText = await page.locator(`.sheet .row[data-id="${cardId}"]`).textContent();
    await dismissOverlayIfOpen(page);
    if (afterText && afterText.includes('Locate')) {
      console.log(`[route] ${cardId} was occluded by another new card (${fields.en}); re-locating ${cardId}`);
      return discoverCardViaJournalLocate(page, cardId, depth + 1);
    }
  }

  return fields;
}

async function runFullRoute(page, cardsPerAct, alreadyInAct1 = false) {
  if (!alreadyInAct1) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForActReady(page, 1);
  }

  const discovered = [];
  const toggleVisibilityByAct = {};
  const labelText = `${cardsPerAct * 4}-card`;

  for (let act = 1; act <= 4; act++) {
    // Check #bk02-toggle visibility: MUST be visible in Act 1, hidden in Acts 2-4
    const st = await page.evaluate(() => window.__bk02Proxy.getState());
    toggleVisibilityByAct[act] = {
      active: st.active,
      buttonExists: st.buttonExists,
      buttonVisible: st.buttonVisible
    };
    if (act === 1) {
      assert.equal(st.active, true, `[${labelText}] BK-02 proxy must be active in Act 1`);
      assert.equal(st.buttonVisible, true, `[${labelText}] #bk02-toggle must be visible in Act 1`);
    } else {
      assert.equal(st.active, false, `[${labelText}] BK-02 proxy must be inactive in Act ${act}`);
      assert.equal(st.buttonVisible, false, `[${labelText}] #bk02-toggle must be hidden in Act ${act}`);
    }

    // Grab the ordered card IDs for this act straight from the Journal DOM
    await page.click('#book');
    await page.waitForSelector('.sheet .row[data-id]');
    const actIds = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.sheet .row[data-id]')).map((el) => el.getAttribute('data-id'))
    );
    assert.equal(actIds.length, 10, `Act ${act} journal should list 10 cards`);
    await dismissOverlayIfOpen(page);

    const targets = actIds.slice(0, cardsPerAct);
    for (const id of targets) {
      if (id === 'act1-ferry' && act === 1) {
        // Click pier directly via real pointer interaction (or Journal Locate if already found / out of view)
        const pt = await page.evaluate(() => window.__bk02Proxy.projectToScreen(0, 0.25, -4.0));
        if (pt && pt.inView) {
          await page.mouse.move(pt.x, pt.y);
          await page.mouse.click(pt.x, pt.y);
          await page.waitForTimeout(120);
        }
        const f = await readCardOverlayFields(page, id);
        if (f && f.en === 'ferry pier') {
          discovered.push({ ...f, act });
          await page.locator('#continue').click();
          await waitFrames(page, 1);
        } else {
          await dismissOverlayIfOpen(page);
          const f2 = await discoverCardViaJournalLocate(page, id);
          discovered.push({ ...f2, act });
        }
      } else {
        const f = await discoverCardViaJournalLocate(page, id);
        discovered.push({ ...f, act });
      }
    }

    const scoreAfterAct = await readScoreText(page);
    console.log(`[route:${labelText}] Act ${act} done, score=${scoreAfterAct}`);
    assert.equal(scoreAfterAct, `${cardsPerAct}/10`, `[${labelText}] Act ${act} score should be ${cardsPerAct}/10`);

    if (act === 4 && cardsPerAct === 10) {
      await page.waitForSelector('#restart', { timeout: 20000 });
    } else {
      await page.waitForSelector('#next:not([hidden])', { timeout: 15000 });
      await page.click('#next');
      if (act < 4) {
        await waitForActReady(page, act + 1);
      } else {
        await page.waitForSelector('#restart', { timeout: 20000 });
      }
    }
  }

  const endSummary = await page.evaluate(() => document.getElementById('curtain')?.innerText || '');
  const expectedTotal = cardsPerAct * 4;
  assert.ok(
    endSummary.includes(`${expectedTotal} / 40 found`),
    `[${labelText}] Finish screen should show "${expectedTotal} / 40 found", got: ${endSummary}`
  );

  // Test Restart cleanly returns to Act 1 with single #bk02-toggle and no stale refs
  await page.click('#restart');
  await waitForActReady(page, 1);
  const afterRestart = await page.evaluate(() => ({
    state: window.__bk02Proxy.getState(),
    toggleCountInDom: document.querySelectorAll('#bk02-toggle').length,
    score: document.getElementById('score')?.textContent
  }));
  assert.equal(afterRestart.toggleCountInDom, 1, 'Restart must not duplicate #bk02-toggle');
  assert.equal(afterRestart.state.active, true, 'Restart must reactivate BK-02 proxy in Act 1');
  assert.equal(afterRestart.state.buttonVisible, true, 'Restart must show #bk02-toggle in Act 1');
  assert.equal(afterRestart.state.hasOccluder, false, 'Restart must have no stale occluder');
  assert.equal(afterRestart.score, '0/10', 'Restart must reset Act 1 score to 0/10');

  return {
    route: labelText,
    expectedTotal,
    discoveredCount: discovered.length,
    endSummary: endSummary.replace(/\s+/g, ' ').trim(),
    toggleVisibilityByAct,
    afterRestart,
    cards: discovered
  };
}

function compareAgainstBk01(cards40, ferryWorld) {
  if (!fs.existsSync(BK01_BASELINE_PATH)) {
    return {
      available: false,
      baselinePath: path.relative(repoRoot, BK01_BASELINE_PATH),
      reason: 'BK-01 inventory-40-cards.json not yet landed on bundle-a-agy (Phase 1 prep)'
    };
  }

  const raw = JSON.parse(fs.readFileSync(BK01_BASELINE_PATH, 'utf8'));
  const baseList = Array.isArray(raw) ? raw : (raw.cards || raw.inventory || []);
  const byId = new Map();
  for (const entry of baseList) {
    if (entry && entry.id) byId.set(entry.id, entry);
  }

  // Exact DOM field mapping against docs/bangka-3d/bk01/inventory-40-cards.json
  const fieldPairs = [
    ['act', 'act'],
    ['en', 'en'],
    ['pos', 'pos'],
    ['ja', 'ja'],
    ['zh', 'zh'],
    ['def_en', 'def_en'],
    ['def_zh', 'def_zh'],
    ['noteLabel', 'note_heading'],
    ['note', 'dom_note_body']
  ];
  const mismatches = [];
  let other39Match = true;
  let ferryComparison = null;
  let ferryWorldMatchesBk01 = null;
  const overrideIds = [];

  for (const card of cards40) {
    const base = byId.get(card.id);
    if (!base) {
      mismatches.push({ id: card.id, error: 'Missing in BK-01 baseline' });
      if (card.id !== 'act1-ferry') other39Match = false;
      continue;
    }
    if (base.historical_override) {
      overrideIds.push(card.id);
    }
    const diffs = {};
    for (const [bk02Key, bk01Key] of fieldPairs) {
      if (base[bk01Key] === undefined) continue;
      const a = String(card[bk02Key] ?? '').trim();
      const b = String(base[bk01Key] ?? '').trim();
      if (a !== b) {
        diffs[bk01Key] = { bk02: a, bk01: b };
      }
    }
    if (card.id === 'act1-ferry') {
      if (Array.isArray(base.landmarkWorld) && ferryWorld) {
        const dx = Math.abs(ferryWorld.x - base.landmarkWorld[0]);
        const dy = Math.abs(ferryWorld.y - base.landmarkWorld[1]);
        const dz = Math.abs(ferryWorld.z - base.landmarkWorld[2]);
        ferryWorldMatchesBk01 = dx < 0.01 && dy < 0.01 && dz < 0.01;
        if (!ferryWorldMatchesBk01) {
          diffs.landmarkWorld = { bk02: [ferryWorld.x, ferryWorld.y, ferryWorld.z], bk01: base.landmarkWorld };
        }
      }
      ferryComparison = {
        id: card.id,
        matched: Object.keys(diffs).length === 0,
        landmarkWorldMatchesBk01: ferryWorldMatchesBk01,
        diffs
      };
    }
    if (Object.keys(diffs).length > 0) {
      mismatches.push({ id: card.id, diffs });
      if (card.id !== 'act1-ferry') other39Match = false;
    }
  }

  // Check for IDs in BK-01 missing from BK-02
  const bk02Ids = new Set(cards40.map((c) => c.id));
  for (const [id] of byId) {
    if (!bk02Ids.has(id)) {
      mismatches.push({ id, error: 'Missing in BK-02 run' });
      if (id !== 'act1-ferry') other39Match = false;
    }
  }

  return {
    available: true,
    baselinePath: path.relative(repoRoot, BK01_BASELINE_PATH),
    baselineCount: baseList.length,
    bk02Count: cards40.length,
    comparedFields: fieldPairs.map(([, k]) => k).concat(['landmarkWorld (act1-ferry)']),
    overrideIds,
    other39Match,
    ferryWorldMatchesBk01,
    allMatch: mismatches.length === 0 && baseList.length === 40 && cards40.length === 40,
    ferryComparison,
    mismatches
  };
}

function buildReadme(result, env) {
  const parityLine = result.parity.available
    ? `已比對 BK-01 基線（${result.parity.baselinePath}）：40 張全數一致 = ${result.parity.allMatch}，其餘 39 張一致 = ${result.parity.other39Match}，\`act1-ferry\` 世界座標一致 = ${result.parity.ferryWorldMatchesBk01}，史實補充覆蓋 = ${JSON.stringify(result.parity.overrideIds)}，差異數 = ${result.parity.mismatches.length}`
    : `尚未比對（Phase 1 預備）：${result.parity.reason}`;

  return `# BK-02 渡口雙外觀互動代理驗證紀錄

## 任務與版本
- 工單：BK-02（\`docs/bangka-3d/issues/02-binding.md\`）
- 分支：\`${env.branch}\`
- 受測 SHA：\`${env.gitSha}\`
- 執行模式：${result.mode}
- 建置入口：\`dist/bk02-ferry.html\`（原文保留 \`index.html\` 場景主體，僅於 \`loadThree()\` 前插入 \`../src/bk02/ferry-proxy.js\`）

## 測試環境
- Node.js：\`${env.nodeVersion}\`
- Playwright：\`${env.playwrightVersion}\`
- Chrome：\`${env.chromePath}\`（SwiftShader WebGL）
- 視窗尺寸：\`${env.viewport.width}×${env.viewport.height}\`
- Three.js：r160（本機 \`vendor/three-0.160.0/three.min.js\` 攔截替代 CDN）
- 真機驗證：**待驗**（本次為桌面無頭 Chrome / SwiftShader 軟體 WebGL，未取得實體手機證據）

## 重跑步驟
\`\`\`bash
node scripts/build-bk02.mjs
node tests/bk02/verify-bk02.mjs
node tests/bk02/verify-bk02.mjs --check
\`\`\`

## 驗收結果摘要
| 項目 | 狀態 | 證據與數值 |
|---|---|---|
| 單一渡口 ID（\`act1-ferry\`） | ${result.checks.canonicalBinding ? '通過' : '失敗'} | 實體、\`proxyHitMesh\`、地環、徽記與 Journal \`Locate\` 均指向同一處（\`legacy\` / \`proxy-alt\` 一致） |
| 切換鈕尺寸與顯示範圍 | ${result.checks.toggleButton ? '通過' : '失敗'} | \`#bk02-toggle\` 尺寸 \`${result.binding.buttonRect.width}×${result.binding.buttonRect.height}\` CSS px（≥44×44）；Act 1 顯示、Act 2–4 隱藏 |
| 雙外觀像素差異 | ${result.checks.pixelDiff ? '通過' : '失敗'} | 差異像素 \`${result.pixelDiff.diffPixels}/${result.pixelDiff.totalPixels}\`（${(result.pixelDiff.diffRatio * 100).toFixed(2)}%） |
| 棧道護欄與前後端可行走 | ${result.checks.walkGuardrails ? '通過' : '失敗'} | \`legacy\` 最大 \`|x|=${result.walk.legacy.maxAbsXOnPier}\`、最遠 \`z=${result.walk.legacy.atEnd.z}\`；\`proxy-alt\` 最大 \`|x|=${result.walk.proxyAlt.maxAbsXOnPier}\`、最遠 \`z=${result.walk.proxyAlt.atEnd.z}\` |
| 遮擋物阻斷取卡 | ${result.checks.occlusion ? '通過' : '失敗'} | 掛載遮擋物後點擊渡口維持 \`0/10\`；移除後點擊開啟 \`act1-ferry\`（\`1/10\`） |
| 來回切換重複點擊僅計一次 | ${result.checks.scoreIdempotency ? '通過' : '失敗'} | \`legacy\` → \`proxy-alt\` → \`legacy\` 重複點擊後分數維持 \`1/10\` |
| 完整 40 張詞卡路線 | ${result.checks.route40 ? '通過' : '失敗'} | \`${result.routes.route40.endSummary}\` |
| 完整 24 張詞卡路線 | ${result.checks.route24 ? '通過' : '失敗'} | \`${result.routes.route24.endSummary}\` |
| 重新開始（Restart）清理 | ${result.checks.restartClean ? '通過' : '失敗'} | Restart 後僅 1 顆 \`#bk02-toggle\`、無殘留遮擋物、分數歸零 |
| 與 BK-01 基線對照 | ${result.parity.available ? (result.parity.allMatch ? '通過' : '失敗') : '待驗'} | ${parityLine} |
| 真機觸控與效能 | 待驗 | 無實體手機裝置，依規範標示待驗 |

## 附檔
- \`bk02-legacy.png\`：舊渡口外觀（Act 1 開場視角）
- \`bk02-proxy-alt.png\`：替身渡口外觀（檜木／石板甲板、青綠路緣、黃銅纜柱與末端燈籠門架）
- \`bk02-occluded.png\`：掛載測試遮擋物阻斷點擊之畫面
- \`bk02-pier-end.png\`：替身渡口棧道末端視角
- \`result.json\`：結構化驗證結果
- \`environment.json\`：執行環境與版本紀錄
- \`parity-vs-bk01.json\`：與 BK-01 四十張詞卡基線比對紀錄
`;
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  ensureBuild();

  const { server, baseUrl } = await startStaticServer(repoRoot);
  const consoleErrors = [];
  const pageErrors = [];
  let browser;

  try {
    browser = await chromium.launch({
      headless: true,
      executablePath: CHROME_PATH,
      args: CHROME_ARGS
    });

    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1
    });
    const page = await context.newPage();

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (
        url.includes('cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js') ||
        url.includes('cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js')
      ) {
        return route.fulfill({
          status: 200,
          contentType: 'application/javascript; charset=utf-8',
          body: fs.readFileSync(EXPECTED_THREE_JS)
        });
      }
      if (url.startsWith(baseUrl)) {
        return route.continue();
      }
      return route.abort();
    });

    await page.goto(`${baseUrl}/dist/bk02-ferry.html`, { waitUntil: 'domcontentloaded' });
    await waitForActReady(page, 1);

    // 1. Canonical binding & toggle button check (legacy & proxy-alt) — zero extra reloads!
    console.log('[bk02] Act 1 loaded, checking canonical binding...');
    const stateLegacy = await page.evaluate(() => window.__bk02Proxy.getState());
    const bindLegacy = await page.evaluate(() => window.__bk02Proxy.getCanonicalBinding());

    assert.equal(stateLegacy.hooksInstalled, true, 'Three.js hooks must be installed before start()');
    assert.equal(stateLegacy.active, true, 'BK-02 proxy must be active in Act 1');
    assert.equal(stateLegacy.mode, 'legacy', 'Initial mode must be legacy');
    assert.equal(stateLegacy.id, 'act1-ferry', 'Canonical ID must be act1-ferry');
    assert.equal(stateLegacy.legacyVisible, true, 'legacyFerryMesh must be visible in legacy mode');
    assert.equal(stateLegacy.altVisible, false, 'altFerryGroup must be hidden in legacy mode');
    assert.equal(stateLegacy.proxyVisible, false, 'proxyHitMesh must stay invisible');
    assert.equal(stateLegacy.buttonVisible, true, '#bk02-toggle must be visible in Act 1');
    assert.ok(stateLegacy.buttonRect.width >= 44 && stateLegacy.buttonRect.height >= 44, '#bk02-toggle must be >= 44x44 CSS px');
    assert.equal(await page.locator('#bk02-toggle').textContent(), '外觀：舊渡口');
    assert.equal(bindLegacy.legacyItemMatchesCanonical, true);
    assert.equal(bindLegacy.proxyItemMatchesCanonical, true);

    // Save spawn-matched legacy screenshot
    const spawnLegacyPng = await page.screenshot({ path: path.join(outDir, 'bk02-legacy.png') });

    // Toggle to proxy-alt via real HUD button click at exact same spawn camera
    await page.click('#bk02-toggle');
    await waitFrames(page, 2);
    const stateAlt = await page.evaluate(() => window.__bk02Proxy.getState());
    const bindAlt = await page.evaluate(() => window.__bk02Proxy.getCanonicalBinding());
    assert.equal(stateAlt.mode, 'proxy-alt');
    assert.equal(stateAlt.legacyVisible, false);
    assert.equal(stateAlt.altVisible, true);
    assert.equal(stateAlt.proxyVisible, false);
    assert.equal(await page.locator('#bk02-toggle').textContent(), '外觀：替身渡口');

    // Verify canonical coordinates match across both appearances (allowing tiny badge bob on y)
    assert.equal(bindAlt.id, bindLegacy.id);
    assert.deepEqual(bindAlt.loc, bindLegacy.loc);
    assert.deepEqual(bindAlt.world, bindLegacy.world);
    assert.deepEqual(bindAlt.ringPos, bindLegacy.ringPos);
    assert.equal(bindAlt.badgePos.x, bindLegacy.badgePos.x);
    assert.equal(bindAlt.badgePos.z, bindLegacy.badgePos.z);
    assert.ok(Math.abs(bindAlt.badgePos.y - bindLegacy.badgePos.y) < 0.2);

    // Save spawn-matched proxy-alt screenshot and compute pixel diff
    const spawnAltPng = await page.screenshot({ path: path.join(outDir, 'bk02-proxy-alt.png') });
    const pixelDiff = await computePngPixelDiff(page, spawnLegacyPng, spawnAltPng);
    console.log(`[bk02] pixelDiff=${pixelDiff.diffPixels}/${pixelDiff.totalPixels}`);
    assert.ok(pixelDiff.diffPixels > 1000, `Expected significant visual diff between legacy and proxy-alt, got ${JSON.stringify(pixelDiff)}`);

    // 1b. Journal Locate check while act1-ferry is STILL undiscovered (both proxy-alt and legacy)
    await page.click('#book');
    await page.locator('.sheet .row[data-id="act1-ferry"]').click();
    await waitFrames(page, 2);
    const locateAltCam = await page.evaluate(() => window.__bk02Proxy.getCameraState());

    await page.click('#bk02-toggle');
    await waitFrames(page, 2);
    await page.click('#book');
    await page.locator('.sheet .row[data-id="act1-ferry"]').click();
    await waitFrames(page, 2);
    const locateLegacyCam = await page.evaluate(() => window.__bk02Proxy.getCameraState());
    assert.ok(
      Math.abs(locateAltCam.rotation.x - locateLegacyCam.rotation.x) < 0.03 &&
        Math.abs(locateAltCam.rotation.y - locateLegacyCam.rotation.y) < 0.01,
      `Journal Locate must point to the exact same pier direction in both modes: alt=${JSON.stringify(locateAltCam.rotation)} legacy=${JSON.stringify(locateLegacyCam.rotation)}`
    );

    // 2. Occlusion test (still at spawn 0/10 in legacy mode)
    assert.equal(await readScoreText(page), '0/10');
    await page.evaluate(() => window.__bk02Proxy.mountTestOccluder());
    await waitFrames(page, 2);
    await page.screenshot({ path: path.join(outDir, 'bk02-occluded.png') });

    // Click pier screen position while occluded -> MUST NOT open card
    await clickPierPoint(page, -4.0, 0.25);
    const occludedOverlayHidden = await page.evaluate(() => document.getElementById('overlay').hidden);
    const occludedState = await page.evaluate(() => window.__bk02Proxy.getState());
    assert.equal(occludedOverlayHidden, true, 'Card MUST NOT open when pier is occluded');
    assert.equal(occludedState.lastRaycastHadOccluder, true, 'Occluder MUST participate in real raycast candidate list');
    assert.equal(await readScoreText(page), '0/10', 'Score must remain 0/10 while occluded');

    // Clear occluder -> click pier -> MUST open act1-ferry card (1/10)
    await page.evaluate(() => window.__bk02Proxy.clearTestOccluder());
    await waitFrames(page, 2);
    await clickPierPoint(page, -4.0, 0.25);
    const ferryCard = await readCardOverlayFields(page, 'act1-ferry');
    assert.ok(ferryCard && ferryCard.en === 'ferry pier', `Expected ferry pier card after clearing occluder, got ${JSON.stringify(ferryCard)}`);
    assert.equal(await readScoreText(page), '1/10', 'Score must become 1/10 after clicking unoccluded pier');
    const postClickState = await page.evaluate(() => window.__bk02Proxy.getState());
    assert.equal(postClickState.lastRaycastSubstituted, true, 'Raycaster must substitute proxyHitMesh for legacyFerryMesh');
    await page.locator('#continue').click();
    await waitFrames(page, 1);

    // 3. Toggle legacy -> proxy-alt -> legacy and re-click pier -> score MUST stay 1/10
    await page.click('#bk02-toggle');
    await waitFrames(page, 2);
    await clickPierPoint(page, -4.0, 0.25);
    const reclickAlt = await readCardOverlayFields(page, 'act1-ferry');
    assert.ok(reclickAlt && reclickAlt.en === 'ferry pier', 'Re-clicking pier in proxy-alt should open act1-ferry field notes');
    assert.equal(await readScoreText(page), '1/10', 'Score must increment once only (stay 1/10 in proxy-alt)');
    await page.locator('#continue').click();
    await waitFrames(page, 1);

    await page.click('#bk02-toggle');
    await waitFrames(page, 2);
    await clickPierPoint(page, -4.0, 0.25);
    const reclickLegacy = await readCardOverlayFields(page, 'act1-ferry');
    assert.ok(reclickLegacy && reclickLegacy.en === 'ferry pier', 'Re-clicking pier in legacy should open act1-ferry field notes');
    assert.equal(await readScoreText(page), '1/10', 'Score must increment once only (stay 1/10 back in legacy)');
    await page.locator('#continue').click();
    await waitFrames(page, 1);

    // 4. Walk & side guardrail test in BOTH appearances (continuous session, zero extra reloads!)
    console.log('[bk02] Starting walk tests...');
    const walkLegacy = await runWalkTestForMode(page, 'legacy', false);
    const walkProxyAlt = await runWalkTestForMode(page, 'proxy-alt', true);

    // 5. Full 40-card and 24-card routes through website entry
    // Step cleanly back onto the open riverbank beach (clear of the banyan trunk) before Act 1 discovery.
    console.log('[bk02] Walking back to open beach (z >= 7.0) before 40-card route...');
    await holdKeyUntil(page, ['ShiftLeft', 'KeyS'], (p) => p.z >= 7.0, 45000);
    console.log('[bk02] Starting 40-card route...');
    const route40 = await runFullRoute(page, 10, true);
    console.log('[bk02] Starting 24-card route...');
    const route24 = await runFullRoute(page, 6, true);

    // 6. Parity vs BK-01 baseline (when available)
    const parity = compareAgainstBk01(route40.cards, bindLegacy.world);

    // Verify no uncaught page errors or unexpected console errors
    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join(' | ')}`);
    assert.equal(consoleErrors.length, 0, `Unexpected console errors: ${consoleErrors.join(' | ')}`);

    const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
    const env = {
      ticket: 'BK-02',
      branch: getGitBranch(),
      gitSha: getGitSha(),
      nodeVersion: process.version,
      playwrightVersion: pkg.devDependencies?.playwright || 'unknown',
      threeVersion: pkg.devDependencies?.three || '0.160.0',
      chromePath: CHROME_PATH,
      chromeArgs: CHROME_ARGS,
      viewport: { width: 1280, height: 720 },
      physicalDeviceTested: false,
      physicalDeviceStatus: 'pending'
    };

    const result = {
      ticket: 'BK-02',
      mode: checkMode ? 'check' : 'record',
      timestamp: new Date().toISOString(),
      pass: true,
      checks: {
        canonicalBinding: true,
        toggleButton: true,
        pixelDiff: true,
        walkGuardrails: true,
        occlusion: true,
        scoreIdempotency: true,
        route40: true,
        route24: true,
        restartClean: true,
        bk01Parity: parity.available ? parity.allMatch : 'pending'
      },
      binding: {
        legacy: bindLegacy,
        proxyAlt: bindAlt,
        locateLegacyCam,
        locateAltCam,
        buttonRect: stateLegacy.buttonRect
      },
      pixelDiff,
      occlusion: {
        occludedOverlayHidden,
        occludedScore: '0/10',
        clearedScore: '1/10',
        lastRaycastHadOccluder: occludedState.lastRaycastHadOccluder,
        lastRaycastSubstituted: postClickState.lastRaycastSubstituted
      },
      walk: {
        legacy: walkLegacy,
        proxyAlt: walkProxyAlt
      },
      routes: {
        route40: {
          expectedTotal: route40.expectedTotal,
          discoveredCount: route40.discoveredCount,
          endSummary: route40.endSummary,
          toggleVisibilityByAct: route40.toggleVisibilityByAct,
          afterRestart: route40.afterRestart
        },
        route24: {
          expectedTotal: route24.expectedTotal,
          discoveredCount: route24.discoveredCount,
          endSummary: route24.endSummary,
          toggleVisibilityByAct: route24.toggleVisibilityByAct,
          afterRestart: route24.afterRestart
        }
      },
      parity,
      consoleErrors,
      pageErrors
    };

    fs.writeFileSync(path.join(outDir, 'environment.json'), JSON.stringify(env, null, 2) + '\n');
    fs.writeFileSync(path.join(outDir, 'parity-vs-bk01.json'), JSON.stringify(parity, null, 2) + '\n');
    fs.writeFileSync(path.join(outDir, 'result.json'), JSON.stringify(result, null, 2) + '\n');
    fs.writeFileSync(path.join(outDir, 'README.md'), buildReadme(result, env));

    if (parity.available && !parity.allMatch) {
      throw new Error(`BK-01 parity check failed: ${JSON.stringify(parity.mismatches)}`);
    }

    console.log(
      JSON.stringify({
        status: 'PASS',
        mode: checkMode ? 'check' : 'record',
        outDir,
        pixelDiffPixels: pixelDiff.diffPixels,
        walkLegacyMaxAbsX: walkLegacy.maxAbsXOnPier,
        walkAltMaxAbsX: walkProxyAlt.maxAbsXOnPier,
        route40: route40.endSummary,
        route24: route24.endSummary,
        bk01Parity: parity.available ? (parity.allMatch ? 'PASS' : 'FAIL') : 'PENDING'
      })
    );
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.close();
  }
}

main().catch((err) => {
  console.error('BK-02 VERIFY FAILED:', err);
  process.exit(1);
});
