import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { validateBytes } from 'gltf-validator';
import sharp from 'sharp';
import {
  build,
  CHARACTER_KEYS,
  check,
  hashScriptFile,
  hashTextLf,
  normalizeLf,
  publish,
  source,
} from '../../pipeline/characters/build.mjs';

const io = new NodeIO();
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

const CHARACTER_TEXTURES = [
  'skin-hair.png',
  'cloth-porter.png',
  'cloth-fisherman.png',
  'cloth-pilgrim.png',
  'cloth-merchant.png',
  'bamboo-wood.png',
  'incense-wood.png',
];

const TEXTURE_VISUAL_THRESHOLDS = Object.freeze({
  maxMeanDiff: 3.0,
  maxStdDiff: 3.0,
  maxDistributionEmd: 4.0,
  maxPhashDistance: 6,
});

function snapshotDir(dir) {
  if (!existsSync(dir)) return {};
  return Object.fromEntries(
    readdirSync(dir)
      .sort()
      .map((name) => {
        const raw = readFileSync(join(dir, name));
        return [name, name.endsWith('.json') ? hashTextLf(raw) : sha256(raw)];
      }),
  );
}

async function decodeRgbTexture(pngBytes) {
  const meta = await sharp(pngBytes).metadata();
  const { data, info } = await sharp(pngBytes)
    .removeAlpha()
    .toColorspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, format: meta.format, data };
}

function computeRgbStats(width, height, data) {
  const pixelCount = width * height;
  const hists = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
  for (let i = 0; i < pixelCount; i++) {
    const base = i * 3;
    hists[0][data[base]]++;
    hists[1][data[base + 1]]++;
    hists[2][data[base + 2]]++;
  }
  const means = [0, 0, 0];
  const stds = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    let sum = 0;
    for (let v = 0; v < 256; v++) sum += v * hists[c][v];
    const mean = sum / pixelCount;
    means[c] = mean;
    let varSum = 0;
    for (let v = 0; v < 256; v++) {
      const d = v - mean;
      varSum += d * d * hists[c][v];
    }
    stds[c] = Math.sqrt(varSum / pixelCount);
  }
  return { pixelCount, means, stds, hists };
}

function computeDistributionEmd(histA, countA, histB, countB) {
  let cdfA = 0;
  let cdfB = 0;
  let emd = 0;
  for (let v = 0; v < 256; v++) {
    cdfA += histA[v] / countA;
    cdfB += histB[v] / countB;
    emd += Math.abs(cdfA - cdfB);
  }
  return emd;
}

const DCT_SIZE = 32;
const DCT_LOW = 8;
const DCT_COS = Array.from({ length: DCT_LOW }, (_, u) =>
  Float64Array.from({ length: DCT_SIZE }, (_, x) =>
    Math.cos((Math.PI * (2 * x + 1) * u) / (2 * DCT_SIZE)),
  ),
);

function computeDctPhash63(width, height, data) {
  const gray = new Float64Array(DCT_SIZE * DCT_SIZE);
  const scaleX = width / DCT_SIZE;
  const scaleY = height / DCT_SIZE;
  for (let gy = 0; gy < DCT_SIZE; gy++) {
    const yStart = gy * scaleY;
    const yEnd = (gy + 1) * scaleY;
    const iy0 = Math.floor(yStart);
    const iy1 = Math.min(height, Math.ceil(yEnd));
    for (let gx = 0; gx < DCT_SIZE; gx++) {
      const xStart = gx * scaleX;
      const xEnd = (gx + 1) * scaleX;
      const ix0 = Math.floor(xStart);
      const ix1 = Math.min(width, Math.ceil(xEnd));
      let acc = 0;
      let wSum = 0;
      for (let y = iy0; y < iy1; y++) {
        const wy = Math.min(y + 1, yEnd) - Math.max(y, yStart);
        for (let x = ix0; x < ix1; x++) {
          const wx = Math.min(x + 1, xEnd) - Math.max(x, xStart);
          const w = wx * wy;
          const idx = (y * width + x) * 3;
          acc += (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) * w;
          wSum += w;
        }
      }
      gray[gy * DCT_SIZE + gx] = wSum > 0 ? acc / wSum : 0;
    }
  }
  const ac = [];
  for (let v = 0; v < DCT_LOW; v++) {
    const cv = DCT_COS[v];
    for (let u = 0; u < DCT_LOW; u++) {
      if (u === 0 && v === 0) continue;
      const cu = DCT_COS[u];
      let sum = 0;
      for (let y = 0; y < DCT_SIZE; y++) {
        const cy = cv[y];
        for (let x = 0; x < DCT_SIZE; x++) sum += gray[y * DCT_SIZE + x] * cu[x] * cy;
      }
      ac.push(sum);
    }
  }
  const median = [...ac].sort((a, b) => a - b)[31];
  let bits = 0n;
  for (let i = 0; i < ac.length; i++) if (ac[i] > median) bits |= 1n << BigInt(i);
  return bits;
}

