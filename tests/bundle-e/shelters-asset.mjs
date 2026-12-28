import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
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
  check,
  hashScriptFile,
  hashTextLf,
  normalizeLf,
  publish,
  source,
  VARIANTS,
} from '../../pipeline/shelters/build.mjs';

const io = new NodeIO();
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const HASH_ONLY = process.argv.includes('--hash-only');

function snapshotDir(dir) {
  if (!existsSync(dir)) return {};
  return Object.fromEntries(
    readdirSync(dir)
      .sort()
      .map((name) => {
        const raw = readFileSync(join(dir, name));
        return [name, name.endsWith('.json') ? hashTextLf(raw) : sha256(raw)];
      })
  );
}

function boxesOverlap2D(a, b) {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

function collectMeshVerticesInWorld(doc) {
  const pts = [];
  const root = doc.getRoot();
  const scene = root.listScenes()[0];
  for (const node of scene.listChildren()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const t = node.getTranslation();
    const s = node.getScale();
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      for (let i = 0; i < pos.getCount(); i++) {
        const v = pos.getElement(i, [0, 0, 0]);
        pts.push([v[0] * s[0] + t[0], v[1] * s[1] + t[1], v[2] * s[2] + t[2]]);
      }
    }
  }
  return pts;
}

const SHELTER_TEXTURES = ['thatch.png', 'timber.png', 'plaster-rope.png'];
const TEXTURE_VISUAL_THRESHOLDS = Object.freeze({
  maxMeanDiff: 3.0,
  maxStdDiff: 3.0,
  maxDistributionEmd: 4.0,
  maxPhashDistance: 6,
});

async function decodeRgbTexture(pngBytes) {
  const meta = await sharp(pngBytes).metadata();
  const { data, info } = await sharp(pngBytes)
    .removeAlpha()
    .toColorspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal(info.channels, 3, 'decoded texture must have 3 RGB channels');
  assert.equal(info.width, meta.width, 'decoded texture width must match metadata');
  assert.equal(info.height, meta.height, 'decoded texture height must match metadata');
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
    const hist = hists[c];
    let sum = 0;
    for (let v = 0; v < 256; v++) sum += v * hist[v];
    const mean = sum / pixelCount;
    means[c] = mean;
    let varSum = 0;
    for (let v = 0; v < 256; v++) {
      const diff = v - mean;
      varSum += diff * diff * hist[v];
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
    Math.cos((Math.PI * (2 * x + 1) * u) / (2 * DCT_SIZE))
  )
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
      let weightSum = 0;
      for (let y = iy0; y < iy1; y++) {
        const wy = Math.min(y + 1, yEnd) - Math.max(y, yStart);
        const rowOffset = y * width;
        for (let x = ix0; x < ix1; x++) {
          const wx = Math.min(x + 1, xEnd) - Math.max(x, xStart);
          const w = wx * wy;
          const idx = (rowOffset + x) * 3;
          acc += (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) * w;
          weightSum += w;
        }
      }
      gray[gy * DCT_SIZE + gx] = weightSum > 0 ? acc / weightSum : 0;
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
        const rowOffset = y * DCT_SIZE;
        for (let x = 0; x < DCT_SIZE; x++) {
          sum += gray[rowOffset + x] * cu[x] * cy;
        }
      }
      ac.push(sum);
    }
  }

  const sorted = [...ac].sort((a, b) => a - b);
  const median = sorted[31]; // 63 AC coefficients -> exact middle element
  let bits = 0n;
  for (let i = 0; i < ac.length; i++) {
    if (ac[i] > median) {
      bits |= 1n << BigInt(i);
    }
  }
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

