import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const VIEWS_DIR = process.env.BUNDLE_E_VIEWS_DIR || path.join(REPO_ROOT, 'docs/bangka-3d/gear/views');
const VIDEO_PATH = path.join(VIEWS_DIR, 'bk12-gear-interaction.webm');
const CHROME_PATH =
  process.env.CHROME_PATH ||
  '/opt/ms-playwright/chromium-1255/chrome-linux64/chrome';

async function findPlaywrightFfmpeg() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  try {
    const entries = await fs.readdir('/opt/ms-playwright');
    const dirs = entries.filter((d) => d.startsWith('ffmpeg-')).sort().reverse();
    for (const dir of dirs) {
      const candidate = path.join('/opt/ms-playwright', dir, 'ffmpeg-linux');
      try {
        await fs.access(candidate);
        return candidate;
      } catch {
        // try next
      }
    }
  } catch {
    // ignore
  }
  return 'ffmpeg';
}

async function hasExactPlaywrightRecordVideoFfmpeg() {
  try {
    await fs.access('/opt/ms-playwright/ffmpeg-1011/ffmpeg-linux');
    return true;
  } catch {
    return false;
  }
}

async function attachCdpWebmRecorder(page, outputPath) {
  const ffmpegBin = await findPlaywrightFfmpeg();
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  let stopped = false;

  cdp.on('Page.screencastFrame', async (evt) => {
    if (!stopped && evt?.data) {
      frames.push(Buffer.from(evt.data, 'base64'));
    }
    try {
      await cdp.send('Page.screencastFrameAck', { sessionId: evt.sessionId });
    } catch {
      // session may already be closing
    }
  });

  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 82,
    maxWidth: 1280,
    maxHeight: 720,
    everyNthFrame: 1,
  });

  return {
    async pushSnapshot() {
      if (stopped) return;
      const buf = await page.screenshot({ type: 'jpeg', quality: 82 });
      // Duplicate keyframe a few times so each interaction beat is clearly legible in playback
      for (let i = 0; i < 4; i++) frames.push(buf);
    },
    async stop() {
      stopped = true;
      try {
        await cdp.send('Page.stopScreencast');
      } catch {
        // ignore
      }
      if (frames.length === 0) {
        throw new Error('CDP screencast captured 0 frames');
      }
      await new Promise((resolve, reject) => {
        const proc = spawn(
          ffmpegBin,
          [
            '-y',
            '-f', 'image2pipe',
            '-vcodec', 'mjpeg',
            '-framerate', '8',
            '-i', 'pipe:0',
            '-c:v', 'libvpx-vp9',
            '-b:v', '0',
            '-crf', '34',
            '-pix_fmt', 'yuv420p',
            '-f', 'webm',
            outputPath,
          ],
          { stdio: ['pipe', 'ignore', 'pipe'] },
        );
        let stderr = '';
        proc.stderr.on('data', (d) => {
          stderr += d.toString();
        });
        proc.on('error', reject);
        proc.on('close', (code) => {
          if (code === 0) resolve();
          else reject(new Error(`ffmpeg exited with ${code}: ${stderr.slice(-400)}`));
        });
        for (const f of frames) {
          proc.stdin.write(f);
        }
        proc.stdin.end();
      });
      return { frames: frames.length, encoder: ffmpegBin };
    },
  };
}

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

// Exact catenary net coordinate formula matching pipeline/gear/gear.py net_pt(i, j)
function netHoleLocalCenter(cellI, cellJ) {
  const i = cellI + 0.5;
  const j = cellJ + 0.5;
  const x = (i - 6) * 0.226;
  const y = 2.19 - j * 0.172 - 0.43 * Math.sin((i * Math.PI) / 12.0);
  const z = 0.14 * Math.sin(j * 0.5) + 0.018 * Math.sin(i * 0.65 + j * 0.4);
  return [x, y, z];
}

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

