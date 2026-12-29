import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const VIEWS_DIR = process.env.BUNDLE_E_VIEWS_DIR || path.join(REPO_ROOT, 'docs/bangka-3d/shelters/views');
const CHROME_PATH =
  process.env.CHROME_PATH ||
  '/opt/ms-playwright/chromium-1255/chrome-linux64/chrome';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.css': 'text/css; charset=utf-8',
};

async function startStaticServer(rootDir) {
  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let relPath = decodeURIComponent(reqUrl.pathname);
      if (relPath.endsWith('/')) relPath += 'index.html';
      const absPath = path.resolve(rootDir, `.${relPath}`);
      if (!absPath.startsWith(rootDir)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      const stat = await fs.stat(absPath);
      const target = stat.isDirectory() ? path.join(absPath, 'index.html') : absPath;
      const data = await fs.readFile(target);
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(data);
    } catch (err) {
      res.writeHead(err.code === 'ENOENT' ? 404 : 500);
      res.end(err.message);
    }
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  return {
    server,
    origin: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function attachNetworkAndErrorGuards(page, origin) {
  const pageErrors = [];
  const failedRequests = [];
  const externalRequests = [];

  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('requestfailed', (req) => {
    failedRequests.push({
      url: req.url(),
      reason: req.failure()?.errorText || 'failed',
    });
  });
  page.on('response', (res) => {
    const url = res.url();
    if (
      !url.startsWith('data:') &&
      !url.startsWith(origin) &&
      !url.startsWith(`blob:${origin}/`)
    ) {
      externalRequests.push(url);
    }
    if (res.status() >= 400) {
      failedRequests.push({ url, status: res.status() });
    }
  });

  return { pageErrors, failedRequests, externalRequests };
}

async function waitForPreviewReady(page) {
  await page.waitForFunction(() => Boolean(window.__bundleEPreview?.ready), {
    timeout: 20000,
  });
  return page.evaluate(() => window.__bundleEPreview.ready);
}

async function setCameraLocal(page, targetId, localPos, localLookAt, fov = 50) {
  return page.evaluate(
    ({ id, lp, ll, f }) => {
      const api = window.__bundleEPreview;
      const pos = api.localToWorld(id, lp[0], lp[1], lp[2]);
      const lookAt = api.localToWorld(id, ll[0], ll[1], ll[2]);
      api.setCamera({ pos, lookAt, fov: f });
      return { pos, lookAt };
    },
    { id: targetId, lp: localPos, ll: localLookAt, f: fov },
  );
}

async function clickTargetAndVerify(page, targetId, expectedEn, expectedZh, expectedScoreText) {
  const pt = await page.evaluate((id) => {
    const api = window.__bundleEPreview;
    const localCandidates =
      id === 'act1-thatched-hut'
        ? [
            [-1.5, 1.4, 2.0],
            [1.5, 1.4, 2.0],
            [0, 3.2, 1.5],
          ]
        : [
            [0, 3.4, 1.5],
            [-2.45, 1.4, 1.85],
            [2.45, 1.4, 1.85],
            [0, 1.3, -1.8],
          ];
    return api.findScreenPointForTarget(id, localCandidates);
  }, targetId);

  assert.ok(pt && pt.visible, `Could not find visible clickable screen point for ${targetId}`);
  await page.mouse.click(pt.x, pt.y);
  await page.waitForSelector('#card-modal:not([hidden])', { timeout: 5000 });

  const cardText = await page.evaluate(() => ({
    title: document.getElementById('card-title').textContent,
    zh: document.getElementById('card-zh').textContent,
    score: document.getElementById('score').textContent,
    state: window.__bundleEPreview.getState(),
  }));

  assert.ok(
    cardText.title.includes(expectedEn),
    `Expected card title to include "${expectedEn}", got "${cardText.title}"`,
  );
  assert.equal(cardText.zh, expectedZh, `Expected ZH "${expectedZh}", got "${cardText.zh}"`);
  assert.equal(
    cardText.score,
    expectedScoreText,
    `Expected score "${expectedScoreText}", got "${cardText.score}"`,
  );

  await page.click('#card-close');
  await page.waitForSelector('#card-modal', { state: 'hidden', timeout: 5000 });
  return { clicked: [Math.round(pt.x), Math.round(pt.y)], score: cardText.score };
}

async function main() {
  await fs.mkdir(VIEWS_DIR, { recursive: true });
  const srv = await startStaticServer(REPO_ROOT);
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });

  const screenshots = {};
  const summary = {
    ticket: 'BK-11 (#12)',
    status: 'PENDING',
    origin: srv.origin,
    screenshots,
    collisionChecks: {},
    scoringChecks: {},
    modes: {},
    disposal: null,
    network: {},
  };

  try {
    // 1. Act 1 Opening Check at 1280x720 (focus=all, mode=high)
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      const guards = attachNetworkAndErrorGuards(page, srv.origin);

      await page.goto(`${srv.origin}/preview/bundle-e/?mode=high&focus=all`, {
        waitUntil: 'networkidle',
      });
      const initialState = await waitForPreviewReady(page);
      await page.evaluate(() => window.__bundleEPreview.setAct1Opening('wide'));
      await page.waitForTimeout(150);

      const openingPath = path.join(VIEWS_DIR, 'act1-opening-check.jpg');
      await page.screenshot({ path: openingPath, type: 'jpeg', quality: 88 });
      const st = await fs.stat(openingPath);
      screenshots['act1-opening-check.jpg'] = st.size;

      // Verify pier and sailboat project cleanly inside viewport and are not occluded by shelters
      const openingVisibility = await page.evaluate(() => {
        const api = window.__bundleEPreview;
        const pierPt = api.projectWorld(0, 0.12, -8.0);
        const boatPt = api.projectWorld(9.9, 4.2, -16.2);
        return {
          pier: { visible: pierPt.visible, pick: api.pickAt(pierPt.x, pierPt.y) },
          sailboat: { visible: boatPt.visible, pick: api.pickAt(boatPt.x, boatPt.y) },
          stats: api.getRendererStats(),
        };
      });
      assert.equal(openingVisibility.pier.visible, true, 'Pier must be visible in Act 1 opening');
      assert.equal(openingVisibility.pier.pick.firstObjectRole, 'pier', 'Pier must not be occluded');
      assert.equal(openingVisibility.sailboat.visible, true, 'Sailboat must be visible in Act 1 opening');
      assert.equal(
        openingVisibility.sailboat.pick.firstObjectRole,
        'sailboat',
        'Sailboat must not be occluded by shelters',
      );
      summary.openingCheck = {
        pierRole: openingVisibility.pier.pick.firstObjectRole,
        sailboatRole: openingVisibility.sailboat.pick.firstObjectRole,
        stats: openingVisibility.stats,
        loadedAssets: Object.keys(initialState.assets).length,
      };

      assert.deepEqual(guards.pageErrors, [], `Page errors on opening: ${guards.pageErrors}`);
      assert.deepEqual(guards.failedRequests, [], `Failed requests on opening: ${JSON.stringify(guards.failedRequests)}`);
      assert.deepEqual(guards.externalRequests, [], `External requests forbidden: ${guards.externalRequests}`);
      await context.close();
    }

    // 2. Main BK-11 High Mode verification: beauty shots, collision walk checks, scoring, background non-scoring, review, disposal
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      const guards = attachNetworkAndErrorGuards(page, srv.origin);

      await page.goto(`${srv.origin}/preview/bundle-e/?mode=high&focus=bk11`, {
        waitUntil: 'networkidle',
      });
      const readyState = await waitForPreviewReady(page);
      summary.modes.high = {
        hutTriangles: readyState.assets['act1-thatched-hut'].triangles,
        shedTriangles: readyState.assets['act1-straw-shed'].triangles,
        hutMaterials: readyState.assets['act1-thatched-hut'].materials,
        shedMaterials: readyState.assets['act1-straw-shed'].materials,
        stats: readyState.stats,
      };
      assert.equal(readyState.hudScoreText, '0/2 found');

      // --- Hut views (front, side, close) ---
      await setCameraLocal(page, 'act1-thatched-hut', [-1.9, 2.25, 7.6], [0, 1.85, 0], 48);
      await page.waitForTimeout(120);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'hut-front.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['hut-front.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'hut-front.jpg'))).size;

      await setCameraLocal(page, 'act1-thatched-hut', [8.0, 2.2, 1.8], [0, 1.8, 0], 48);
      await page.waitForTimeout(120);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'hut-side.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['hut-side.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'hut-side.jpg'))).size;

      await setCameraLocal(page, 'act1-thatched-hut', [1.45, 1.45, 4.35], [-0.15, 1.25, 1.4], 46);
      await page.waitForTimeout(120);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'hut-close.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['hut-close.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'hut-close.jpg'))).size;

      // --- Shed views (front, side, close) ---
      await setCameraLocal(page, 'act1-straw-shed', [-2.2, 2.35, 7.6], [0, 1.85, 0], 48);
      await page.waitForTimeout(120);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'shed-front.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['shed-front.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'shed-front.jpg'))).size;

      await setCameraLocal(page, 'act1-straw-shed', [-7.9, 2.1, 2.0], [0, 1.8, 0], 48);
      await page.waitForTimeout(120);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'shed-side.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['shed-side.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'shed-side.jpg'))).size;

      await setCameraLocal(page, 'act1-straw-shed', [-1.2, 1.55, 4.2], [0.55, 1.25, -0.4], 50);
      await page.waitForTimeout(120);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'shed-close.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['shed-close.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'shed-close.jpg'))).size;

      // --- Collision & Doorway Walk Checks ---
      const collisionResults = await page.evaluate(() => {
        const api = window.__bundleEPreview;
        const manifest = api.getManifests().shelters;
        const doorway = manifest?.variants?.['thatched-hut']?.doorway;

        const hutDoorwayPath = api.walkCheck('act1-thatched-hut', [
          [0, 3.0],
          [0, 2.2],
          [0, 1.85],
          [0, 1.0],
          [0, 0.0],
        ]);
        const hutSolidWalls = api.walkCheck('act1-thatched-hut', [
          [0, -1.85],    // back-wall
          [-2.45, 0],    // left-wall
          [2.45, 0],     // right-wall
          [-1.6, 1.85],  // front-wall-left
          [1.6, 1.85],   // front-wall-right
        ]);

        const shedOpenPath = api.walkCheck('act1-straw-shed', [
          [0, 3.0],
          [0, 1.8],
          [0, 0.9],
          [0, 0.0],
          [0, -0.8],
          [-0.9, 0.4],
          [0.9, 0.4],
        ]);
        const shedSolidParts = api.walkCheck('act1-straw-shed', [
          [0, -1.85],    // back-screen
          [2.05, 0.0],   // side-workbench
          [-2.45, 1.85], // post-front-left
          [2.45, 1.85],  // post-front-right
        ]);

        return { doorway, hutDoorwayPath, hutSolidWalls, shedOpenPath, shedSolidParts };
      });

      assert.ok(
        collisionResults.doorway && collisionResults.doorway.width >= 1.2,
        `Hut doorway width must be >= 1.20 m, got ${collisionResults.doorway?.width}`,
      );
      assert.ok(
        collisionResults.hutDoorwayPath.every((p) => p.blocked === false && p.blockedAll === false),
        `Hut doorway walk path must be clear: ${JSON.stringify(collisionResults.hutDoorwayPath)}`,
      );
      assert.ok(
        collisionResults.hutSolidWalls.every((p) => p.blocked === true),
        `Hut perimeter walls must block player: ${JSON.stringify(collisionResults.hutSolidWalls)}`,
      );
      assert.ok(
        collisionResults.shedOpenPath.every((p) => p.blocked === false && p.blockedAll === false),
        `Straw shed open interior must have ZERO invisible walls: ${JSON.stringify(collisionResults.shedOpenPath)}`,
      );
      assert.ok(
        collisionResults.shedSolidParts.every((p) => p.blocked === true),
        `Straw shed back screen/workbench/posts must block player: ${JSON.stringify(collisionResults.shedSolidParts)}`,
      );

      summary.collisionChecks = {
        hutDoorwayWidthM: collisionResults.doorway.width,
        hutDoorwayClearCount: collisionResults.hutDoorwayPath.length,
        hutWallsBlockedCount: collisionResults.hutSolidWalls.length,
        shedInteriorClearCount: collisionResults.shedOpenPath.length,
        shedSolidBlockedCount: collisionResults.shedSolidParts.length,
      };

      // --- Scoring & Review Checks ---
      // 1) Click act1-thatched-hut -> 1/2 found
      await setCameraLocal(page, 'act1-thatched-hut', [1.8, 2.2, 7.4], [0, 1.7, 0], 50);
      const hutClick = await clickTargetAndVerify(
        page,
        'act1-thatched-hut',
        'thatched hut',
        '茅草屋',
        '1/2 found',
      );

      // 2) Click act1-straw-shed -> 2/2 found
      await setCameraLocal(page, 'act1-straw-shed', [-1.8, 2.2, 7.4], [0, 1.7, 0], 50);
      const shedClick = await clickTargetAndVerify(
        page,
        'act1-straw-shed',
        'straw shed',
        '草寮',
        '2/2 found',
      );

      // 3) Click BOTH a background hut AND a background shed -> score unchanged, zero card opened!
      const bgResults = [];
      for (const bgId of ['act1-bg-shelter-1', 'act1-bg-shelter-2']) {
        await setCameraLocal(page, bgId, [1.8, 2.4, 7.8], [0, 1.8, 0], 50);
        await page.waitForTimeout(80);
        const bgPt = await page.evaluate((id) => {
          return window.__bundleEPreview.findScreenPointForTarget(id, [
            [0, 3.2, 1.5],
            [-1.5, 1.5, 2.0],
            [0, 1.5, -1.8],
          ]);
        }, bgId);
        assert.ok(bgPt && bgPt.visible, `Background shelter ${bgId} must be visible and ray-hittable`);
        assert.equal(bgPt.diagnostics.firstObjectRole, bgId);
        assert.equal(bgPt.diagnostics.hitId, null, `Background shelter ${bgId} must NOT pick an interactive card`);

        await page.mouse.click(bgPt.x, bgPt.y);
        await page.waitForTimeout(100);
        const afterBg = await page.evaluate(() => window.__bundleEPreview.getState());
        assert.equal(afterBg.modalOpen, false, `Clicking background ${bgId} must NOT open card modal`);
        assert.equal(afterBg.hudScoreText, '2/2 found', `Clicking background ${bgId} must NOT change score`);
        bgResults.push({
          id: bgId,
          firstObjectRole: bgPt.diagnostics.firstObjectRole,
          hitId: bgPt.diagnostics.hitId,
          modalOpen: afterBg.modalOpen,
          score: afterBg.hudScoreText,
        });
      }

      // 4) Reopen BOTH cards from journal review -> score stays unchanged (2/2 found)
      const reviewResults = [];
      for (const [id, expectedZh] of [
        ['act1-thatched-hut', '茅草屋'],
        ['act1-straw-shed', '草寮'],
      ]) {
        await page.click('#btn-journal');
        await page.waitForSelector('#journal-modal:not([hidden])', { timeout: 5000 });
        await page.click(`#journal-list button[data-card-id="${id}"]`);
        await page.waitForSelector('#card-modal:not([hidden])', { timeout: 5000 });
        const rev = await page.evaluate(() => ({
          zh: document.getElementById('card-zh').textContent,
          eyebrow: document.getElementById('card-eyebrow').textContent,
          score: document.getElementById('score').textContent,
          state: window.__bundleEPreview.getState(),
        }));
        assert.equal(rev.zh, expectedZh);
        assert.equal(rev.score, '2/2 found', 'Review must never increment score');
        assert.equal(rev.state.activeCardReview, true);
        reviewResults.push({ id, zh: rev.zh, score: rev.score });
        await page.click('#card-close');
        await page.waitForSelector('#card-modal', { state: 'hidden', timeout: 5000 });
      }

      summary.scoringChecks = {
        hutClick,
        shedClick,
        backgroundClicks: bgResults,
        reviewResults,
      };

      // --- Disposal Check ---
      const preDispose = await page.evaluate(() => window.__bundleEPreview.getRendererStats());
      assert.ok(preDispose.geometries > 0, 'Expected active GPU geometries before disposal');
      const postDispose = await page.evaluate(() => window.__bundleEPreview.disposeAll());
      assert.equal(postDispose.geometries, 0, `Expected 0 geometries after disposeAll(), got ${postDispose.geometries}`);
      assert.equal(postDispose.textures, 0, `Expected 0 textures after disposeAll(), got ${postDispose.textures}`);
      assert.equal(postDispose.drawCalls, 0, `Expected 0 drawCalls after disposeAll(), got ${postDispose.drawCalls}`);
      summary.disposal = { before: preDispose, after: postDispose };

      assert.deepEqual(guards.pageErrors, [], `Page errors on high mode: ${guards.pageErrors}`);
      assert.deepEqual(guards.failedRequests, [], `Failed requests on high mode: ${JSON.stringify(guards.failedRequests)}`);
      assert.deepEqual(guards.externalRequests, [], `External requests forbidden: ${guards.externalRequests}`);
      await context.close();
    }

    // 3. Low Mode (?mode=low&focus=bk11) screenshot + full discovery
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      const guards = attachNetworkAndErrorGuards(page, srv.origin);

      await page.goto(`${srv.origin}/preview/bundle-e/?mode=low&focus=bk11`, {
        waitUntil: 'networkidle',
      });
      const readyLow = await waitForPreviewReady(page);
      assert.ok(
        readyLow.assets['act1-thatched-hut'].triangles < summary.modes.high.hutTriangles,
        'Low LOD hut must have fewer triangles than high LOD',
      );
      assert.ok(
        readyLow.assets['act1-straw-shed'].triangles < summary.modes.high.shedTriangles,
        'Low LOD shed must have fewer triangles than high LOD',
      );

      // Frame both shelters cleanly in low mode
      await page.evaluate(() => {
        window.__bundleEPreview.setCamera({
          pos: [0, 3.6, 15.8],
          lookAt: [-0.3, 1.8, 1.2],
          fov: 68,
        });
      });
      await page.waitForTimeout(120);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'shelters-low.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['shelters-low.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'shelters-low.jpg'))).size;

      await setCameraLocal(page, 'act1-thatched-hut', [1.8, 2.2, 7.4], [0, 1.7, 0], 50);
      await clickTargetAndVerify(page, 'act1-thatched-hut', 'thatched hut', '茅草屋', '1/2 found');
      await setCameraLocal(page, 'act1-straw-shed', [-1.8, 2.2, 7.4], [0, 1.7, 0], 50);
      await clickTargetAndVerify(page, 'act1-straw-shed', 'straw shed', '草寮', '2/2 found');

      summary.modes.low = {
        hutTriangles: readyLow.assets['act1-thatched-hut'].triangles,
        shedTriangles: readyLow.assets['act1-straw-shed'].triangles,
        discovered: '2/2 found',
      };

      assert.deepEqual(guards.pageErrors, [], `Page errors on low mode: ${guards.pageErrors}`);
      assert.deepEqual(guards.failedRequests, [], `Failed requests on low mode: ${JSON.stringify(guards.failedRequests)}`);
      assert.deepEqual(guards.externalRequests, [], `External requests forbidden: ${guards.externalRequests}`);
      await context.close();
    }

    // 4. Simple Mode (?mode=simple&focus=bk11) screenshot + full discovery
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      const guards = attachNetworkAndErrorGuards(page, srv.origin);

      await page.goto(`${srv.origin}/preview/bundle-e/?mode=simple&focus=bk11`, {
        waitUntil: 'networkidle',
      });
      const readySimple = await waitForPreviewReady(page);
      assert.equal(readySimple.assets['act1-thatched-hut'].lod, 'simple');
      assert.equal(readySimple.assets['act1-straw-shed'].lod, 'simple');

      await page.evaluate(() => {
        window.__bundleEPreview.setCamera({
          pos: [0, 3.6, 15.8],
          lookAt: [-0.3, 1.8, 1.2],
          fov: 68,
        });
      });
      await page.waitForTimeout(120);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'shelters-simple.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['shelters-simple.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'shelters-simple.jpg'))).size;

      await setCameraLocal(page, 'act1-thatched-hut', [1.8, 2.2, 7.4], [0, 1.7, 0], 50);
      await clickTargetAndVerify(page, 'act1-thatched-hut', 'thatched hut', '茅草屋', '1/2 found');
      await setCameraLocal(page, 'act1-straw-shed', [-1.8, 2.2, 7.4], [0, 1.7, 0], 50);
      await clickTargetAndVerify(page, 'act1-straw-shed', 'straw shed', '草寮', '2/2 found');

      summary.modes.simple = {
        hutTriangles: readySimple.assets['act1-thatched-hut'].triangles,
        shedTriangles: readySimple.assets['act1-straw-shed'].triangles,
        discovered: '2/2 found',
      };

      assert.deepEqual(guards.pageErrors, [], `Page errors on simple mode: ${guards.pageErrors}`);
      assert.deepEqual(guards.failedRequests, [], `Failed requests on simple mode: ${JSON.stringify(guards.failedRequests)}`);
      assert.deepEqual(guards.externalRequests, [], `External requests forbidden: ${guards.externalRequests}`);
      await context.close();
    }

    summary.network = { pageErrors: 0, failedRequests: 0, externalRequests: 0 };
    summary.status = 'PASS';
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await browser.close();
    await srv.close();
  }
}

main().catch((err) => {
  console.error('BK-11 preview verification FAILED:', err);
  process.exit(1);
});