async function assertVisuallyEquivalentTexture(
  bufA,
  bufB,
  label,
  thresholds = TEXTURE_VISUAL_THRESHOLDS
) {
  const imgA = await decodeRgbTexture(bufA);
  const imgB = await decodeRgbTexture(bufB);

  assert.ok(
    imgA.width > 0 && imgA.height > 0 && imgA.width === imgB.width && imgA.height === imgB.height,
    `${label}: texture dimensions mismatch (${imgA.width}x${imgA.height} vs ${imgB.width}x${imgB.height})`
  );

  const statsA = computeRgbStats(imgA.width, imgA.height, imgA.data);
  const statsB = computeRgbStats(imgB.width, imgB.height, imgB.data);

  const meanDiff = [0, 1, 2].map((c) => Math.abs(statsA.means[c] - statsB.means[c]));
  const stdDiff = [0, 1, 2].map((c) => Math.abs(statsA.stds[c] - statsB.stds[c]));
  const distributionEmd = [0, 1, 2].map((c) =>
    computeDistributionEmd(statsA.hists[c], statsA.pixelCount, statsB.hists[c], statsB.pixelCount)
  );

  const phashA = computeDctPhash63(imgA.width, imgA.height, imgA.data);
  const phashB = computeDctPhash63(imgB.width, imgB.height, imgB.data);
  const phashDistance = hammingDistanceBigInt(phashA, phashB);

  const channelNames = ['R', 'G', 'B'];
  for (let c = 0; c < 3; c++) {
    assert.ok(
      meanDiff[c] <= thresholds.maxMeanDiff,
      `${label}: ${channelNames[c]} mean color diff ${meanDiff[c].toFixed(3)} exceeds threshold ${thresholds.maxMeanDiff}`
    );
  }
  for (let c = 0; c < 3; c++) {
    assert.ok(
      stdDiff[c] <= thresholds.maxStdDiff,
      `${label}: ${channelNames[c]} color std diff ${stdDiff[c].toFixed(3)} exceeds threshold ${thresholds.maxStdDiff}`
    );
  }
  for (let c = 0; c < 3; c++) {
    assert.ok(
      distributionEmd[c] <= thresholds.maxDistributionEmd,
      `${label}: ${channelNames[c]} color distribution EMD ${distributionEmd[c].toFixed(3)} exceeds threshold ${thresholds.maxDistributionEmd}`
    );
  }
  assert.ok(
    phashDistance <= thresholds.maxPhashDistance,
    `${label}: perceptual pHash distance ${phashDistance} exceeds threshold ${thresholds.maxPhashDistance}`
  );

  return {
    width: imgA.width,
    height: imgA.height,
    meanDiff: meanDiff.map((v) => Number(v.toFixed(3))),
    stdDiff: stdDiff.map((v) => Number(v.toFixed(3))),
    distributionEmd: distributionEmd.map((v) => Number(v.toFixed(3))),
    phashDistance,
  };
}

// 0. Blender export kwargs compatibility unit test (4.0/4.1 vs 4.2-5.x vs minimal RNA)
execFileSync(
  'python3',
  [
    '-c',
    `
import importlib.util, types
spec = importlib.util.spec_from_file_location('shelters_mod', 'pipeline/shelters/shelters.py')
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

# Blender 4.0 / 4.1 RNA (legacy export_colors bool)
p40 = {'export_normals', 'export_texcoords', 'export_materials', 'export_cameras', 'export_lights', 'export_colors'}
kw40 = mod.build_gltf_export_kwargs('out.glb', p40)
assert kw40['export_colors'] is False and 'export_vertex_color' not in kw40, kw40
assert kw40['export_normals'] is True and kw40['export_materials'] == 'EXPORT', kw40

# Blender 4.2 - 5.x RNA (export_vertex_color enum)
fake_enum = types.SimpleNamespace(enum_items=[types.SimpleNamespace(identifier='MATERIAL'), types.SimpleNamespace(identifier='ACTIVE'), types.SimpleNamespace(identifier='NONE')])
p42 = {'export_normals': True, 'export_texcoords': True, 'export_materials': True, 'export_cameras': True, 'export_lights': True, 'export_vertex_color': fake_enum}
kw42 = mod.build_gltf_export_kwargs('out.glb', p42)
assert kw42['export_vertex_color'] == 'NONE' and 'export_colors' not in kw42, kw42

# Minimal RNA (neither color property present)
kw_min = mod.build_gltf_export_kwargs('out.glb', set())
assert kw_min == {'filepath': 'out.glb', 'export_format': 'GLB', 'export_yup': True}, kw_min
print('shelters.py export kwargs compat: PASS')
`,
  ],
  { stdio: 'inherit' }
);

