import { NodeIO, getBounds } from '@gltf-transform/core';
import { dedup, prune, simplify, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { validateBytes } from 'gltf-validator';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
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
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const SOURCE_PATH = 'pipeline/gear/source.json';
export const SUPPORTED_BLENDER_RANGE =
  '4.0–4.5 LTS (RNA-compatible with 4.2+ export_vertex_color & 5.x; canonical build 4.0.2)';
export const source = JSON.parse(readFileSync(SOURCE_PATH, 'utf8'));

export function detectBlenderVersion() {
  const out = execFileSync('blender', ['--version'], { encoding: 'utf8' });
  const match = out.match(/Blender\s+([0-9]+\.[0-9]+(?:\.[0-9]+)?)/i);
  return match ? match[1] : out.split('\n')[0].trim();
}

export const BK03_CLAY_POT = Object.freeze({
  asset_id: 'act1-prop-clay_pot-v1-lod0',
  card: 'act1-clay-pot',
  glb_path: 'pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb',
  scene_manifest_path: 'pipeline/release/current/scene-manifest.json',
  attribution_path: 'pipeline/release/current/attribution.json',
  sha256: 'a610a703caa26e6836ab99ca6c176a3f34679cd845e75133e89ac2abfced7f59',
  bytes: 76240,
  triangles: 1344,
  vertices: 1470,
  materials: 3,
  license_id: 'SELF-OWNED-PROJECT',
  license_version: 'internal-v1',
  evidence_level: '推定',
  rights_id: 'rights-act1-clay_pot-v1',
  historical_id: 'hist-act1-clay_pot-v1',
  fallback: 'act1-prop-clay_pot-v0-procedural',
});

const ASSET_SPECS = {
  'fishing-net': {
    id: 'act1-prop-fishing_net-v1',
    card: 'act1-fishing-net',
    nodeName: 'act1-fishing-net',
    anchorName: 'act1-fishing-net-anchor',
    anchor: [0, 0.08, 0.26],
    fallback: 'bank() / act1-fishing-net',
    expectedDims: [3.0, 2.52, 0.62],
    dimTol: 0.25,
    materialTextures: {
      timber: 'wood-bark.png',
      twine: 'hemp-twine.png',
      rope_knot: 'rope-knot.png',
    },
    simplifyRatio: 0.42,
    simplifyError: 0.015,
  },
  'carrying-pole': {
    id: 'act1-prop-carrying_pole-v1',
    card: 'act1-carrying-pole',
    nodeName: 'act1-carrying-pole',
    anchorName: 'act1-carrying-pole-anchor',
    anchor: [0, 0.06, 0.36],
    fallback: 'bank() / act1-carrying-pole',
    expectedDims: [3.18, 1.26, 0.87],
    dimTol: 0.2,
    materialTextures: {
      bamboo_pole: 'bamboo.png',
      wood_bucket: 'bucket-stave.png',
      rope_knot: 'rope-knot.png',
    },
    simplifyRatio: 0.42,
    simplifyError: 0.012,
  },
};

const REQUIRED_RIGHTS = ['commercial', 'adapt', 'web-redistribute', 'AI-assisted'];
const io = new NodeIO();
const hash = (data) => createHash('sha256').update(data).digest('hex');

export function normalizeLf(data) {
  const text = typeof data === 'string' ? data : data.toString('utf8');
  return Buffer.from(text.replace(/\r\n/g, '\n').replace(/\r/g, '\n'), 'utf8');
}

export function hashTextLf(data) {
  return hash(normalizeLf(data));
}

export function hashScriptFile(filePath = 'pipeline/gear/gear.py') {
  return hashTextLf(readFileSync(filePath));
}

const formatDiagnostic = (assetId, reason, fallback) =>
  `${assetId} ${reason} → ${fallback}`;

async function validateGlb(bytes) {
  let report;
  try {
    report = await validateBytes(bytes);
  } catch (error) {
    throw Error('GLB ' + (error?.message || String(error)));
  }
  const { issues, info } = report;
  if (issues.numErrors + issues.numWarnings !== 0) {
    throw Error('GLB ' + JSON.stringify(issues.messages));
  }
  return info;
}

function validateAssetMetadata(sourceObj, targetKey) {
  const entries = Array.isArray(sourceObj?.assets) ? sourceObj.assets : [];
  if (entries.length === 0) {
    throw Error('missing assets');
  }
  const seenIds = new Set();
  const seenKeys = new Set();
  for (const item of entries) {
    if (item?.id) {
      if (seenIds.has(item.id)) throw Error('duplicate id ' + item.id);
      seenIds.add(item.id);
    }
    if (item?.key) {
      if (seenKeys.has(item.key)) throw Error('duplicate key ' + item.key);
      seenKeys.add(item.key);
    }
  }

  const item = entries.find((a) => a.key === targetKey);
  const spec = ASSET_SPECS[targetKey];
  if (!item || !spec) throw Error('missing asset entry');

  if (!item.id || typeof item.id !== 'string' || item.id.trim() !== spec.id) {
    throw Error('id');
  }
  if (item.card !== spec.card) throw Error('card');
  if (item.cost !== 0) throw Error('cost');
  if (item.license !== 'SELF-OWNED-PROJECT/internal-v1') throw Error('license');
  if (!item.author || !item.author.trim() || /^(tbd|unknown|ai)$/i.test(item.author.trim())) {
    throw Error('author');
  }
  if (item.texture !== true || !Array.isArray(item.textures) || item.textures.length === 0) {
    throw Error('texture');
  }
  if (item.period !== 'early 1700s (inferred)') throw Error('period');
  if (!item.fallback || item.fallback !== spec.fallback) throw Error('fallback');
  if (item.source !== 'pipeline/gear/gear.py') throw Error('source');

  for (const reqField of ['title', 'history', 'date', 'changes']) {
    if (!item[reqField] || !String(item[reqField]).trim()) throw Error(reqField);
  }
  assert.deepEqual(item.rights, REQUIRED_RIGHTS, 'rights');
  assert.deepEqual(item.anchor, spec.anchor, 'anchor');
  return item;
}

export async function validateClayPotReference(clayPotEntry, repoRoot = process.cwd()) {
  const assetId = BK03_CLAY_POT.asset_id;
  const fallback = BK03_CLAY_POT.fallback;
  const fail = (reason) => {
    throw Error(formatDiagnostic(assetId, reason, fallback));
  };

  if (!clayPotEntry || typeof clayPotEntry !== 'object') {
    fail('missing clay_pot reference');
  }
  if (clayPotEntry.asset_id !== BK03_CLAY_POT.asset_id) fail('id');
  if (clayPotEntry.glb_path !== BK03_CLAY_POT.glb_path) fail('glb_path');
  if (clayPotEntry.sha256 !== BK03_CLAY_POT.sha256) fail('sha256');
  if (clayPotEntry.bytes !== BK03_CLAY_POT.bytes) fail('bytes');
  if (clayPotEntry.triangles !== BK03_CLAY_POT.triangles) fail('triangles');
  if (clayPotEntry.materials !== BK03_CLAY_POT.materials) fail('materials');
  if (
    clayPotEntry.license_id !== BK03_CLAY_POT.license_id ||
    clayPotEntry.license_version !== BK03_CLAY_POT.license_version
  ) {
    fail('license');
  }
  if (clayPotEntry.evidence_level !== BK03_CLAY_POT.evidence_level) fail('evidence_level');
  if (clayPotEntry.rights_id !== BK03_CLAY_POT.rights_id) fail('rights_id');
  if (clayPotEntry.historical_id !== BK03_CLAY_POT.historical_id) fail('historical_id');
  if (clayPotEntry.fallback !== BK03_CLAY_POT.fallback) fail('fallback');

  const glbAbs = join(repoRoot, BK03_CLAY_POT.glb_path);
  const sceneManifestAbs = join(repoRoot, BK03_CLAY_POT.scene_manifest_path);
  const attrAbs = join(repoRoot, BK03_CLAY_POT.attribution_path);

  if (!existsSync(glbAbs)) fail('missing GLB');
  const bytes = readFileSync(glbAbs);
  const actualSha = hash(bytes);
  if (actualSha !== BK03_CLAY_POT.sha256 || actualSha !== clayPotEntry.sha256) {
    fail('sha256 mismatch');
  }
  if (bytes.length !== BK03_CLAY_POT.bytes) fail('bytes mismatch');

  let info;
  try {
    info = await validateGlb(bytes);
  } catch (err) {
    fail(err.message);
  }
  if (info.totalTriangleCount !== BK03_CLAY_POT.triangles) fail('triangles mismatch');

  const doc = await io.readBinary(bytes);
  const root = doc.getRoot();
  const mats = root.listMaterials();
  if (mats.length !== BK03_CLAY_POT.materials) fail('materials mismatch');
  const bounds = getBounds(root.listScenes()[0]);

  const sceneManifest = JSON.parse(readFileSync(sceneManifestAbs, 'utf8'));
  const attribution = JSON.parse(readFileSync(attrAbs, 'utf8'));
  const smAsset = sceneManifest.active_assets?.find((a) => a.asset_id === assetId);
  const attrAsset = attribution.assets?.find((a) => a.asset_id === assetId);
  if (!smAsset || !attrAsset) fail('missing BK-03 metadata');
  if (smAsset.delivery.sha256 !== BK03_CLAY_POT.sha256) fail('sha256 scene-manifest mismatch');
  if (attrAsset.delivery.sha256 !== BK03_CLAY_POT.sha256) fail('sha256 attribution mismatch');
  if (smAsset.license_id !== BK03_CLAY_POT.license_id) fail('license scene-manifest mismatch');
  if (smAsset.evidence_level !== BK03_CLAY_POT.evidence_level) {
    fail('evidence_level scene-manifest mismatch');
  }

  return {
    reused_from: 'BK-03',
    asset_id: smAsset.asset_id,
    card: smAsset.vocab_id,
    title: smAsset.work_title,
    author: smAsset.author,
    glb_path: BK03_CLAY_POT.glb_path,
    scene_manifest_path: BK03_CLAY_POT.scene_manifest_path,
    attribution_path: BK03_CLAY_POT.attribution_path,
    sha256: actualSha,
    bytes: bytes.length,
    triangles: info.totalTriangleCount,
    vertices: smAsset.delivery.vertices,
    materials: mats.length,
    bounds,
    anchor: smAsset.anchor,
    placement: clayPotEntry.placement,
    license_id: smAsset.license_id,
    license_version: smAsset.license_version,
    license_url: smAsset.license_url,
    evidence_level: smAsset.evidence_level,
    rights_id: smAsset.rights_id,
    historical_id: smAsset.historical_id,
    depicted_era_range: smAsset.depicted_era_range,
    scene_era: smAsset.scene_era,
    disclosed_before_interaction: smAsset.disclosed_before_interaction,
    acquisition_cost_twd: smAsset.acquisition_cost_twd,
    fallback: smAsset.fallback_asset_id,
  };
}

async function inspectModel(assetKey, bytes, options = {}) {
  const spec = ASSET_SPECS[assetKey];
  const maxTriangles = options.maxTriangles ?? 12000;
  const maxMaterials = options.maxMaterials ?? 3;
  const maxBytes = options.maxBytes ?? 4000000;
  const maxTexturePx = options.maxTexturePx ?? 512;

  const info = await validateGlb(bytes);
  const doc = await io.readBinary(bytes);
  const root = doc.getRoot();
  const scene = root.listScenes()[0];
  const materials = root.listMaterials().map((m) => [m.getName(), m.getRoughnessFactor()]);
  const textures = root.listTextures().map((t) => ({
    name: t.getName(),
    size: t.getSize(),
    bytes: t.getImage()?.byteLength ?? 0,
  }));
  const bounds = getBounds(scene);
  const dims = bounds.max.map((v, i) => v - bounds.min[i]);

  if (bounds.min[1] < -0.002 || bounds.min[1] > 0.002) {
    throw Error(`grounded minY=${bounds.min[1]}`);
  }
  spec.expectedDims.forEach((expected, i) => {
    if (Math.abs(dims[i] / expected - 1) > spec.dimTol) {
      throw Error(`bounds axis ${i} got ${dims[i].toFixed(3)} expected ~${expected}`);
    }
  });

  const anchorNode = root.listNodes().find((n) => n.getName() === spec.anchorName);
  assert.deepEqual(anchorNode?.getTranslation(), spec.anchor, 'anchor');
  assert.ok(
    root.listNodes().some((n) => n.getName() === spec.nodeName && n.getMesh()),
    'mesh node'
  );

  if (
    info.totalTriangleCount > maxTriangles ||
    materials.length > maxMaterials ||
    bytes.length > maxBytes ||
    textures.some((t) => Math.max(...t.size) > maxTexturePx)
  ) {
    throw Error('budget');
  }
  if (textures.length === 0) throw Error('texture missing');

  return {
    bounds,
    anchor: spec.anchor,
    triangles: info.totalTriangleCount,
    materials: materials.length,
    pbr: materials,
    textures,
    bytes: bytes.length,
    sha256: hash(bytes),
  };
}

export async function check(sourceObj, assetKey, bytes, options = {}) {
  const spec = ASSET_SPECS[assetKey];
  const entry = Array.isArray(sourceObj?.assets)
    ? sourceObj.assets.find((a) => a.key === assetKey)
    : null;
  const labelId =
    entry?.id && entry.id.trim() ? entry.id.trim() : `${spec.card} (${spec.id})`;
  const fallback = spec.fallback;
  try {
    validateAssetMetadata(sourceObj, assetKey);
    return await inspectModel(assetKey, bytes, options);
  } catch (error) {
    throw Error(formatDiagnostic(labelId, error.message, fallback), { cause: error });
  }
}

// Deterministic procedural sRGB PNG textures (<= 512px) for distinct material reads.
const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));

