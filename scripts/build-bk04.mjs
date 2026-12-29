import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const MAX_SIZE_BYTES = 2_000_000;
const THREE_VERSION = '0.160.0';
const INDEX_PATH = resolve(ROOT, 'index.html');
const THREE_JS_PATH = resolve(ROOT, `vendor/three-${THREE_VERSION}/three.min.js`);
const THREE_LICENSE_PATH = resolve(ROOT, `vendor/three-${THREE_VERSION}/LICENSE`);
const DIST_DIR = resolve(ROOT, 'dist');
const OUT_HTML_PATH = resolve(DIST_DIR, 'bangka-lite.html');
const OUT_MANIFEST_PATH = resolve(DIST_DIR, 'bangka-lite.manifest.json');

export function sha256(bufOrStr) {
  return createHash('sha256').update(bufOrStr).digest('hex');
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeJsSingleQuoted(str) {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '')
    .replace(/\n/g, '\\n');
}

function extractDataLiteral(html) {
  const match = html.match(/^const DATA=(\{.*\});$/m);
  if (!match) {
    throw new Error('Could not find `const DATA={...};` in index.html');
  }
  const literal = match[1];
  const parsed = JSON.parse(literal);
  if (!Array.isArray(parsed.acts) || parsed.acts.length !== 4) {
    throw new Error(`Expected 4 acts in DATA, got ${parsed.acts?.length}`);
  }
  if (!Array.isArray(parsed.cards) || parsed.cards.length !== 40) {
    throw new Error(`Expected 40 cards in DATA, got ${parsed.cards?.length}`);
  }
  return { literal, parsed };
}

function scanExternalUrls(fullHtml, vendorStartMarker, vendorEndMarker) {
  const externalUrlsFound = [];

  // 1. Check for external HTML attributes (src, href, poster, action, xlink:href, data)
  const attrRegex = /\b(?:src|href|poster|action|xlink:href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  const htmlWithoutScripts = fullHtml.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (tag) => {
    const openTagEnd = tag.indexOf('>');
    return tag.slice(0, openTagEnd + 1) + '</script>';
  });

  let m;
  while ((m = attrRegex.exec(htmlWithoutScripts)) !== null) {
    const url = m[1] ?? m[2] ?? m[3] ?? '';
    if (/^(?:https?:)?\/\//i.test(url)) {
      externalUrlsFound.push({ kind: 'html-attr', url });
    }
  }

  // 2. Check for CSS url(...) outside scripts
  const cssUrlRegex = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]+))\s*\)/gi;
  while ((m = cssUrlRegex.exec(htmlWithoutScripts)) !== null) {
    const url = (m[1] ?? m[2] ?? m[3] ?? '').trim();
    if (/^(?:https?:)?\/\//i.test(url)) {
      externalUrlsFound.push({ kind: 'css-url', url });
    }
  }

  // 3. Check app code (everything outside the verbatim vendored three.min.js block)
  const vStart = fullHtml.indexOf(vendorStartMarker);
  const vEnd = fullHtml.indexOf(vendorEndMarker);
  if (vStart === -1 || vEnd === -1 || vEnd <= vStart) {
    throw new Error('Could not locate vendor three.js markers in generated HTML');
  }
  const appCodeOnly = fullHtml.slice(0, vStart) + fullHtml.slice(vEnd + vendorEndMarker.length);
  const httpRegex = /https?:\/\/[^\s"'<>`\\)]+/gi;
  while ((m = httpRegex.exec(appCodeOnly)) !== null) {
    externalUrlsFound.push({ kind: 'app-url', url: m[0] });
  }

  // 4. Transparently report non-network URL string literals inside vendor three.min.js
  const vendorSection = fullHtml.slice(vStart + vendorStartMarker.length, vEnd);
  const vendorNonNetworkUrlLiterals = [];
  const seen = new Set();
  while ((m = httpRegex.exec(vendorSection)) !== null) {
    if (!seen.has(m[0])) {
      seen.add(m[0]);
      vendorNonNetworkUrlLiterals.push(m[0]);
    }
  }

  return { externalUrlsFound, vendorNonNetworkUrlLiterals };
}