// 0b. Cross-platform LF/CRLF scriptSha256 & published manifest hash consistency
{
  const publishedManifest = JSON.parse(readFileSync('assets/shelters/manifest.json', 'utf8'));
  const rawScript = readFileSync('pipeline/shelters/shelters.py');
  assert.equal(
    hashScriptFile('pipeline/shelters/shelters.py'),
    publishedManifest.scriptSha256,
    'scriptSha256 must match published manifest'
  );

  // Reproduce Windows core.autocrlf=true checkout in memory
  const crlfScript = Buffer.from(
    normalizeLf(rawScript).toString('utf8').replace(/\n/g, '\r\n'),
    'utf8'
  );
  assert.notEqual(
    sha256(crlfScript),
    publishedManifest.scriptSha256,
    'raw-byte sha256 of CRLF script should reproduce mismatch'
  );
  assert.equal(
    hashTextLf(crlfScript),
    publishedManifest.scriptSha256,
    'LF-normalized scriptSha256 must remain identical under CRLF checkout'
  );

  const rawManifest = readFileSync('assets/shelters/manifest.json', 'utf8');
  const crlfManifest = Buffer.from(rawManifest.replace(/\r?\n/g, '\r\n'), 'utf8');
  assert.equal(
    hashTextLf(crlfManifest),
    hashTextLf(rawManifest),
    'manifest.json hash must remain identical under CRLF checkout'
  );

  for (const [texFile, texMeta] of Object.entries(publishedManifest.textures)) {
    assert.equal(
      sha256(readFileSync(join('assets/shelters', texFile))),
      texMeta.sha256,
      `published ${texFile} sha256 mismatch`
    );
  }
  for (const variant of VARIANTS) {
    const entry = publishedManifest.variants[variant];
    assert.ok(entry, `published manifest missing variant ${variant}`);
    assert.equal(
      sha256(readFileSync(join('assets/shelters', `${variant}.parent.glb`))),
      entry.parentSha256,
      `published ${variant}.parent.glb sha256 mismatch`
    );
    assert.equal(
      sha256(readFileSync(join('assets/shelters', `${variant}.fixture.glb`))),
      entry.fixtureSha256,
      `published ${variant}.fixture.glb sha256 mismatch`
    );
    for (const level of ['high', 'low']) {
      assert.equal(
        sha256(readFileSync(join('assets/shelters', `${variant}.${level}.glb`))),
        entry[level].sha256,
        `published ${variant}.${level}.glb sha256 mismatch`
      );
    }
  }
  console.log('shelters.py scriptSha256 & manifest LF/CRLF consistency: PASS');
}

