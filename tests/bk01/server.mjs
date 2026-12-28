import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '../..');
export const THREE_LOCAL_PATH = path.join(REPO_ROOT, 'vendor/three-0.160.0/three.min.js');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
};

const THREE_ROUTE_PATTERNS = [
  '**/three@0.160.0/build/three.min.js',
  '**/three.js/0.160.0/three.min.js',
];

/**
 * Start a local static HTTP server on 127.0.0.1 ephemeral port serving REPO_ROOT
 * and mapping /vendor/three-0.160.0/three.min.js explicitly.
 */
export async function startServer(rootDir = REPO_ROOT) {
  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let pathname = decodeURIComponent(reqUrl.pathname);

      if (pathname === '/') pathname = '/index.html';

      let filePath;
      if (pathname === '/vendor/three-0.160.0/three.min.js') {
        filePath = THREE_LOCAL_PATH;
      } else {
        filePath = path.resolve(rootDir, '.' + pathname);
        if (!filePath.startsWith(rootDir + path.sep) && filePath !== rootDir) {
          res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Forbidden');
          return;
        }
      }

      const data = await fs.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(data);
    } catch (err) {
      if (err && (err.code === 'ENOENT' || err.code === 'EISDIR')) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(String(err));
      }
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    server,
    port: address.port,
    baseUrl,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

let cachedThreeBody = null;

async function getThreeBody() {
  if (!cachedThreeBody) {
    cachedThreeBody = await fs.readFile(THREE_LOCAL_PATH);
  }
  return cachedThreeBody;
}

/**
 * Install Playwright route interception so Three.js r160 CDN URLs resolve locally
 * with zero external network dependency. Any other non-local request is aborted.
 */
export async function installLocalRoutes(page, baseUrl) {
  const threeBody = await getThreeBody();

  for (const pattern of THREE_ROUTE_PATTERNS) {
    await page.route(pattern, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript; charset=utf-8',
        body: threeBody,
      });
    });
  }

  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (
      url.startsWith(baseUrl) ||
      url.startsWith('data:') ||
      url.startsWith('blob:') ||
      url.startsWith('about:')
    ) {
      await route.continue();
      return;
    }
    if (
      url.includes('three@0.160.0/build/three.min.js') ||
      url.includes('three.js/0.160.0/three.min.js')
    ) {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript; charset=utf-8',
        body: threeBody,
      });
      return;
    }
    await route.abort();
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const srv = await startServer();
  console.log(`BK-01 static server listening at ${srv.baseUrl}`);
  const shutdown = async () => {
    await srv.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