export function buildLite() {
  const indexHtml = readFileSync(INDEX_PATH, 'utf8');
  const threeJsRaw = readFileSync(THREE_JS_PATH, 'utf8');
  const threeLicense = readFileSync(THREE_LICENSE_PATH, 'utf8').trim();

  const { literal: indexDataLiteral, parsed: indexData } = extractDataLiteral(indexHtml);
  const indexHtmlSha256 = sha256(indexHtml);
  const indexDataSha256 = sha256(indexDataLiteral);
  const threeJsSha256 = sha256(threeJsRaw);
  const threeLicenseSha256 = sha256(threeLicense);

  // Safely escape any closing script tag inside minified JS (defensive).
  const threeEscaped = threeJsRaw.replace(/<\/script/gi, '<\\/script');

  const vendorStartMarker = `/* === BEGIN VENDOR three@${THREE_VERSION} (MIT) === */`;
  const vendorEndMarker = `/* === END VENDOR three@${THREE_VERSION} === */`;

  // 1. Replace the entry's Three.js loader (CDN today, same-site after BK-05) with the inline engine.
  //    Match any loadThree(...) definition so later loader changes in index.html still build.
  const loaders = indexHtml.match(/^function loadThree\([^)]*\)\{[\s\S]*?\n\}$/gm) || [];
  if (loaders.length !== 1) {
    throw new Error(`Expected exactly one loadThree() block in index.html, found ${loaders.length}`);
  }
  const oldLoadThree = loaders[0];
  const newLoadThree = `function loadThree(){
 if(typeof THREE==='undefined')return fail('無法載入內建 Three.js r160 引擎');
 start(THREE)
}`;

  // 2. Inject Core License & Attribution block inside the #help modal (1-click accessible)
  const helpAnchor = `<p class="sep">場景為教學想像，年代與空間經過濃縮。詞卡為待審草稿。第四幕電車軌道為想像情境。</p><button id="resume" class="primary">Explore '+icon('arrow')+'</button>`;
  if (!indexHtml.includes(helpAnchor)) {
    throw new Error('Could not find expected #help modal anchor in index.html');
  }

  const licenseHtmlFragment =
    `<div class="note" id="license-notice">` +
    `<small>CORE LICENSE &amp; ATTRIBUTION · 核心授權與聲明</small>` +
    `<p><strong>《艋舺三百年》離線單檔輕量版（BK-04）</strong></p>` +
    `<p>與正式入口共用同一份詞卡資料來源（4 幕 / 40 張三語詞卡），無新增付費資產（NT$0）。可於無網路環境直接開啟使用。</p>` +
    `<p>場景、物件與光影皆由本專案程式即時生成，未內嵌外部圖片、字型或模型。詞卡與小記為專案自撰教學草稿，史實補充、推定與傳說分別標示。</p>` +
    `<p>來源：index.html SHA-256 ${indexHtmlSha256.slice(0, 12)}…；內嵌引擎取自 npm three@${THREE_VERSION} build/three.min.js，SHA-256 ${threeJsSha256.slice(0, 12)}…</p>` +
    `<p><strong>Three.js r160 (three@${THREE_VERSION}) — MIT License</strong></p>` +
    `<pre style="white-space:pre-wrap;font:11px/1.4 monospace;max-height:160px;overflow:auto;margin:8px 0 0;padding:8px;background:#fff9e9;border:1px solid #decfb1;border-radius:6px;color:#153733">${escapeHtml(threeLicense)}</pre>` +
    `</div>`;

  const helpReplacement =
    `<p class="sep">場景為教學想像，年代與空間經過濃縮。詞卡為待審草稿。第四幕電車軌道為想像情境。</p>` +
    escapeJsSingleQuoted(licenseHtmlFragment) +
    `<button id="resume" class="primary">Explore '+icon('arrow')+'</button>`;

  // 3. Inject vendored Three.js r160 inline script right before the main app <script>
  const scriptTagAnchor = `\n<script>\nconst DATA=`;
  if (!indexHtml.includes(scriptTagAnchor)) {
    throw new Error('Could not find expected main <script> anchor in index.html');
  }

  const styleTweaks = `\n#license-notice p{font:12.5px/1.5 Arial,"PingFang TC","Microsoft JhengHei",sans-serif;margin:4px 0}\n`;
  if (!indexHtml.includes('</style>')) {
    throw new Error('Could not find </style> in index.html');
  }

  let outputHtml = indexHtml;
  outputHtml = outputHtml.replace('</style>', () => `${styleTweaks}</style>`);
  outputHtml = outputHtml.replace(
    scriptTagAnchor,
    () => `\n<script>\n${vendorStartMarker}\n${threeEscaped}\n${vendorEndMarker}\n</script>\n<script>\nconst DATA=`
  );
  outputHtml = outputHtml.replace(oldLoadThree, () => newLoadThree);
  outputHtml = outputHtml.replace(helpAnchor, () => helpReplacement);

  // Add subtle edition title marker while keeping core content identical
  outputHtml = outputHtml.replace(
    '<meta name="theme-color" content="#193b38">',
    () => '<meta name="theme-color" content="#193b38">\n<meta name="bangka-edition" content="bk04-lite-offline">'
  );

  // Verify shared DATA source
  const { literal: outDataLiteral, parsed: outData } = extractDataLiteral(outputHtml);
  const dataSha256 = sha256(outDataLiteral);
  const dataMatchesIndex = dataSha256 === indexDataSha256 && outDataLiteral === indexDataLiteral;
  if (!dataMatchesIndex) {
    throw new Error('DATA in dist/bangka-lite.html does not match index.html');
  }

  // Verify zero external URLs in HTML / CSS / app script
  const { externalUrlsFound, vendorNonNetworkUrlLiterals } = scanExternalUrls(
    outputHtml,
    vendorStartMarker,
    vendorEndMarker
  );
  if (externalUrlsFound.length > 0) {
    throw new Error(`External URLs found in generated HTML: ${JSON.stringify(externalUrlsFound)}`);
  }

  // Verify file size budget (<= 2 MB)
  const htmlBuffer = Buffer.from(outputHtml, 'utf8');
  const fileSizeBytes = htmlBuffer.length;
  if (fileSizeBytes > MAX_SIZE_BYTES) {
    throw new Error(`Generated HTML exceeds 2 MB limit: ${fileSizeBytes} > ${MAX_SIZE_BYTES}`);
  }

  const htmlSha256 = sha256(htmlBuffer);

  // Deterministic manifest (NO timestamps!)
  const manifest = {
    ticket: 'BK-04',
    edition: 'bk04-lite-offline',
    file: 'dist/bangka-lite.html',
    fileSizeBytes,
    maxSizeBytes: MAX_SIZE_BYTES,
    withinBudget: fileSizeBytes <= MAX_SIZE_BYTES,
    htmlSha256,
    indexHtmlSha256,
    dataSha256,
    indexDataSha256,
    dataMatchesIndex,
    actCount: outData.acts.length,
    cardCount: outData.cards.length,
    threeVersion: THREE_VERSION,
    threeJsBytes: Buffer.byteLength(threeJsRaw, 'utf8'),
    threeJsSha256,
    threeLicenseSha256,
    externalUrlsFound,
    vendorNonNetworkUrlLiterals,
    paidAssets: 0,
    deterministic: true,
  };

  return { outputHtml, htmlBuffer, manifest };
}