// 0c. Texture visual-equivalence self-test (positive + negative cases)
{
  const publishedTextures = Object.fromEntries(
    SHELTER_TEXTURES.map((texFile) => [texFile, readFileSync(join('assets/shelters', texFile))])
  );

  // Positive cases: self, lossless non-palette RGB re-encode, different palette re-encode
  for (const texFile of SHELTER_TEXTURES) {
    const orig = publishedTextures[texFile];
    const origSha = sha256(orig);

    const selfMetrics = await assertVisuallyEquivalentTexture(orig, orig, `${texFile} (self)`);
    assert.deepEqual(selfMetrics.meanDiff, [0, 0, 0]);
    assert.deepEqual(selfMetrics.stdDiff, [0, 0, 0]);
    assert.deepEqual(selfMetrics.distributionEmd, [0, 0, 0]);
    assert.equal(selfMetrics.phashDistance, 0);

    const rgbReencoded = await sharp(orig)
      .png({ compressionLevel: 6, palette: false })
      .toBuffer();
    assert.notEqual(
      sha256(rgbReencoded),
      origSha,
      `${texFile} non-palette re-encode should differ in raw bytes`
    );
    await assertVisuallyEquivalentTexture(orig, rgbReencoded, `${texFile} (non-palette RGB)`);

    const paletteReencoded = await sharp(orig)
      .png({ compressionLevel: 9, palette: true, colours: 48, effort: 10, dither: 0.5 })
      .toBuffer();
    assert.notEqual(
      sha256(paletteReencoded),
      origSha,
      `${texFile} alternate-palette re-encode should differ in raw bytes`
    );
    await assertVisuallyEquivalentTexture(orig, paletteReencoded, `${texFile} (alt-palette 48)`);
  }

  // Negative cases on thatch.png
  const thatchOrig = publishedTextures['thatch.png'];
  const thatchDecoded = await decodeRgbTexture(thatchOrig);
  const thatchStats = computeRgbStats(
    thatchDecoded.width,
    thatchDecoded.height,
    thatchDecoded.data
  );

  // 1. Different dimensions (256x256)
  const resized = await sharp(thatchOrig).resize(256, 256).png().toBuffer();
  await assert.rejects(
    assertVisuallyEquivalentTexture(thatchOrig, resized, 'thatch-resized-neg'),
    /dimensions/i
  );

  // 2. Mean color shift (+25 on every RGB channel)
  const shiftedBuf = Buffer.alloc(thatchDecoded.data.length);
  for (let i = 0; i < thatchDecoded.data.length; i++) {
    shiftedBuf[i] = Math.min(255, thatchDecoded.data[i] + 25);
  }
  const shiftedPng = await sharp(shiftedBuf, {
    raw: { width: thatchDecoded.width, height: thatchDecoded.height, channels: 3 },
  })
    .png()
    .toBuffer();
  await assert.rejects(
    assertVisuallyEquivalentTexture(thatchOrig, shiftedPng, 'thatch-mean-shift-neg'),
    /mean/i
  );

  // 3. Color distribution / contrast distortion (same mean, 20% contrast)
  const compressedBuf = Buffer.alloc(thatchDecoded.data.length);
  for (let i = 0; i < thatchStats.pixelCount; i++) {
    for (let c = 0; c < 3; c++) {
      const idx = i * 3 + c;
      const m = thatchStats.means[c];
      compressedBuf[idx] = Math.max(0, Math.min(255, Math.round(m + (thatchDecoded.data[idx] - m) * 0.2)));
    }
  }
  const compressedPng = await sharp(compressedBuf, {
    raw: { width: thatchDecoded.width, height: thatchDecoded.height, channels: 3 },
  })
    .png()
    .toBuffer();
  await assert.rejects(
    assertVisuallyEquivalentTexture(thatchOrig, compressedPng, 'thatch-distribution-neg'),
    /std|distribution|EMD/i
  );

  // 4. Perceptual hash structure break (90-degree rotation preserves dims/mean/std/hist)
  const rotatedPng = await sharp(thatchOrig).rotate(90).png().toBuffer();
  await assert.rejects(
    assertVisuallyEquivalentTexture(thatchOrig, rotatedPng, 'thatch-rotated-neg'),
    /pHash/i
  );

  // 5. Cross-texture swaps must all fail
  await assert.rejects(
    assertVisuallyEquivalentTexture(
      publishedTextures['thatch.png'],
      publishedTextures['timber.png'],
      'thatch-vs-timber-neg'
    )
  );
  await assert.rejects(
    assertVisuallyEquivalentTexture(
      publishedTextures['thatch.png'],
      publishedTextures['plaster-rope.png'],
      'thatch-vs-plaster-neg'
    )
  );
  await assert.rejects(
    assertVisuallyEquivalentTexture(
      publishedTextures['timber.png'],
      publishedTextures['plaster-rope.png'],
      'timber-vs-plaster-neg'
    )
  );

  console.log('shelters textures visual-equivalence check (positive + negative): PASS');
}

// 1. Double clean rebuild -> byte-identical SHA-256, bounds, anchor, triangles, materials (C3)
const dir1 = HASH_ONLY ? null : mkdtempSync(join(tmpdir(), 'shelters-build-1-'));
const dir2 = HASH_ONLY ? null : mkdtempSync(join(tmpdir(), 'shelters-build-2-'));