async function makeRgbPng(width, height, pixelFn) {
  const buf = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = pixelFn(x, y, width, height);
      const idx = (y * width + x) * 3;
      buf[idx] = clampByte(r);
      buf[idx + 1] = clampByte(g);
      buf[idx + 2] = clampByte(b);
    }
  }
  return sharp(buf, { raw: { width, height, channels: 3 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function generateTextures() {
  const woodBark = await makeRgbPng(256, 256, (x, y, w, h) => {
    const u = (x / w) * Math.PI * 2;
    const v = (y / h) * Math.PI * 2;
    const grain =
      Math.sin(u * 14 + Math.sin(v * 3) * 1.4) * 18 +
      Math.cos(u * 29 + v * 2) * 10 +
      Math.sin(v * 6) * 8;
    const furrow = Math.sin(u * 7 + Math.cos(v * 2) * 0.9) < -0.65 ? -24 : 0;
    const knot = Math.max(0, 1 - Math.hypot((x - 140) * 0.055, (y - 96) * 0.032)) * -28;
    const delta = grain + furrow + knot;
    return [122 + delta, 84 + delta * 0.78, 52 + delta * 0.56];
  });

  const hempTwine = await makeRgbPng(256, 128, (x, y, w, h) => {
    const u = (x / w) * Math.PI * 2;
    const v = (y / h) * Math.PI * 2;
    const ply = Math.sin(u * 12 + v * 16) * 26 + Math.cos(u * 24 - v * 8) * 10;
    const fiber = Math.sin(u * 36 + v * 48) * 11;
    const d = ply + fiber;
    return [176 + d, 146 + d * 0.88, 102 + d * 0.7];
  });

  const ropeKnot = await makeRgbPng(256, 128, (x, y, w, h) => {
    const u = (x / w) * Math.PI * 2;
    const v = (y / h) * Math.PI * 2;
    const braidA = Math.sin(u * 10 + v * 12);
    const braidB = Math.sin(u * 10 - v * 12);
    const ridge = (braidA * braidB) * 26 + Math.sin(u * 20 + v * 24) * 10;
    const weaveShadow = Math.abs(braidA) < 0.22 ? -18 : 0;
    const d = ridge + weaveShadow;
    return [102 + d, 74 + d * 0.78, 46 + d * 0.6];
  });

  const bamboo = await makeRgbPng(256, 128, (x, y, w, h) => {
    const u = (x / w) * Math.PI * 2;
    const v = (y / h) * Math.PI * 2;
    const fibers = Math.sin(u * 32) * 10 + Math.cos(u * 64 + v) * 5;
    const nodeBand = Math.exp(-Math.pow((y % 64) - 32, 2) / 14) * -32;
    const sheen = Math.sin(v * 2) * 9;
    const d = fibers + nodeBand + sheen;
    return [188 + d, 152 + d * 0.84, 86 + d * 0.56];
  });

  const bucketStave = await makeRgbPng(256, 256, (x, y, w, h) => {
    const u = (x / w) * Math.PI * 2;
    const v = (y / h) * Math.PI * 2;
    // 10 vertical staves across the tile (u_scale=2 -> 20 staves matching bucket geometry)
    const stavePos = (x % 25.6) / 25.6;
    const seam = stavePos < 0.08 || stavePos > 0.92 ? -34 : 0;
    const staveIndex = Math.floor(x / 25.6);
    const staveTint = ((staveIndex * 37) % 19) - 9;
    const grain =
      Math.sin(u * 26 + Math.sin(v * 2 + staveIndex) * 0.7) * 14 +
      Math.sin(v * 9 + staveIndex * 1.7) * 7;
    const d = seam + staveTint + grain;
    return [162 + d, 112 + d * 0.78, 62 + d * 0.55];
  });

  return {
    'wood-bark.png': woodBark,
    'hemp-twine.png': hempTwine,
    'rope-knot.png': ropeKnot,
    'bamboo.png': bamboo,
    'bucket-stave.png': bucketStave,
  };
}

export async function build(outDir, options = {}) {
  const repoRoot = options.repoRoot ?? process.cwd();
  const currentSource =
    options.source ?? JSON.parse(readFileSync(join(repoRoot, SOURCE_PATH), 'utf8'));

  // 1. Validate metadata for both self-owned assets BEFORE running Blender
  for (const key of ['fishing-net', 'carrying-pole']) {
    const spec = ASSET_SPECS[key];
    const entry = Array.isArray(currentSource?.assets)
      ? currentSource.assets.find((a) => a.key === key)
      : null;
    const labelId = entry?.id && entry.id.trim() ? entry.id.trim() : `${spec.card} (${spec.id})`;
    try {
      validateAssetMetadata(currentSource, key);
    } catch (error) {
      throw Error(formatDiagnostic(labelId, error.message, spec.fallback), { cause: error });
    }
  }

  // 2. Verify BK-03 clay pot immutability (read-only lock; never writes to pipeline/release/)
  const clayPotReport = await validateClayPotReference(currentSource.clay_pot, repoRoot);

  // 3. Run Blender parametric generator (supported 4.0–4.5 LTS / 5.x)
  const blenderVersion = detectBlenderVersion();
  const tempDir = mkdtempSync(join(tmpdir(), 'gear-blender-'));
  const parentBuffers = {};
  try {
    const scriptPath = resolve(repoRoot, 'pipeline/gear/gear.py');
    execFileSync(
      'blender',
      [
        '-b',
        '-t',
        '2',
        '--factory-startup',
        '--python-exit-code',
        '1',
        '-P',
        scriptPath,
        '--',
        tempDir,
      ],
      { stdio: 'pipe' }
    );
    for (const key of ['fishing-net', 'carrying-pole']) {
      parentBuffers[key] = readFileSync(join(tempDir, `${key}.parent.glb`));
    }
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }

  // 4. Generate deterministic procedural PNG textures (<= 512px)
  const textures = await generateTextures();
  const outputs = { ...textures };
  const scriptSha = hashScriptFile(join(repoRoot, 'pipeline/gear/gear.py'));

  await MeshoptSimplifier.ready;

  const assetReports = {};
  for (const key of ['fishing-net', 'carrying-pole']) {
    const spec = ASSET_SPECS[key];
    const entry = currentSource.assets.find((a) => a.key === key);
    const parentBytes = parentBuffers[key];
    const parentInfo = await validateGlb(parentBytes);
    outputs[`${key}.parent.glb`] = parentBytes;

    const report = {
      ...entry,
      script_sha256: scriptSha,
      parent: {
        file: `${key}.parent.glb`,
        triangles: parentInfo.totalTriangleCount,
        bytes: parentBytes.length,
        sha256: hash(parentBytes),
      },
    };

    for (const level of ['high', 'low']) {
      const doc = await io.readBinary(parentBytes);
      const root = doc.getRoot();
      const scene = root.listScenes()[0];

      for (const mat of root.listMaterials()) {
        const texFile = spec.materialTextures[mat.getName()];
        if (texFile && textures[texFile]) {
          const tex = doc
            .createTexture(texFile.replace(/\.png$/, ''))
            .setImage(textures[texFile])
            .setMimeType('image/png');
          mat.setBaseColorTexture(tex);
          mat.setBaseColorFactor([1, 1, 1, 1]);
          mat.setMetallicFactor(0);
        }
      }

      const modelNode = scene.listChildren()[0];
      // Rehearse rotated/oversized import fixture with textures attached
      modelNode.setRotation([0, 1, 0, 0]).setScale([100, 100, 100]);
      const discardNode = doc.createNode('discard-camera');
      scene.addChild(discardNode);
      if (level === 'high') {
        const fixtureBytes = await io.writeBinary(doc);
        const fixtureInfo = await validateGlb(fixtureBytes);
        outputs[`${key}.fixture.glb`] = fixtureBytes;
        report.fixture = {
          file: `${key}.fixture.glb`,
          triangles: fixtureInfo.totalTriangleCount,
          bytes: fixtureBytes.length,
          sha256: hash(fixtureBytes),
        };
      }

      // Normalize back to canonical scale/orientation and remove fixture node
      discardNode.dispose();
      modelNode.setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
      await doc.transform(dedup(), prune(), weld());

      if (level === 'low') {
        await doc.transform(
          weld(),
          simplify({
            simplifier: MeshoptSimplifier,
            ratio: spec.simplifyRatio,
            error: spec.simplifyError,
          }),
          weld(),
          prune()
        );
      }

      scene.addChild(doc.createNode(spec.anchorName).setTranslation(spec.anchor));
      const glbBytes = await io.writeBinary(doc);
      const inspected = await check(currentSource, key, glbBytes);
      report[level] = {
        file: `${key}.${level}.glb`,
        ...inspected,
      };
      outputs[`${key}.${level}.glb`] = glbBytes;
    }

    assetReports[key] = report;
  }

  assetReports['clay-pot'] = clayPotReport;

  const manifest = {
    schema_version: 'bundle-e-gear-manifest/1.0',
    ticket: currentSource.ticket,
    date: '2026-12-28',
    blender_version: blenderVersion,
    supported_blender_range: SUPPORTED_BLENDER_RANGE,
    textures: Object.fromEntries(
      Object.entries(textures).map(([name, buf]) => [
        name,
        { bytes: buf.length, sha256: hash(buf) },
      ])
    ),
    assets: assetReports,
  };

  outputs['manifest.json'] = Buffer.from(JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  mkdirSync(outDir, { recursive: true });
  for (const [name, data] of Object.entries(outputs)) {
    writeFileSync(join(outDir, name), data);
  }
  return manifest;
}

// Atomic publish with backup & rollback on failure.
export function publish(stage, files, move = renameSync) {
  const backup = mkdtempSync('.gear-backup-');
  const replaced = [];
  try {
    for (const file of files) {
      mkdirSync(dirname(file), { recursive: true });
      const prior = existsSync(file) ? join(backup, file) : null;
      if (prior) {
        mkdirSync(dirname(prior), { recursive: true });
        cpSync(file, prior);
      }
      move(join(stage, file), file);
      replaced.push({ file, prior });
    }
  } catch (error) {
    const failed = [];
    for (const { file, prior } of replaced.reverse()) {
      try {
        if (prior) renameSync(prior, file);
        else if (existsSync(file)) rmSync(file);
      } catch (rollbackErr) {
        failed.push(rollbackErr);
      }
    }
    if (failed.length) {
      throw new AggregateError([error, ...failed], 'rollback failed, retained ' + backup);
    }
    rmSync(backup, { recursive: true, force: true });
    throw error;
  }
  rmSync(backup, { recursive: true, force: true });
}

async function release() {
  const stage = mkdtempSync('.gear-stage-');
  try {
    const outRel = 'assets/gear';
    const report = await build(join(stage, outRel));
    const files = readdirSync(join(stage, outRel))
      .sort()
      .map((name) => join(outRel, name));
    publish(stage, files);
    console.log(
      JSON.stringify(
        {
          published: files.length,
          'fishing-net': {
            high: report.assets['fishing-net'].high.triangles,
            low: report.assets['fishing-net'].low.triangles,
            sha256_high: report.assets['fishing-net'].high.sha256,
            sha256_low: report.assets['fishing-net'].low.sha256,
          },
          'carrying-pole': {
            high: report.assets['carrying-pole'].high.triangles,
            low: report.assets['carrying-pole'].low.triangles,
            sha256_high: report.assets['carrying-pole'].high.sha256,
            sha256_low: report.assets['carrying-pole'].low.sha256,
          },
          'clay-pot': {
            reused_from: report.assets['clay-pot'].reused_from,
            sha256: report.assets['clay-pot'].sha256,
            triangles: report.assets['clay-pot'].triangles,
          },
        },
        null,
        2
      )
    );
  } catch (error) {
    console.error(error.message.replaceAll('\n', ' '));
    process.exitCode = 1;
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await release();
}
