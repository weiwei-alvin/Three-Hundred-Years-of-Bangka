import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const srcHtmlPath = path.join(repoRoot, 'index.html');
const distDir = path.join(repoRoot, 'dist');
const outHtmlPath = path.join(distDir, 'bk02-ferry.html');

const srcHtml = fs.readFileSync(srcHtmlPath, 'utf8');
const anchor = 'loadThree();';
const idx = srcHtml.lastIndexOf(anchor);
if (idx === -1) {
  throw new Error('Could not find loadThree(); anchor in index.html');
}

// Keep every byte of index.html verbatim, only splitting the script tag right before loadThree();
// so ../src/bk02/ferry-proxy.js executes synchronously before loadThree() / start(THREE).
const injection = '</script>\n<script src="../src/bk02/ferry-proxy.js"></script>\n<script>';
const outHtml = srcHtml.slice(0, idx) + injection + srcHtml.slice(idx);

fs.mkdirSync(distDir, { recursive: true });
fs.writeFileSync(outHtmlPath, outHtml, 'utf8');

console.log(`Built ${path.relative(repoRoot, outHtmlPath)} (${Buffer.byteLength(outHtml, 'utf8')} bytes, source ${Buffer.byteLength(srcHtml, 'utf8')} bytes)`);