try {
  const publishedManifest = JSON.parse(readFileSync('assets/shelters/manifest.json', 'utf8'));
  let activeManifest = publishedManifest;
  let assetDir = 'assets/shelters';

  if (HASH_ONLY) {
    console.log('Skipping Blender double clean rebuild (--hash-only mode)');
  } else {
    const first = await build(dir1);
    const second = await build(dir2);
    assert.deepEqual(first, second, 'double clean rebuild manifest must be identical');

    const expectedFiles = [
      'manifest.json',
      'thatch.png',
      'timber.png',
      'plaster-rope.png',
      ...VARIANTS.flatMap((v) => [
        `${v}.parent.glb`,
        `${v}.fixture.glb`,
        `${v}.high.glb`,
        `${v}.low.glb`,
      ]),
    ].sort();

    const snap1 = snapshotDir(dir1);
    const snap2 = snapshotDir(dir2);
    const snapPublished = snapshotDir('assets/shelters');

    assert.deepEqual(Object.keys(snap1), expectedFiles, 'dir1 must contain all expected shelter files');
    assert.deepEqual(snap1, snap2, 'double clean rebuild files must be byte-identical (SHA-256)');

    const sameBlenderVersion = first.blenderVersion === publishedManifest.blenderVersion;
    const sameTextureBytes = SHELTER_TEXTURES.every((f) => snap1[f] === snapPublished[f]);

    if (sameBlenderVersion && sameTextureBytes) {
      assert.deepEqual(snap1, snapPublished, 'published assets/shelters/ must match clean rebuild');
    } else {
      console.log(
        `Cross-version / cross-encoder check: Blender local ${first.blenderVersion} vs published ${publishedManifest.blenderVersion}; textures byte-identical=${sameTextureBytes}`
      );
      assert.equal(first.scriptSha256, publishedManifest.scriptSha256, 'scriptSha256 must match published manifest');
      for (const texFile of SHELTER_TEXTURES) {
        const metrics = await assertVisuallyEquivalentTexture(
          readFileSync(join(dir1, texFile)),
          readFileSync(join('assets/shelters', texFile)),
          texFile
        );
        console.log(`  ${texFile} visual equivalence: PASS`, metrics);
      }
      for (const variant of VARIANTS) {
        if (sameBlenderVersion) {
          assert.equal(
            snap1[`${variant}.parent.glb`],
            snapPublished[`${variant}.parent.glb`],
            `${variant}.parent.glb must remain byte-identical under same Blender version`
          );
        }
        const a = first.variants[variant];
        const b = publishedManifest.variants[variant];
        assert.ok(b, `published manifest missing variant ${variant}`);
        assert.equal(a.id, b.id);
        assert.deepEqual(a.anchor, b.anchor);
        assert.equal(a.originalTriangles, b.originalTriangles);
        for (const stage of ['parent', 'fixture', 'high', 'low']) {
          const pubBytes = readFileSync(join('assets/shelters', `${variant}.${stage}.glb`));
          const { issues, info } = await validateBytes(pubBytes);
          assert.equal(
            issues.numErrors + issues.numWarnings,
            0,
            `published ${variant}.${stage}.glb gltf-validator issues: ${JSON.stringify(issues.messages)}`
          );
          if (stage === 'high') assert.equal(info.totalTriangleCount, a.high.triangles);
          if (stage === 'low') assert.ok(info.totalTriangleCount <= 12000 && info.totalTriangleCount <= a.high.triangles * 0.85);
        }
        for (const level of ['high', 'low']) {
          assert.equal(a[level].materials, b[level].materials);
          assert.equal(a[level].pbr.length, b[level].pbr.length);
          for (let i = 0; i < a[level].pbr.length; i++) {
            assert.equal(a[level].pbr[i][0], b[level].pbr[i][0]);
            assert.ok(Math.abs(a[level].pbr[i][1] - b[level].pbr[i][1]) <= 1e-4);
          }
          assert.deepEqual(a[level].textures, b[level].textures);
          for (let axis = 0; axis < 3; axis++) {
            assert.ok(Math.abs(a[level].bounds.min[axis] - b[level].bounds.min[axis]) <= 0.001);
            assert.ok(Math.abs(a[level].bounds.max[axis] - b[level].bounds.max[axis]) <= 0.001);
          }
          const pubDoc = await io.readBinary(readFileSync(join('assets/shelters', `${variant}.${level}.glb`)));
          const pubVerts = collectMeshVerticesInWorld(pubDoc);
          const blockers =
            variant === 'thatched-hut'
              ? pubVerts.filter(([x, y, z]) => x > -0.55 && x < 0.55 && y > 0.12 && y < 1.95 && z > 1.65 && z < 2.05)
              : pubVerts.filter(([x, y, z]) => x > -1.55 && x < 1.55 && y > 0.05 && y < 1.95 && z > -0.95 && z < 1.75);
          assert.equal(blockers.length, 0, `published ${variant}.${level} clearance blocked`);
        }
      }
    }

    activeManifest = first;
    assetDir = dir1;
  }

  // 2. Validate ALL 8 GLBs with Khronos gltf-validator (0 errors, 0 warnings)
  for (const variant of VARIANTS) {
    for (const stage of ['parent', 'fixture', 'high', 'low']) {
      const file = join(assetDir, `${variant}.${stage}.glb`);
      const bytes = readFileSync(file);
      const { issues, info } = await validateBytes(bytes);
      assert.equal(
        issues.numErrors + issues.numWarnings,
        0,
        `${variant}.${stage}.glb gltf-validator issues: ${JSON.stringify(issues.messages)}`
      );
      assert.ok(info.totalTriangleCount > 0, `${variant}.${stage}.glb must have triangles`);
    }
  }

  // 3. Budget, LOD, grounded feet, dimensions, anchor, materials, textures
  for (const variant of VARIANTS) {
    const entry = activeManifest.variants[variant];
    assert.ok(entry, `manifest missing variant ${variant}`);
    assert.ok(
      entry.high.triangles > entry.low.triangles,
      `${variant}: high (${entry.high.triangles}) must exceed low (${entry.low.triangles})`
    );
    assert.ok(
      entry.low.triangles <= entry.high.triangles * 0.85,
      `${variant}: low (${entry.low.triangles}) should meaningfully reduce high (${entry.high.triangles})`
    );

    for (const level of ['high', 'low']) {
      const bytes = readFileSync(join(assetDir, `${variant}.${level}.glb`));
      const { info } = await validateBytes(bytes);
      const doc = await io.readBinary(bytes);
      const root = doc.getRoot();
      const scene = root.listScenes()[0];
      const bounds = getBounds(scene);
      const width = bounds.max[0] - bounds.min[0];
      const height = bounds.max[1] - bounds.min[1];
      const depth = bounds.max[2] - bounds.min[2];

      // E1 single-asset budgets
      assert.ok(info.totalTriangleCount <= 12000, `${variant}.${level} tris ${info.totalTriangleCount} > 12000`);
      assert.ok(root.listMaterials().length <= 3, `${variant}.${level} materials > 3`);
      assert.equal(root.listMaterials().length, 3, `${variant}.${level} should have exact 3 materials`);
      assert.ok(bytes.length <= 4_000_000, `${variant}.${level} bytes ${bytes.length} > 4,000,000`);
      assert.equal(root.listTextures().length, 3, `${variant}.${level} should have 3 textures`);
      for (const tex of root.listTextures()) {
        const [w, h] = tex.getSize();
        assert.ok(Math.max(w, h) <= 512, `${variant}.${level} texture ${tex.getName()} size ${w}x${h} > 512`);
      }

      // Grounded feet (y = 0 within +-0.002m) & hut() scale parity
      assert.ok(
        Math.abs(bounds.min[1]) <= 0.002,
        `${variant}.${level} min.y=${bounds.min[1]} not grounded at 0`
      );
      assert.ok(width >= 5.4 && width <= 6.8, `${variant}.${level} width=${width} outside [5.4, 6.8]`);
      assert.ok(depth >= 4.4 && depth <= 5.4, `${variant}.${level} depth=${depth} outside [4.4, 5.4]`);
      assert.ok(height >= 4.5 && height <= 5.6, `${variant}.${level} height=${height} outside [4.5, 5.6]`);

      // Anchor & mesh naming
      const card = `act1-${variant}`;
      const anchorNode = root.listNodes().find((n) => n.getName() === `${card}-anchor`);
      assert.ok(anchorNode, `${variant}.${level} missing ${card}-anchor`);
      assert.deepEqual(anchorNode.getTranslation(), [0, 0.08, 2.52]);
      assert.ok(
        root.listNodes().some((n) => n.getName() === card && n.getMesh()),
        `${variant}.${level} missing mesh node ${card}`
      );

      // Structural geometry clearance checks
      const verts = collectMeshVerticesInWorld(doc);
      if (variant === 'thatched-hut') {
        // Doorway opening: no blocking geometry inside passage x in [-0.55, 0.55], y in [0.12, 1.95], z in [1.65, 2.05]
        const doorwayBlockers = verts.filter(
          ([x, y, z]) => x > -0.55 && x < 0.55 && y > 0.12 && y < 1.95 && z > 1.65 && z < 2.05
        );
        assert.equal(
          doorwayBlockers.length,
          0,
          `${variant}.${level} has ${doorwayBlockers.length} vertices blocking the front doorway`
        );
      } else if (variant === 'straw-shed') {
        // Core open interior: ZERO vertices inside x in [-1.55, 1.55], y in [0.05, 1.95], z in [-0.95, 1.75]
        const interiorBlockers = verts.filter(
          ([x, y, z]) => x > -1.55 && x < 1.55 && y > 0.05 && y < 1.95 && z > -0.95 && z < 1.75
        );
        assert.equal(
          interiorBlockers.length,
          0,
          `${variant}.${level} has ${interiorBlockers.length} vertices blocking the open interior`
        );
      }
    }
  }

  // 4. Collision box & doorway differentiation
  const hutMeta = source.find((s) => s.variant === 'thatched-hut');
  const shedMeta = source.find((s) => s.variant === 'straw-shed');
  assert.ok(hutMeta && shedMeta, 'source must define both thatched-hut and straw-shed');

  // thatched-hut: enclosed walls + front doorway >= 1.20m wide, >= 1.95m tall
  assert.ok(hutMeta.doorway.width >= 1.2, `hut doorway width ${hutMeta.doorway.width} < 1.20`);
  assert.ok(hutMeta.doorway.height >= 1.95, `hut doorway height ${hutMeta.doorway.height} < 1.95`);
  const frontLeft = hutMeta.collisionBoxes.find((b) => b.id === 'front-wall-left');
  const frontRight = hutMeta.collisionBoxes.find((b) => b.id === 'front-wall-right');
  assert.ok(frontLeft && frontRight, 'hut must have split front wall collision boxes');
  assert.ok(
    Math.abs(frontLeft.maxX - hutMeta.doorway.minX) < 1e-6 &&
      Math.abs(frontRight.minX - hutMeta.doorway.maxX) < 1e-6,
    'hut collision doorway gap must match visual door frame'
  );
  assert.ok(frontRight.minX - frontLeft.maxX >= 1.2, 'hut collision doorway width < 1.20m');

  // straw-shed: core open interior [-1.6, 1.6] x [-1.0, 1.8] has ZERO collision boxes
  const openCore = { minX: -1.6, maxX: 1.6, minZ: -1.0, maxZ: 1.8 };
  for (const box of shedMeta.collisionBoxes) {
    assert.equal(
      boxesOverlap2D(box, openCore),
      false,
      `straw-shed collision box ${box.id} overlaps open interior core!`
    );
  }
  assert.ok(shedMeta.collisionBoxes.length >= 4, 'straw-shed must have segmented post/screen/workbench boxes');

  // 5. T2 11 negative rejection cases (must reject naming asset, reason, fallback, WITHOUT mutating existing outputs!)
  const publishedBefore = snapshotDir('assets/shelters');
  const hutHighBytes = readFileSync(join(assetDir, 'thatched-hut.high.glb'));
  const shedHighBytes = readFileSync(join(assetDir, 'straw-shed.high.glb'));
  const validBytesMap = { 'thatched-hut': hutHighBytes, 'straw-shed': shedHighBytes };

  const cloneWithHutPatch = (patch) => [
    { ...hutMeta, ...patch },
    { ...shedMeta },
  ];

  const negativeCases = [
    ['paid', cloneWithHutPatch({ cost: 1 }), validBytesMap, 12000, 'cost', hutMeta],
    ['unknown license', cloneWithHutPatch({ license: 'unknown' }), validBytesMap, 12000, 'license', hutMeta],
    ['NC license', cloneWithHutPatch({ license: 'CC BY-NC' }), validBytesMap, 12000, 'license', hutMeta],
    ['missing author', cloneWithHutPatch({ author: '' }), validBytesMap, 12000, 'author', hutMeta],
    ['unverified texture', cloneWithHutPatch({ texture: false }), validBytesMap, 12000, 'texture', hutMeta],
    ['unmarked cross-period', cloneWithHutPatch({ period: '1900' }), validBytesMap, 12000, 'period', hutMeta],
    ['missing card ID', cloneWithHutPatch({ card: '' }), validBytesMap, 12000, 'card', hutMeta],
    ['duplicate ID', [{ ...hutMeta }, { ...hutMeta }], validBytesMap, 12000, 'duplicate', hutMeta],
    ['corrupt GLB', source, { 'thatched-hut': Buffer.from('bad'), 'straw-shed': shedHighBytes }, 12000, 'GLB', hutMeta],
    ['missing fallback', cloneWithHutPatch({ fallback: '' }), validBytesMap, 12000, 'fallback', hutMeta],
    ['over budget', source, validBytesMap, 100, 'budget', hutMeta],
  ];

  assert.equal(negativeCases.length, 11, 'must test all 11 T2 negative rejection cases');
  for (const [label, entries, bytesMap, limit, reasonToken, target] of negativeCases) {
    await assert.rejects(
      check(entries, bytesMap, limit),
      (err) => {
        const msg = err?.message || '';
        const ok =
          msg.includes(target.id) &&
          msg.includes(reasonToken) &&
          msg.includes(target.fallback);
        assert.ok(
          ok,
          `Negative case [${label}] error must include id (${target.id}), reason (${reasonToken}), fallback (${target.fallback}); got: ${msg}`
        );
        return true;
      }
    );
  }

  // Also test straw-shed fallback naming on negative rejection
  await assert.rejects(
    check(
      [{ ...hutMeta }, { ...shedMeta, cost: 99 }],
      validBytesMap,
      12000
    ),
    (err) =>
      err.message.includes(shedMeta.id) &&
      err.message.includes('cost') &&
      err.message.includes(shedMeta.fallback)
  );

  // Confirm existing published outputs were NOT mutated by any rejection
  assert.deepEqual(
    snapshotDir('assets/shelters'),
    publishedBefore,
    'negative rejection cases must NOT mutate assets/shelters/'
  );

  // 6. Atomic publish() rollback verification
  const rollDir = mkdtempSync(join(tmpdir(), 'shelters-rollback-'));
  const prevCwd = process.cwd();
  try {
    process.chdir(rollDir);
    mkdirSync('stage');
    writeFileSync('a.glb', 'original-a');
    writeFileSync('c.glb', 'original-c');
    writeFileSync('stage/a.glb', 'candidate-a');
    writeFileSync('stage/b.glb', 'candidate-b');
    writeFileSync('stage/c.glb', 'candidate-c');

    assert.throws(
      () =>
        publish('stage', ['a.glb', 'b.glb', 'c.glb'], (from, to) => {
          if (to === 'c.glb') throw new Error('simulated failure');
          renameSync(from, to);
        }),
      /simulated failure/
    );
    assert.equal(readFileSync('a.glb', 'utf8'), 'original-a');
    assert.equal(existsSync('b.glb'), false);
    assert.equal(readFileSync('c.glb', 'utf8'), 'original-c');
  } finally {
    process.chdir(prevCwd);
    rmSync(rollDir, { recursive: true, force: true });
  }

  console.log(
    `shelters-asset.mjs: ALL PASS${HASH_ONLY ? ' (--hash-only; Blender double rebuild skipped)' : ''}`,
    {
      thatchedHut: {
        highTris: activeManifest.variants['thatched-hut'].high.triangles,
        lowTris: activeManifest.variants['thatched-hut'].low.triangles,
        highBytes: activeManifest.variants['thatched-hut'].high.bytes,
        lowBytes: activeManifest.variants['thatched-hut'].low.bytes,
        sha256High: activeManifest.variants['thatched-hut'].high.sha256,
        sha256Low: activeManifest.variants['thatched-hut'].low.sha256,
      },
      strawShed: {
        highTris: activeManifest.variants['straw-shed'].high.triangles,
        lowTris: activeManifest.variants['straw-shed'].low.triangles,
        highBytes: activeManifest.variants['straw-shed'].high.bytes,
        lowBytes: activeManifest.variants['straw-shed'].low.bytes,
        sha256High: activeManifest.variants['straw-shed'].high.sha256,
        sha256Low: activeManifest.variants['straw-shed'].low.sha256,
      },
    }
  );
} finally {
  if (dir1) rmSync(dir1, { recursive: true, force: true });
  if (dir2) rmSync(dir2, { recursive: true, force: true });
}
