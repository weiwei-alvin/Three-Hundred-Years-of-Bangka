import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const VIEWS_DIR = process.env.BK38_VIEWS_DIR || path.join(REPO_ROOT, 'docs/bangka-3d/characters/views');
const DEFAULT_CHROME_CANDIDATES = [
  '/home/hatch/workspace/tools/chrome/extracted/opt/google/chrome/chrome',
  '/home/hatch/.cache/ms-playwright/chromium-1169/chrome-linux/chrome',
  '/opt/ms-playwright/chromium-1255/chrome-linux64/chrome',
  '/opt/meta-chromium/chrome',
];
const CHROME_PATH =
  process.env.CHROME_PATH ||
  DEFAULT_CHROME_CANDIDATES.find((p) => existsSync(p)) ||
  '/opt/meta-chromium/chrome';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

async function startServer(rootDir) {
  const server = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url || '/', 'http://127.0.0.1');
      let rel = decodeURIComponent(u.pathname);
      if (rel.endsWith('/')) rel += 'index.html';
      const abs = path.resolve(rootDir, `.${rel}`);
      if (!abs.startsWith(rootDir)) { res.writeHead(403); return res.end('Forbidden'); }
      const data = await fs.readFile(abs);
      res.writeHead(200, { 'Content-Type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    } catch (err) {
      res.writeHead(err.code === 'ENOENT' ? 404 : 500);
      res.end(err.message);
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  return { origin: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(r)) };
}

function attachGuards(page, origin) {
  const pageErrors = [];
  const failed = [];
  const external = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('requestfailed', (req) => failed.push({ url: req.url(), reason: req.failure()?.errorText || 'failed' }));
  page.on('response', (res) => {
    const u = res.url();
    if (!u.startsWith('data:') && !u.startsWith(origin) && !u.startsWith(`blob:${origin}/`)) external.push(u);
    if (res.status() >= 400) failed.push({ url: u, status: res.status() });
  });
  return { pageErrors, failed, external };
}