function hammingDistanceBigInt(a, b) {
  let diff = a ^ b;
  let count = 0;
  while (diff !== 0n) {
    diff &= diff - 1n;
    count++;
  }
  return count;
}

async function assertVisuallyEquivalentTexture(bufA, bufB, label, th = TEXTURE_VISUAL_THRESHOLDS) {
  const imgA = await decodeRgbTexture(bufA);
  const imgB = await decodeRgbTexture(bufB);
  assert.ok(
    imgA.width === imgB.width && imgA.height === imgB.height && imgA.width === 256,
    `${label}: dimensions mismatch (${imgA.width}x${imgA.height} vs ${imgB.width}x${imgB.height})`,
  );
  const statsA = computeRgbStats(imgA.width, imgA.height, imgA.data);
  const statsB = computeRgbStats(imgB.width, imgB.height, imgB.data);
  const meanDiff = [0, 1, 2].map((c) => Math.abs(statsA.means[c] - statsB.means[c]));
  const stdDiff = [0, 1, 2].map((c) => Math.abs(statsA.stds[c] - statsB.stds[c]));
  const distributionEmd = [0, 1, 2].map((c) =>
    computeDistributionEmd(statsA.hists[c], statsA.pixelCount, statsB.hists[c], statsB.pixelCount),
  );
  const phashDistance = hammingDistanceBigInt(
    computeDctPhash63(imgA.width, imgA.height, imgA.data),
    computeDctPhash63(imgB.width, imgB.height, imgB.data),
  );
  for (let c = 0; c < 3; c++) {
    assert.ok(meanDiff[c] <= th.maxMeanDiff, `${label}: mean diff ${meanDiff[c].toFixed(3)} > ${th.maxMeanDiff}`);
    assert.ok(stdDiff[c] <= th.maxStdDiff, `${label}: std diff ${stdDiff[c].toFixed(3)} > ${th.maxStdDiff}`);
    assert.ok(distributionEmd[c] <= th.maxDistributionEmd, `${label}: EMD ${distributionEmd[c].toFixed(3)} > ${th.maxDistributionEmd}`);
  }
  assert.ok(phashDistance <= th.maxPhashDistance, `${label}: pHash ${phashDistance} > ${th.maxPhashDistance}`);
  return {
    width: imgA.width,
    height: imgA.height,
    meanDiff: meanDiff.map((v) => Number(v.toFixed(3))),
    stdDiff: stdDiff.map((v) => Number(v.toFixed(3))),
    distributionEmd: distributionEmd.map((v) => Number(v.toFixed(3))),
    phashDistance,
  };
}