function main() {
  const isCheck = process.argv.includes('--check');
  const { htmlBuffer, manifest } = buildLite();

  if (isCheck) {
    if (!existsSync(OUT_HTML_PATH) || !existsSync(OUT_MANIFEST_PATH)) {
      throw new Error('Missing dist/bangka-lite.html or dist/bangka-lite.manifest.json');
    }
    const existingHtml = readFileSync(OUT_HTML_PATH);
    const existingManifest = JSON.parse(readFileSync(OUT_MANIFEST_PATH, 'utf8'));
    if (sha256(existingHtml) !== manifest.htmlSha256) {
      throw new Error(
        `dist/bangka-lite.html SHA-256 mismatch: disk=${sha256(existingHtml)} vs fresh=${manifest.htmlSha256}`
      );
    }
    if (JSON.stringify(existingManifest) !== JSON.stringify(manifest)) {
      throw new Error('dist/bangka-lite.manifest.json differs from fresh deterministic build');
    }
    console.log(
      `[build-bk04 --check] OK: ${manifest.fileSizeBytes} bytes, htmlSha256=${manifest.htmlSha256}, dataMatchesIndex=${manifest.dataMatchesIndex}`
    );
    return;
  }

  mkdirSync(DIST_DIR, { recursive: true });
  writeFileSync(OUT_HTML_PATH, htmlBuffer);
  writeFileSync(OUT_MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n');

  console.log(
    `[build-bk04] Built ${manifest.file} (${manifest.fileSizeBytes} bytes <= ${manifest.maxSizeBytes}), htmlSha256=${manifest.htmlSha256}, dataSha256=${manifest.dataSha256}`
  );
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main();
}