async function main() {
  await fs.mkdir(VIEWS_DIR, { recursive: true });
  const srv = await startServer(REPO_ROOT);
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });

  const summary = {
    ticket: 'BK-38',
    status: 'PENDING',
    screenshots: {},
    modes: {},
    animationCheck: {},
    nonScoringCheck: {},
    nonOcclusionClickCheck: {},
    disposal: {},
  };

  try {
    // 1. High mode: lineup shot + 4 close-ups + idle animation + non-scoring + pass-through click + disposal
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await ctx.newPage();
      const guards = attachGuards(page, srv.origin);

      await page.goto(`${srv.origin}/preview/characters/?mode=high`, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => Boolean(window.__bk38Preview?.ready), { timeout: 20000 });
      const ready = await page.evaluate(() => window.__bk38Preview.ready);
      summary.modes.high = ready.characters;

      // Capture wide lineup showing 1.70 m pillar + all 4 Qing characters
      await page.evaluate(() => window.__bk38Preview.setCamera([-0.25, 1.5, 6.2], [-0.2, 0.92, 0], 42));
      await page.waitForTimeout(120);
      await page.screenshot({ path: path.join(VIEWS_DIR, 'lineup-high.jpg'), type: 'jpeg', quality: 88 });
      summary.screenshots['lineup-high.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'lineup-high.jpg'))).size;

      // Verify idle animation moves torso slightly while keeping root locked at exact placement
      const animCheck = await page.evaluate(() => {
        const api = window.__bk38Preview;
        const rootBefore = api.getRootPos('porter');
        const q0 = api.sampleTorsoQuat('porter');
        api.stepAnimation(1.0);
        const q1 = api.sampleTorsoQuat('porter');
        const rootAfter = api.getRootPos('porter');
        const deltaQ = Math.hypot(q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2], q1[3] - q0[3]);
        return { rootBefore, rootAfter, deltaQ };
      });
      assert.ok(animCheck.deltaQ > 0.005, `Expected porter idle torso animation to move, got deltaQ=${animCheck.deltaQ}`);
      assert.deepEqual(animCheck.rootBefore, animCheck.rootAfter, 'Root position must remain locked during idle');
      summary.animationCheck = animCheck;

      // Capture 4 individual 3/4 front-right detail close-ups (showing Qing garments, hats, props)
      const detailViews = [
        ['porter', [-0.25, 1.38, 2.55], [-1.72, 0.92, 0.0]],
        ['fisherman', [0.75, 1.35, 2.45], [-0.45, 0.90, 0.0]],
        ['pilgrim', [2.05, 1.35, 2.45], [0.85, 0.92, 0.0]],
        ['merchant', [3.35, 1.35, 2.45], [2.15, 0.92, 0.0]],
      ];
      for (const [key, pos, look] of detailViews) {
        await page.evaluate(({ p, l }) => window.__bk38Preview.setCamera(p, l, 40), { p: pos, l: look });
        await page.waitForTimeout(100);
        const name = `${key}-detail.jpg`;
        await page.screenshot({ path: path.join(VIEWS_DIR, name), type: 'jpeg', quality: 88 });
        summary.screenshots[name] = (await fs.stat(path.join(VIEWS_DIR, name))).size;
      }

      // Click fisherman (no target behind) -> must NOT open card or score
      await page.evaluate(() => window.__bk38Preview.setCamera([-0.25, 1.5, 6.2], [-0.2, 0.92, 0], 42));
      const fishPt = await page.evaluate(() => window.__bk38Preview.projectWorld(-0.45, 1.0, 0));
      await page.mouse.click(fishPt.x, fishPt.y);
      await page.waitForTimeout(80);
      const afterFish = await page.evaluate(() => ({
        score: window.__bk38Preview.getScoreText(),
        modal: window.__bk38Preview.isModalOpen(),
      }));
      assert.equal(afterFish.score, '0/1', 'Clicking ambient character must NOT score');
      assert.equal(afterFish.modal, false, 'Clicking ambient character must NOT open modal');
      summary.nonScoringCheck = afterFish;

      // Click THROUGH porter onto mock vocabulary target directly behind porter -> MUST open target card!
      const behindPt = await page.evaluate(() => window.__bk38Preview.projectWorld(-1.75, 0.85, -1.65));
      await page.mouse.click(behindPt.x, behindPt.y);
      await page.waitForTimeout(100);
      const afterBehind = await page.evaluate(() => ({
        score: window.__bk38Preview.getScoreText(),
        modal: window.__bk38Preview.isModalOpen(),
      }));
      assert.equal(afterBehind.score, '1/1', 'Ray MUST pass through ambient character to hit behind vocab target');
      assert.equal(afterBehind.modal, true, 'Behind vocab target modal MUST open');
      summary.nonOcclusionClickCheck = afterBehind;

      // Dispose and verify GPU memory returns to zero
      const pre = await page.evaluate(() => window.__bk38Preview.getStats());
      const post = await page.evaluate(() => window.__bk38Preview.disposeAll());
      assert.equal(post.geometries, 0, `Expected 0 geometries after dispose, got ${post.geometries}`);
      assert.equal(post.textures, 0, `Expected 0 textures after dispose, got ${post.textures}`);
      summary.disposal = { pre, post };

      assert.deepEqual(guards.pageErrors, [], `Page errors: ${guards.pageErrors}`);
      assert.deepEqual(guards.failed, [], `Failed requests: ${JSON.stringify(guards.failed)}`);
      assert.deepEqual(guards.external, [], `External requests forbidden: ${guards.external}`);
      await ctx.close();
    }

    // 2. Low mode lineup screenshot & triangle count check
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await ctx.newPage();
      const guards = attachGuards(page, srv.origin);

      await page.goto(`${srv.origin}/preview/characters/?mode=low`, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => Boolean(window.__bk38Preview?.ready), { timeout: 20000 });
      const readyLow = await page.evaluate(() => window.__bk38Preview.ready);
      summary.modes.low = readyLow.characters;

      for (const k of ['porter', 'fisherman', 'pilgrim', 'merchant']) {
        assert.ok(
          readyLow.characters[k].triangles < summary.modes.high[k].triangles,
          `${k} low tris (${readyLow.characters[k].triangles}) must be < high (${summary.modes.high[k].triangles})`,
        );
      }

      await page.evaluate(() => window.__bk38Preview.setCamera([-0.25, 1.5, 6.2], [-0.2, 0.92, 0], 42));
      await page.waitForTimeout(120);
      await page.screenshot({ path: path.join(VIEWS_DIR, 'lineup-low.jpg'), type: 'jpeg', quality: 88 });
      summary.screenshots['lineup-low.jpg'] = (await fs.stat(path.join(VIEWS_DIR, 'lineup-low.jpg'))).size;

      assert.deepEqual(guards.pageErrors, [], `Low mode errors: ${guards.pageErrors}`);
      assert.deepEqual(guards.failed, [], `Low mode failed requests: ${JSON.stringify(guards.failed)}`);
      assert.deepEqual(guards.external, [], `Low mode external requests: ${guards.external}`);
      await ctx.close();
    }

    summary.status = 'PASS';
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await browser.close();
    await srv.close();
  }
}

main().catch((err) => {
  console.error('BK-38 preview verification FAILED:', err);
  process.exit(1);
});