// Section 0: LF/CRLF scriptSha256 & manifest consistency across all 24 published files
{
  const published = JSON.parse(readFileSync('assets/characters/manifest.json', 'utf8'));
  const rawScript = readFileSync('pipeline/characters/geometry.mjs');
  assert.equal(hashScriptFile('pipeline/characters/geometry.mjs'), published.scriptSha256);

  const crlfScript = Buffer.from(
    normalizeLf(rawScript).toString('utf8').replace(/\n/g, '\r\n'),
    'utf8',
  );
  assert.notEqual(sha256(crlfScript), published.scriptSha256, 'CRLF raw sha256 should differ');
  assert.equal(hashTextLf(crlfScript), published.scriptSha256, 'LF-normalized sha256 must match');

  const rawManifest = readFileSync('assets/characters/manifest.json', 'utf8');
  const crlfManifest = Buffer.from(rawManifest.replace(/\r?\n/g, '\r\n'), 'utf8');
  assert.equal(hashTextLf(crlfManifest), hashTextLf(rawManifest));

  for (const texFile of CHARACTER_TEXTURES) {
    assert.equal(
      sha256(readFileSync(join('assets/characters', texFile))),
      published.textures[texFile].sha256,
      `${texFile} sha256 mismatch`,
    );
  }
  for (const key of CHARACTER_KEYS) {
    const entry = published.characters[key];
    for (const stage of ['parent', 'fixture', 'high', 'low']) {
      assert.equal(
        sha256(readFileSync(join('assets/characters', `${key}.${stage}.glb`))),
        entry[stage].sha256,
        `${key}.${stage}.glb sha256 mismatch`,
      );
    }
  }
  console.log('Section 0 (LF/CRLF & 24-file manifest hash consistency): PASS');
}

// Section 0c: Texture visual-equivalence self-test (positive + negative)
{
  const texMap = Object.fromEntries(
    CHARACTER_TEXTURES.map((f) => [f, readFileSync(join('assets/characters', f))]),
  );
  for (const texFile of CHARACTER_TEXTURES) {
    const orig = texMap[texFile];
    const selfRes = await assertVisuallyEquivalentTexture(orig, orig, `${texFile} (self)`);
    assert.equal(selfRes.phashDistance, 0);

    const rgbReenc = await sharp(orig).png({ compressionLevel: 6, palette: false }).toBuffer();
    await assertVisuallyEquivalentTexture(orig, rgbReenc, `${texFile} (rgb reencode)`);

    const palReenc = await sharp(orig).png({ compressionLevel: 9, palette: true, colours: 48, effort: 10, dither: 0.5 }).toBuffer();
    await assertVisuallyEquivalentTexture(orig, palReenc, `${texFile} (alt palette 48)`);
  }

  const base = texMap['bamboo-wood.png'];
  const decoded = await decodeRgbTexture(base);
  const stats = computeRgbStats(decoded.width, decoded.height, decoded.data);

  // Neg 1: Resized 128x128
  const resized = await sharp(base).resize(128, 128).png().toBuffer();
  await assert.rejects(assertVisuallyEquivalentTexture(base, resized, 'resized-neg'), /dimensions/i);

  // Neg 2: Mean shift +25
  const shifted = Buffer.from(decoded.data.map((v) => Math.min(255, v + 25)));
  const shiftedPng = await sharp(shifted, { raw: { width: 256, height: 256, channels: 3 } }).png().toBuffer();
  await assert.rejects(assertVisuallyEquivalentTexture(base, shiftedPng, 'mean-neg'), /mean/i);

  // Neg 3: Contrast compression (20%)
  const comp = Buffer.alloc(decoded.data.length);
  for (let i = 0; i < stats.pixelCount; i++) {
    for (let c = 0; c < 3; c++) {
      const idx = i * 3 + c;
      const m = stats.means[c];
      comp[idx] = Math.max(0, Math.min(255, Math.round(m + (decoded.data[idx] - m) * 0.2)));
    }
  }
  const compPng = await sharp(comp, { raw: { width: 256, height: 256, channels: 3 } }).png().toBuffer();
  await assert.rejects(assertVisuallyEquivalentTexture(base, compPng, 'emd-neg'), /std|EMD/i);

  // Neg 4: 90-degree rotation
  const rotatedPng = await sharp(base).rotate(90).png().toBuffer();
  await assert.rejects(assertVisuallyEquivalentTexture(base, rotatedPng, 'rot-neg'), /pHash/i);

  // Neg 5: Cross-texture swap
  await assert.rejects(assertVisuallyEquivalentTexture(texMap['cloth-porter.png'], texMap['cloth-merchant.png'], 'swap-neg'));
  console.log('Section 0c (texture visual-equivalence positive + negative): PASS');
}