async function setCameraLocal(page, targetId, localPos, localLookAt, fov = 48) {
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

async function triggerPointer(page, x, y, touch) {
  if (touch) {
    await page.touchscreen.tap(x, y);
  } else {
    await page.mouse.click(x, y);
  }
}

async function runNegativeGapAndHoleChecks(page, { touch, expectedScoreText }) {
  const results = [];

  // 1 & 2: Two open interior net holes on act1-fishing-net (front view so holes are large and well away from badge/ring)
  await setCameraLocal(
    page,
    'act1-fishing-net',
    touch ? [0.0, 1.35, 3.9] : [0.0, 1.35, 3.05],
    [0.0, 1.35, 0.0],
    touch ? 74 : 46,
  );
  await page.waitForTimeout(80);

  const holeSpecs = [
    { name: 'net-open-hole-left', local: netHoleLocalCenter(2, 2) },
    { name: 'net-open-hole-right', local: netHoleLocalCenter(9, 2) },
  ];

  for (const hole of holeSpecs) {
    const check = await page.evaluate(
      ({ lp, isTouch }) => {
        const api = window.__bundleEPreview;
        const world = api.localToWorld('act1-fishing-net', lp[0], lp[1], lp[2]);
        const proj = api.projectWorld(world[0], world[1], world[2]);
        const pick = api.pickAt(proj.x, proj.y, isTouch);
        return { world, proj, pick };
      },
      { lp: hole.local, isTouch: touch },
    );

    assert.equal(check.proj.visible, true, `${hole.name} must project inside viewport`);
    assert.equal(
      check.pick.hitId,
      null,
      `${hole.name} must return hitId=null (no snapping across open net holes!), got ${JSON.stringify(check.pick)}`,
    );

    await triggerPointer(page, check.proj.x, check.proj.y, touch);
    await page.waitForTimeout(90);

    const st = await page.evaluate(() => window.__bundleEPreview.getState());
    assert.equal(st.modalOpen, false, `${hole.name} click must NOT open card modal`);
    assert.equal(st.hudScoreText, expectedScoreText, `${hole.name} click must NOT alter score`);
    results.push({
      name: hole.name,
      px: [Math.round(check.proj.x), Math.round(check.proj.y)],
      hitId: check.pick.hitId,
      firstObjectRole: check.pick.firstObjectRole,
      modalOpen: st.modalOpen,
      score: st.hudScoreText,
    });
  }

  // 3: Empty gap between fishing-net (Z[-1.96,-0.62]) and clay-pot (Z[3.51,5.18])
  // Viewed from an unobstructed side angle so clay-pot's floating badge cannot overlap the gap behind it
  const gapPoints = [
    {
      name: 'gap-net-to-pot',
      world: [-2.8, 0.02, 1.5],
      cam: {
        pos: [1.4, 2.8, 5.4],
        lookAt: [-2.8, 0.35, 1.5],
        fov: touch ? 68 : 54,
      },
    },
    {
      name: 'gap-pot-to-pole',
      world: [0.45, 0.02, 4.8],
      cam: {
        pos: touch ? [1.2, 5.2, 13.8] : [0.8, 4.2, 10.6],
        lookAt: touch ? [1.2, 0.3, 4.8] : [0.4, 0.35, 4.4],
        fov: touch ? 84 : 58,
      },
    },
    {
      name: 'empty-ground-beside-pole',
      world: [5.1, 0.02, 4.8],
      cam: {
        pos: touch ? [1.2, 5.2, 13.8] : [0.8, 4.2, 10.6],
        lookAt: touch ? [1.2, 0.3, 4.8] : [0.4, 0.35, 4.4],
        fov: touch ? 84 : 58,
      },
    },
    {
      name: 'empty-ground-front-of-pot',
      world: [-2.16, 0.02, 6.9],
      cam: {
        pos: touch ? [0.5, 5.2, 13.8] : [0.4, 4.2, 11.2],
        lookAt: touch ? [-0.6, 0.3, 5.2] : [-0.4, 0.35, 5.0],
        fov: touch ? 84 : 58,
      },
    },
  ];

  for (const gp of gapPoints) {
    await page.evaluate((cam) => {
      window.__bundleEPreview.setCamera(cam);
    }, gp.cam);
    await page.waitForTimeout(70);

    const check = await page.evaluate(
      ({ w, isTouch }) => {
        const api = window.__bundleEPreview;
        const proj = api.projectWorld(w[0], w[1], w[2]);
        const pick = api.pickAt(proj.x, proj.y, isTouch);
        return { proj, pick };
      },
      { w: gp.world, isTouch: touch },
    );

    assert.equal(check.proj.visible, true, `${gp.name} must project inside viewport`);
    assert.equal(
      check.pick.hitId,
      null,
      `${gp.name} must return hitId=null (no gap misfire!), got ${JSON.stringify(check.pick)}`,
    );

    await triggerPointer(page, check.proj.x, check.proj.y, touch);
    await page.waitForTimeout(90);

    const st = await page.evaluate(() => window.__bundleEPreview.getState());
    assert.equal(st.modalOpen, false, `${gp.name} click must NOT open card modal`);
    assert.equal(st.hudScoreText, expectedScoreText, `${gp.name} click must NOT alter score`);
    results.push({
      name: gp.name,
      px: [Math.round(check.proj.x), Math.round(check.proj.y)],
      hitId: check.pick.hitId,
      firstObjectRole: check.pick.firstObjectRole,
      modalOpen: st.modalOpen,
      score: st.hudScoreText,
    });
  }

  assert.ok(results.length >= 5, `Expected >=5 negative checks, ran ${results.length}`);
  return results;
}

async function discoverAllThreeGear(page, { touch, pauseMs = 120 }) {
  const sequence = [
    {
      id: 'act1-fishing-net',
      en: 'fishing net',
      zh: '漁網',
      score: '1/3 found',
      camLocalPos: [0.3, 1.35, 3.6],
      camLocalLook: [0.0, 1.2, 0.0],
      candidates: [
        [-1.36, 1.3, 0.0], // left wooden stake
        [1.36, 1.3, 0.0],  // right wooden stake
        [0.0, 1.76, 0.0],  // top head rope
      ],
    },
    {
      id: 'act1-clay-pot',
      en: 'clay pot',
      zh: '陶罐',
      score: '2/3 found',
      camLocalPos: [0.2, 1.15, 2.6],
      camLocalLook: [-0.35, 0.55, -0.2],
      candidates: [
        [0.0, 0.55, -0.18],
        [-0.75, 0.45, -0.62],
        [-0.75, 0.35, 0.22],
      ],
    },
    {
      id: 'act1-carrying-pole',
      en: 'carrying pole',
      zh: '扁擔',
      score: '3/3 found',
      camLocalPos: [0.3, 1.25, 3.5],
      camLocalLook: [0.0, 0.65, 0.0],
      candidates: [
        [-1.15, 0.35, 0.0], // left bucket
        [1.15, 0.35, 0.0],  // right bucket
        [0.0, 1.16, 0.0],   // bamboo pole center
      ],
    },
  ];

  const hits = [];
  for (const step of sequence) {
    await setCameraLocal(page, step.id, step.camLocalPos, step.camLocalLook, touch ? 58 : 48);
    await page.waitForTimeout(pauseMs);

    const pt = await page.evaluate(
      ({ id, cands }) => window.__bundleEPreview.findScreenPointForTarget(id, cands),
      { id: step.id, cands: step.candidates },
    );
    assert.ok(pt && pt.visible, `Could not locate clickable screen point for ${step.id}`);

    await triggerPointer(page, pt.x, pt.y, touch);
    await page.waitForSelector('#card-modal:not([hidden])', { timeout: 5000 });
    await page.waitForTimeout(pauseMs);

    const card = await page.evaluate(() => ({
      title: document.getElementById('card-title').textContent,
      zh: document.getElementById('card-zh').textContent,
      score: document.getElementById('score').textContent,
      activeCardId: window.__bundleEPreview.getState().activeCardId,
    }));

    assert.equal(card.activeCardId, step.id, `Expected active card ${step.id}, got ${card.activeCardId}`);
    assert.ok(card.title.includes(step.en), `Expected EN "${step.en}", got "${card.title}"`);
    assert.equal(card.zh, step.zh, `Expected ZH "${step.zh}", got "${card.zh}"`);
    assert.equal(card.score, step.score, `Expected score "${step.score}", got "${card.score}"`);

    hits.push({
      id: step.id,
      px: [Math.round(pt.x), Math.round(pt.y)],
      title: card.title.trim(),
      zh: card.zh,
      score: card.score,
    });

    const closeBtn = page.locator('#card-close');
    if (touch) await closeBtn.tap();
    else await closeBtn.click();
    await page.waitForSelector('#card-modal', { state: 'hidden', timeout: 5000 });
  }

  // Verify Journal review keeps score 3/3 found
  if (touch) await page.locator('#btn-journal').tap();
  else await page.click('#btn-journal');
  await page.waitForSelector('#journal-modal:not([hidden])', { timeout: 5000 });

  const reviewRow = page.locator('#journal-list button[data-card-id="act1-clay-pot"]');
  if (touch) await reviewRow.tap();
  else await reviewRow.click();
  await page.waitForSelector('#card-modal:not([hidden])', { timeout: 5000 });

  const reviewCheck = await page.evaluate(() => ({
    zh: document.getElementById('card-zh').textContent,
    score: document.getElementById('score').textContent,
    activeCardReview: window.__bundleEPreview.getState().activeCardReview,
  }));
  assert.equal(reviewCheck.zh, '陶罐');
  assert.equal(reviewCheck.score, '3/3 found', 'Review must never increment score');
  assert.equal(reviewCheck.activeCardReview, true);

  if (touch) await page.locator('#card-close').tap();
  else await page.click('#card-close');
  await page.waitForSelector('#card-modal', { state: 'hidden', timeout: 5000 });

  return { hits, reviewCheck };
}

async function main() {
  await fs.mkdir(VIEWS_DIR, { recursive: true });
  const videoTmpDir = await fs.mkdtemp(path.join(VIEWS_DIR, '.tmp-video-'));
  const srv = await startStaticServer(REPO_ROOT);
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });

  const screenshots = {};
  const summary = {
    ticket: 'BK-12 (#13)',
    status: 'PENDING',
    origin: srv.origin,
    screenshots,
    desktop: {},
    mobileTouch: {},
    modes: {},
    attribution: {},
    video: {},
    network: {},
  };

  try {
    // 1. Desktop Mouse (1280x720) with WebM recording -> bk12-gear-interaction.webm
    {
      const useNativeRecordVideo = await hasExactPlaywrightRecordVideoFfmpeg();
      const context = await browser.newContext({
        viewport: { width: 1280, height: 720 },
        ...(useNativeRecordVideo
          ? { recordVideo: { dir: videoTmpDir, size: { width: 1280, height: 720 } } }
          : {}),
      });
      const page = await context.newPage();
      const recordedVideoHandle = useNativeRecordVideo ? page.video() : null;
      const cdpRecorder = useNativeRecordVideo
        ? null
        : await attachCdpWebmRecorder(page, VIDEO_PATH);
      const guards = attachNetworkAndErrorGuards(page, srv.origin);

      await page.goto(`${srv.origin}/preview/bundle-e/?mode=high&focus=bk12`, {
        waitUntil: 'networkidle',
      });
      const readyHigh = await waitForPreviewReady(page);
      assert.equal(readyHigh.hudScoreText, '0/3 found');
      assert.equal(
        readyHigh.assets['act1-clay-pot'].triangles,
        1344,
        'BK-03 clay pot must keep exact 1344 triangles',
      );
      summary.modes.high = {
        netTriangles: readyHigh.assets['act1-fishing-net'].triangles,
        potTriangles: readyHigh.assets['act1-clay-pot'].triangles,
        poleTriangles: readyHigh.assets['act1-carrying-pole'].triangles,
        stats: readyHigh.stats,
      };

      // --- Beauty & detail screenshots (high mode) ---
      // Fishing net front & close
      await setCameraLocal(page, 'act1-fishing-net', [0.35, 1.38, 3.35], [0, 1.22, 0], 46);
      await page.waitForTimeout(160);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'net-front.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['net-front.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'net-front.jpg'))).size;
      if (cdpRecorder) await cdpRecorder.pushSnapshot();

      await setCameraLocal(page, 'act1-fishing-net', [0.65, 1.48, 1.65], [0.15, 1.35, 0.0], 44);
      await page.waitForTimeout(160);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'net-close.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['net-close.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'net-close.jpg'))).size;

      // BK-03 clay pot trio
      await setCameraLocal(page, 'act1-clay-pot', [0.55, 1.15, 2.35], [-0.36, 0.48, -0.22], 44);
      await page.waitForTimeout(160);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'pot-clay.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['pot-clay.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'pot-clay.jpg'))).size;
      if (cdpRecorder) await cdpRecorder.pushSnapshot();

      // Carrying pole front & close
      await setCameraLocal(page, 'act1-carrying-pole', [0.45, 1.15, 3.15], [0, 0.62, 0], 44);
      await page.waitForTimeout(160);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'pole-front.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['pole-front.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'pole-front.jpg'))).size;
      if (cdpRecorder) await cdpRecorder.pushSnapshot();

      await setCameraLocal(page, 'act1-carrying-pole', [-0.45, 1.18, 1.48], [-1.05, 0.56, 0.0], 44);
      await page.waitForTimeout(160);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'pole-close.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['pole-close.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'pole-close.jpg'))).size;

      // Low side view showing all 3 gear items grounded at y=0 with non-overlapping clearance
      await page.evaluate(() => {
        window.__bundleEPreview.setCamera({
          pos: [6.8, 0.95, 8.6],
          lookAt: [-1.1, 0.65, 2.2],
          fov: 52,
        });
      });
      await page.waitForTimeout(160);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'gear-side.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['gear-side.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'gear-side.jpg'))).size;
      if (cdpRecorder) await cdpRecorder.pushSnapshot();

      // --- Desktop Negative Gap & Open-Hole Clicks (6 checks, BEFORE discovery while badges/rings visible!) ---
      const negDesktop = await runNegativeGapAndHoleChecks(page, {
        touch: false,
        expectedScoreText: '0/3 found',
      });

      // --- Desktop Positive Discovery (net -> pot -> pole) & Review ---
      const posDesktop = await discoverAllThreeGear(page, {
        touch: false,
        pauseMs: 220,
      });

      // --- Attribution Modal Verification ---
      await page.click('#btn-attribution');
      await page.waitForSelector('#attribution-modal:not([hidden])', { timeout: 5000 });
      await page.waitForTimeout(220);
      if (cdpRecorder) await cdpRecorder.pushSnapshot();

      const attrText = await page.evaluate(
        () => document.getElementById('attribution-modal').innerText,
      );
      const bk03Sha = 'a610a703caa26e6836ab99ca6c176a3f34679cd845e75133e89ac2abfced7f59';
      assert.ok(attrText.includes('1.0.0-selfmade-v1'), 'Attribution must include BK-03 version 1.0.0-selfmade-v1');
      assert.ok(attrText.includes('SELF-OWNED-PROJECT'), 'Attribution must include license SELF-OWNED-PROJECT');
      assert.ok(attrText.includes('推定'), 'Attribution must disclose historical evidence level 推定');
      assert.ok(attrText.includes(bk03Sha), `Attribution must include verbatim BK-03 SHA-256 ${bk03Sha}`);
      assert.equal(/tanit/i.test(attrText), false, 'Attribution must NEVER contain rejected Tanit candidate');
      assert.equal(/cc-by-nc-sa/i.test(attrText), false, 'Attribution must NEVER contain rejected CC-BY-NC-SA license');

      await page.click('#attr-close');
      await page.waitForSelector('#attribution-modal', { state: 'hidden', timeout: 5000 });

      summary.desktop = {
        negativeClicks: negDesktop,
        positiveClicks: posDesktop.hits,
        reviewCheck: posDesktop.reviewCheck,
      };
      summary.attribution = {
        hasVersion: true,
        hasLicense: true,
        hasEvidenceLevel: true,
        hasBk03Sha256: true,
        hasRejectedTanit: false,
        hasRejectedCcByNcSa: false,
      };

      assert.deepEqual(guards.pageErrors, [], `Page errors on desktop high: ${guards.pageErrors}`);
      assert.deepEqual(guards.failedRequests, [], `Failed requests on desktop high: ${JSON.stringify(guards.failedRequests)}`);
      assert.deepEqual(guards.externalRequests, [], `External requests forbidden: ${guards.externalRequests}`);

      let videoMeta = { mode: 'playwright-recordVideo' };
      if (cdpRecorder) {
        const enc = await cdpRecorder.stop();
        videoMeta = { mode: 'cdp-screencast-vp9', ...enc };
      }
      await context.close();
      if (recordedVideoHandle) {
        const rawVideoPath = await recordedVideoHandle.path();
        await fs.rm(VIDEO_PATH, { force: true });
        await fs.rename(rawVideoPath, VIDEO_PATH);
      }
      const videoStat = await fs.stat(VIDEO_PATH);
      assert.ok(
        videoStat.size > 10240,
        `Video ${VIDEO_PATH} must be > 10 KB, got ${videoStat.size} bytes`,
      );
      summary.video = {
        path: 'docs/bangka-3d/gear/views/bk12-gear-interaction.webm',
        bytes: videoStat.size,
        ...videoMeta,
      };
    }

    // 2. Mobile Touch (390x844, hasTouch: true)
    {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      });
      const page = await context.newPage();
      const guards = attachNetworkAndErrorGuards(page, srv.origin);

      await page.goto(`${srv.origin}/preview/bundle-e/?mode=high&focus=bk12`, {
        waitUntil: 'networkidle',
      });
      const readyMobile = await waitForPreviewReady(page);
      assert.equal(readyMobile.hudScoreText, '0/3 found');

      // Capture mobile portrait framing showing all 3 gear props cleanly
      await page.evaluate(() => {
        window.__bundleEPreview.setCamera({
          pos: [0.45, 3.6, 15.2],
          lookAt: [0.1, 0.7, 2.5],
          fov: 84,
        });
      });
      await page.waitForTimeout(160);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'gear-touch-390.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['gear-touch-390.jpg'] = (
        await fs.stat(path.join(VIEWS_DIR, 'gear-touch-390.jpg'))
      ).size;

      // Mobile touch negative gap & open-hole taps (6 checks, 28px touch tolerance!)
      const negTouch = await runNegativeGapAndHoleChecks(page, {
        touch: true,
        expectedScoreText: '0/3 found',
      });

      // Mobile touch positive discovery & review
      const posTouch = await discoverAllThreeGear(page, {
        touch: true,
        pauseMs: 120,
      });

      summary.mobileTouch = {
        viewport: '390x844',
        negativeTaps: negTouch,
        positiveTaps: posTouch.hits,
        reviewCheck: posTouch.reviewCheck,
      };

      assert.deepEqual(guards.pageErrors, [], `Page errors on mobile touch: ${guards.pageErrors}`);
      assert.deepEqual(guards.failedRequests, [], `Failed requests on mobile touch: ${JSON.stringify(guards.failedRequests)}`);
      assert.deepEqual(guards.externalRequests, [], `External requests forbidden: ${guards.externalRequests}`);
      await context.close();
    }

    // 3. Low Mode (?mode=low&focus=bk12)
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      const guards = attachNetworkAndErrorGuards(page, srv.origin);

      await page.goto(`${srv.origin}/preview/bundle-e/?mode=low&focus=bk12`, {
        waitUntil: 'networkidle',
      });
      const readyLow = await waitForPreviewReady(page);
      assert.ok(
        readyLow.assets['act1-fishing-net'].triangles < summary.modes.high.netTriangles,
        'Low LOD fishing-net must have fewer triangles than high LOD',
      );
      assert.ok(
        readyLow.assets['act1-carrying-pole'].triangles < summary.modes.high.poleTriangles,
        'Low LOD carrying-pole must have fewer triangles than high LOD',
      );
      assert.equal(
        readyLow.assets['act1-clay-pot'].triangles,
        1344,
        'Low mode clay-pot must reuse verbatim BK-03 (1344 tris)',
      );

      await page.evaluate(() => {
        window.__bundleEPreview.setCamera({
          pos: [0.4, 3.1, 10.2],
          lookAt: [-0.25, 0.7, 2.3],
          fov: 58,
        });
      });
      await page.waitForTimeout(140);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'gear-low.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['gear-low.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'gear-low.jpg'))).size;

      const lowDisc = await discoverAllThreeGear(page, { touch: false, pauseMs: 80 });
      summary.modes.low = {
        netTriangles: readyLow.assets['act1-fishing-net'].triangles,
        potTriangles: readyLow.assets['act1-clay-pot'].triangles,
        poleTriangles: readyLow.assets['act1-carrying-pole'].triangles,
        discovered: lowDisc.reviewCheck.score,
      };

      assert.deepEqual(guards.pageErrors, [], `Page errors on low mode: ${guards.pageErrors}`);
      assert.deepEqual(guards.failedRequests, [], `Failed requests on low mode: ${JSON.stringify(guards.failedRequests)}`);
      assert.deepEqual(guards.externalRequests, [], `External requests forbidden: ${guards.externalRequests}`);
      await context.close();
    }

    // 4. Simple Mode (?mode=simple&focus=bk12)
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      const guards = attachNetworkAndErrorGuards(page, srv.origin);

      await page.goto(`${srv.origin}/preview/bundle-e/?mode=simple&focus=bk12`, {
        waitUntil: 'networkidle',
      });
      const readySimple = await waitForPreviewReady(page);
      assert.equal(readySimple.assets['act1-fishing-net'].lod, 'simple');
      assert.equal(readySimple.assets['act1-clay-pot'].lod, 'simple');
      assert.equal(readySimple.assets['act1-carrying-pole'].lod, 'simple');

      await page.evaluate(() => {
        window.__bundleEPreview.setCamera({
          pos: [0.4, 3.1, 10.2],
          lookAt: [-0.25, 0.7, 2.3],
          fov: 58,
        });
      });
      await page.waitForTimeout(140);
      await page.screenshot({
        path: path.join(VIEWS_DIR, 'gear-simple.jpg'),
        type: 'jpeg',
        quality: 88,
      });
      screenshots['gear-simple.jpg'] = (
        await fs.stat(path.join(VIEWS_DIR, 'gear-simple.jpg'))
      ).size;

      const simpleDisc = await discoverAllThreeGear(page, { touch: false, pauseMs: 80 });
      summary.modes.simple = {
        netTriangles: readySimple.assets['act1-fishing-net'].triangles,
        potTriangles: readySimple.assets['act1-clay-pot'].triangles,
        poleTriangles: readySimple.assets['act1-carrying-pole'].triangles,
        discovered: simpleDisc.reviewCheck.score,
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
    await fs.rm(videoTmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('BK-12 preview verification FAILED:', err);
  process.exit(1);
});