// Section 1: Double clean rebuild (C3 byte-identical verification)
const dir1 = mkdtempSync(join(tmpdir(), 'bk38-build-1-'));
const dir2 = mkdtempSync(join(tmpdir(), 'bk38-build-2-'));
try {
  const m1 = await build(dir1);
  const m2 = await build(dir2);
  assert.deepEqual(m1, m2, 'double clean rebuild manifest must be identical');

  const expectedFiles = [
    'manifest.json',
    ...CHARACTER_TEXTURES,
    ...CHARACTER_KEYS.flatMap((k) => [
      `${k}.parent.glb`,
      `${k}.fixture.glb`,
      `${k}.high.glb`,
      `${k}.low.glb`,
    ]),
  ].sort();

  const s1 = snapshotDir(dir1);
  const s2 = snapshotDir(dir2);
  const sPub = snapshotDir('assets/characters');
  assert.deepEqual(Object.keys(s1), expectedFiles, 'exact 24 output files expected');
  assert.deepEqual(s1, s2, 'double clean rebuild must be byte-identical (SHA-256)');

  const sameTexBytes = CHARACTER_TEXTURES.every((f) => s1[f] === sPub[f]);
  if (sameTexBytes) {
    assert.deepEqual(s1, sPub, 'published assets/characters/ must match clean rebuild');
  } else {
    for (const f of CHARACTER_TEXTURES) {
      await assertVisuallyEquivalentTexture(
        readFileSync(join(dir1, f)),
        readFileSync(join('assets/characters', f)),
        f,
      );
    }
  }
  console.log(`Section 1 (double clean rebuild, 24/24 files byte-identical, texExact=${sameTexBytes}): PASS`);

  // Section 2: Validate ALL 16 GLBs with Khronos gltf-validator (0 errors, 0 warnings)
  for (const key of CHARACTER_KEYS) {
    for (const stage of ['parent', 'fixture', 'high', 'low']) {
      const bytes = readFileSync(join('assets/characters', `${key}.${stage}.glb`));
      const { issues, info } = await validateBytes(bytes);
      assert.equal(
        issues.numErrors + issues.numWarnings,
        0,
        `${key}.${stage}.glb gltf-validator issues: ${JSON.stringify(issues.messages)}`,
      );
      assert.ok(info.totalTriangleCount > 0);
    }
  }
  console.log('Section 2 (16/16 GLBs Khronos gltf-validator 0 errors / 0 warnings): PASS');

  // Section 3: Budgets, LOD reduction, grounded feet, height, idle animation & non-scoring invariants
  const summary = {};
  for (const key of CHARACTER_KEYS) {
    const entry = m1.characters[key];
    assert.equal(entry.interactive, false);
    assert.equal(entry.card, null);
    assert.equal(entry.scoring, false);
    assert.ok(
      entry.low.triangles <= entry.high.triangles * 0.62,
      `${key}: low (${entry.low.triangles}) should reduce high (${entry.high.triangles}) by >=38%`,
    );
    assert.ok(
      entry.low.bytes < entry.high.bytes,
      `${key}: low bytes (${entry.low.bytes}) must be smaller than high bytes (${entry.high.bytes})`,
    );
    for (const lvl of ['high', 'low']) {
      const bytes = readFileSync(join('assets/characters', `${key}.${lvl}.glb`));
      const doc = await io.readBinary(bytes);
      const root = doc.getRoot();
      const bounds = getBounds(root.listScenes()[0]);
      const h = bounds.max[1] - bounds.min[1];
      assert.ok(Math.abs(bounds.min[1]) <= 0.002, `${key}.${lvl} minY=${bounds.min[1]}`);
      assert.ok(h >= 1.55 && h <= 1.85, `${key}.${lvl} height=${h}`);
      assert.equal(root.listMaterials().length, 3);
      assert.equal(root.listTextures().length, 3);
      assert.ok(bytes.length <= 4_000_000);
      assert.ok(entry[lvl].triangles <= 12000);
      const idle = root.listAnimations().find((a) => a.getName() === 'idle');
      assert.ok(idle && idle.listChannels().length >= 3, `${key}.${lvl} missing idle channels`);
    }
    summary[key] = {
      highTris: entry.high.triangles,
      lowTris: entry.low.triangles,
      reductionPct: Number(((1 - entry.low.triangles / entry.high.triangles) * 100).toFixed(1)),
      heightM: entry.high.dimensions[1],
      animSec: entry.high.animation.durationSec,
    };
  }
  console.log('Section 3 (budgets, LOD, grounding, height, idle, non-scoring): PASS', JSON.stringify(summary));

  // Section 4: 12 T2 negative rejection cases
  const pubBefore = snapshotDir('assets/characters');
  const validMap = Object.fromEntries(
    CHARACTER_KEYS.map((k) => [k, readFileSync(join('assets/characters', `${k}.high.glb`))]),
  );
  const cloneWithPatch = (patch, idx = 0) =>
    source.characters.map((c, i) => (i === idx ? { ...c, ...patch } : { ...c }));

  const target0 = source.characters[0];
  const negCases = [
    ['paid', cloneWithPatch({ cost: 5 }), validMap, 12000, 'cost', target0],
    ['unknown license', cloneWithPatch({ license: 'unknown' }), validMap, 12000, 'license', target0],
    ['NC license', cloneWithPatch({ license: 'CC BY-NC-SA' }), validMap, 12000, 'license', target0],
    ['missing author', cloneWithPatch({ author: '' }), validMap, 12000, 'author', target0],
    ['unverified texture', cloneWithPatch({ texture: false }), validMap, 12000, 'texture', target0],
    ['wrong period', cloneWithPatch({ period: '2026 modern' }), validMap, 12000, 'period', target0],
    ['interactive enabled', cloneWithPatch({ interactive: true }), validMap, 12000, 'interactive', target0],
    ['card assigned', cloneWithPatch({ card: 'act1-porter' }), validMap, 12000, 'card', target0],
    ['duplicate id', source.characters.map((c, i) => (i === 1 ? { ...c, id: target0.id } : { ...c })), validMap, 12000, 'duplicate', target0],
    ['corrupt GLB', source.characters, { ...validMap, porter: Buffer.from('corrupt') }, 12000, 'GLB', target0],
    ['missing fallback', cloneWithPatch({ fallback: '' }), validMap, 12000, 'fallback', target0],
    ['over budget', source.characters, validMap, 50, 'budget', target0],
  ];
  assert.equal(negCases.length, 12);
  for (const [label, entries, bytesMap, limit, token, target] of negCases) {
    await assert.rejects(
      check(entries, bytesMap, limit),
      (err) => {
        const msg = err?.message || '';
        assert.ok(msg.includes(target.id) && msg.includes(token), `[${label}] unexpected error: ${msg}`);
        return true;
      },
    );
  }
  assert.deepEqual(snapshotDir('assets/characters'), pubBefore, 'negative tests must not mutate published assets');
  console.log('Section 4 (12/12 negative rejection cases, published intact): PASS');

  // Section 5: Atomic publish() rollback
  const rollDir = mkdtempSync(join(tmpdir(), 'bk38-rollback-'));
  const prevCwd = process.cwd();
  try {
    process.chdir(rollDir);
    mkdirSync('stage');
    writeFileSync('a.glb', 'orig-a');
    writeFileSync('c.glb', 'orig-c');
    writeFileSync('stage/a.glb', 'new-a');
    writeFileSync('stage/b.glb', 'new-b');
    writeFileSync('stage/c.glb', 'new-c');
    assert.throws(() =>
      publish('stage', ['a.glb', 'b.glb', 'c.glb'], (from, to) => {
        if (to === 'c.glb') throw new Error('simulated failure');
        renameSync(from, to);
      }),
    );
    assert.equal(readFileSync('a.glb', 'utf8'), 'orig-a');
    assert.equal(existsSync('b.glb'), false);
    assert.equal(readFileSync('c.glb', 'utf8'), 'orig-c');
  } finally {
    process.chdir(prevCwd);
    rmSync(rollDir, { recursive: true, force: true });
  }
  console.log('Section 5 (atomic publish rollback): PASS');
} finally {
  rmSync(dir1, { recursive: true, force: true });
  rmSync(dir2, { recursive: true, force: true });
}
