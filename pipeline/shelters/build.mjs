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
import { NodeIO, getBounds } from '@gltf-transform/core';
import { dedup, normals, prune, simplify, weld } from '@gltf-transform/functions';
import { validateBytes } from 'gltf-validator';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

// Ensure deterministic PNG compression across repeated builds
sharp.concurrency(1);

export const VARIANTS = ['thatched-hut', 'straw-shed'];
export const SUPPORTED_BLENDER_RANGE =
  '4.0–4.5 LTS (RNA-compatible with 4.2+ export_vertex_color & 5.x; canonical build 4.0.2)';
export const source = JSON.parse(readFileSync('pipeline/shelters/source.json', 'utf8'));

export function detectBlenderVersion() {
  const out = execFileSync('blender', ['--version'], { encoding: 'utf8' });
  const match = out.match(/Blender\s+([0-9]+\.[0-9]+(?:\.[0-9]+)?)/i);
  return match ? match[1] : out.split('\n')[0].trim();
}

const io = new NodeIO();
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

export function normalizeLf(data) {
  const text = typeof data === 'string' ? data : data.toString('utf8');
  return Buffer.from(text.replace(/\r\n/g, '\n').replace(/\r/g, '\n'), 'utf8');
}

export function hashTextLf(data) {
  return sha256(normalizeLf(data));
}

export function hashScriptFile(filePath = 'pipeline/shelters/shelters.py') {
  return hashTextLf(readFileSync(filePath));
}

const EXPECTED_BY_VARIANT = {
  'thatched-hut': {
    id: 'act1-structure-thatched-hut-v1',
    card: 'act1-thatched-hut',
    fallback: 'bank() / act1-thatched-hut',
    anchor: [0, 0.08, 2.52],
    ringRadius: 1.09,
  },
  'straw-shed': {
    id: 'act1-structure-straw-shed-v1',
    card: 'act1-straw-shed',
    fallback: 'bank() / act1-straw-shed',
    anchor: [0, 0.08, 2.52],
    ringRadius: 1.09,
  },
};

const REQUIRED_RIGHTS = ['commercial', 'adapt', 'web-redistribute', 'AI-assisted'];
const ALLOWED_LICENSE = 'SELF-OWNED-PROJECT/internal-v1';
const ALLOWED_PERIOD = 'early 1700s (inferred)';

function formatError(item, reason) {
  const expected = EXPECTED_BY_VARIANT[item?.variant] || EXPECTED_BY_VARIANT['thatched-hut'];
  const id = item?.id?.trim() ? item.id : expected.id;
  const fallback = item?.fallback?.trim() ? item.fallback : expected.fallback;
  return `${id} ${reason} → ${fallback}`;
}

function boxesOverlap2D(a, b) {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

async function validateGlb(bytes) {
  const { issues, info } = await validateBytes(bytes).catch((err) => {
    throw new Error(`GLB ${err.message || err}`);
  });
  assert.equal(
    issues.numErrors + issues.numWarnings,
    0,
    `GLB ${JSON.stringify(issues.messages)}`
  );
  return info;
}

function validateMetadata(entries) {
  if (!Array.isArray(entries) || entries.length !== VARIANTS.length) {
    const first = Array.isArray(entries) ? entries[0] : entries;
    throw new Error(formatError(first, 'duplicate or missing id'));
  }
  const seenIds = new Set();
  const seenVariants = new Set();
  for (const item of entries) {
    const expected = EXPECTED_BY_VARIANT[item?.variant];
    if (!expected) {
      throw new Error(formatError(item, 'variant'));
    }
    if (!item.id?.trim()) {
      throw new Error(formatError(item, 'id'));
    }
    if (seenIds.has(item.id) || seenVariants.has(item.variant)) {
      throw new Error(formatError(item, 'duplicate id'));
    }
    seenIds.add(item.id);
    seenVariants.add(item.variant);

    if (item.id !== expected.id) throw new Error(formatError(item, 'id'));
    if (!item.card?.trim() || item.card !== expected.card) {
      throw new Error(formatError(item, 'card'));
    }
    if (item.cost !== 0) throw new Error(formatError(item, 'cost'));
    if (item.license !== ALLOWED_LICENSE) {
      throw new Error(formatError(item, `license (${item.license || 'missing'})`));
    }
    if (!Array.isArray(item.rights) || JSON.stringify(item.rights) !== JSON.stringify(REQUIRED_RIGHTS)) {
      throw new Error(formatError(item, 'rights/license'));
    }
    if (!item.author?.trim()) throw new Error(formatError(item, 'author'));
    if (item.texture !== true) throw new Error(formatError(item, 'texture'));
    if (item.period !== ALLOWED_PERIOD) throw new Error(formatError(item, 'period'));
    if (!item.fallback?.trim() || item.fallback !== expected.fallback) {
      throw new Error(formatError(item, 'fallback'));
    }
    if (item.source !== 'pipeline/shelters/shelters.py') {
      throw new Error(formatError(item, 'source'));
    }
    for (const field of ['title', 'history', 'date', 'changes']) {
      if (!item[field]?.trim()) throw new Error(formatError(item, field));
    }
    if (JSON.stringify(item.anchor) !== JSON.stringify(expected.anchor)) {
      throw new Error(formatError(item, 'anchor'));
    }
    if (item.ringRadius !== expected.ringRadius) {
      throw new Error(formatError(item, 'ringRadius'));
    }
    if (!Array.isArray(item.collisionBoxes) || item.collisionBoxes.length < 4) {
      throw new Error(formatError(item, 'collisionBoxes'));
    }
    if (item.variant === 'thatched-hut') {
      if (!item.doorway || item.doorway.width < 1.2 || item.doorway.height < 1.95) {
        throw new Error(formatError(item, 'doorway'));
      }
    } else if (item.variant === 'straw-shed') {
      const openCore = { minX: -1.6, maxX: 1.6, minZ: -1.0, maxZ: 1.8 };
      for (const box of item.collisionBoxes) {
        if (boxesOverlap2D(box, openCore)) {
          throw new Error(formatError(item, `openCore blocked by ${box.id}`));
        }
      }
    }
  }
}

async function inspectVariantModel(item, bytes, limit = 12000) {
  try {
    const info = await validateGlb(bytes);
    const doc = await io.readBinary(bytes);
    const root = doc.getRoot();
    const scene = root.listScenes()[0];
    const materials = root.listMaterials().map((m) => [m.getName(), m.getRoughnessFactor()]);
    const textures = root.listTextures().map((t) => [t.getName(), t.getSize()]);
    const bounds = getBounds(scene);
    const width = bounds.max[0] - bounds.min[0];
    const height = bounds.max[1] - bounds.min[1];
    const depth = bounds.max[2] - bounds.min[2];

    if (Math.abs(bounds.min[1]) > 0.002) {
      throw new Error(`grounded min.y=${bounds.min[1].toFixed(4)}`);
    }
    if (width < 5.4 || width > 6.8 || depth < 4.4 || depth > 5.4 || height < 4.5 || height > 5.6) {
      throw new Error(`bounds ${width.toFixed(2)}x${height.toFixed(2)}x${depth.toFixed(2)}`);
    }

    const anchorNode = root.listNodes().find((n) => n.getName() === `${item.card}-anchor`);
    if (!anchorNode || JSON.stringify(anchorNode.getTranslation()) !== JSON.stringify(item.anchor)) {
      throw new Error('anchor');
    }
    if (!root.listNodes().some((n) => n.getName() === item.card && n.getMesh())) {
      throw new Error('mesh-node');
    }

    if (
      info.totalTriangleCount > limit ||
      materials.length > 3 ||
      bytes.length > 4_000_000 ||
      root.listTextures().some((t) => Math.max(...t.getSize()) > 512)
    ) {
      throw new Error(
        `budget (tris=${info.totalTriangleCount}/${limit}, mats=${materials.length}, bytes=${bytes.length})`
      );
    }
    assert.equal(root.listTextures().length, 3, 'textures');

    return {
      bounds,
      dimensions: [
        Number(width.toFixed(4)),
        Number(height.toFixed(4)),
        Number(depth.toFixed(4)),
      ],
      anchor: item.anchor,
      triangles: info.totalTriangleCount,
      materials: materials.length,
      pbr: materials,
      textures,
      bytes: bytes.length,
      sha256: sha256(bytes),
    };
  } catch (err) {
    throw new Error(formatError(item, err.message), { cause: err });
  }
}

export async function check(entries, bytesByVariant, limit = 12000) {
  validateMetadata(entries);
  const reports = {};
  for (const item of entries) {
    const bytes = bytesByVariant?.[item.variant];
    if (!bytes) {
      throw new Error(formatError(item, 'GLB missing'));
    }
    reports[item.variant] = await inspectVariantModel(item, bytes, limit);
  }
  return reports;
}

// Deterministic hash-noise helper for procedural textures
function hash2(x, y, seed) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

// 1. Thatch texture: layered golden-brown grass fibers & bundle shadow seams (512x512 sRGB)
async function makeThatchTexture() {
  const W = 512;
  const H = 512;
  const pixels = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) {
    // Horizontal course overlap shadow every 128px
    const tierPhase = (y % 128) / 128;
    const tierShadow = tierPhase < 0.14 ? 0.62 + (tierPhase / 0.14) * 0.38 : 1.0;
    for (let x = 0; x < W; x++) {
      // Fine vertical reed/straw fibers with slight sinusoidal sway
      const sway = Math.sin(y * 0.045 + x * 0.03) * 2.2;
      const sx = Math.floor(x + sway);
      const fiber = hash2(sx, Math.floor(y / 14), 17);
      const fine = hash2(x, Math.floor(y / 4), 29);
      const strand = Math.sin((x + sway) * 1.35 + fiber * 4.0) * 0.5 + 0.5;
      const shade = (0.74 + 0.24 * strand + 0.14 * (fiber - 0.5) + 0.08 * (fine - 0.5)) * tierShadow;
      const idx = (y * W + x) * 3;
      pixels[idx] = clampByte(206 * shade);
      pixels[idx + 1] = clampByte(158 * shade);
      pixels[idx + 2] = clampByte(84 * shade);
    }
  }
  return sharp(pixels, { raw: { width: W, height: H, channels: 3 } })
    .png({ compressionLevel: 9, palette: true, colours: 64, effort: 1, dither: 0 })
    .toBuffer();
}

// 2. Aged timber & bamboo grain texture (512x512 sRGB)
async function makeTimberTexture() {
  const W = 512;
  const H = 512;
  const pixels = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) {
    // Subtle bamboo node ring bands
    const nodeDist = Math.min(y % 128, 128 - (y % 128));
    const nodeShade = nodeDist < 5 ? 0.72 + (nodeDist / 5) * 0.28 : 1.0;
    for (let x = 0; x < W; x++) {
      const warp = Math.sin(y * 0.025 + Math.sin(x * 0.05) * 1.4) * 6.0;
      const grain = Math.sin((x + warp) * 0.42) * 0.5 + 0.5;
      const fine = hash2(x, Math.floor(y / 12), 41);
      const streak = Math.sin((x + warp * 0.4) * 1.9 + fine * 2.0) * 0.5 + 0.5;
      const shade = (0.70 + 0.22 * grain + 0.12 * streak + 0.08 * (fine - 0.5)) * nodeShade;
      const idx = (y * W + x) * 3;
      pixels[idx] = clampByte(132 * shade);
      pixels[idx + 1] = clampByte(88 * shade);
      pixels[idx + 2] = clampByte(48 * shade);
    }
  }
  return sharp(pixels, { raw: { width: W, height: H, channels: 3 } })
    .png({ compressionLevel: 9, palette: true, colours: 64, effort: 1, dither: 0 })
    .toBuffer();
}

// 3. Earthy mud-wattle plaster / woven reed & hemp texture (512x512 sRGB)
async function makePlasterRopeTexture() {
  const W = 512;
  const H = 512;
  const pixels = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      // Subtle woven bamboo-and-mud daub crosshatch + straw flecks
      const wx = Math.sin(x * 0.38) * 0.5 + 0.5;
      const wy = Math.sin(y * 0.38) * 0.5 + 0.5;
      const weave = ((Math.floor(x / 8) + Math.floor(y / 8)) % 2 === 0 ? wx : wy) * 0.16;
      const mud =
        0.5 * Math.sin(x * 0.03 + y * 0.02) +
        0.3 * Math.cos(x * 0.05 - y * 0.04) +
        0.2 * (hash2(Math.floor(x / 3), Math.floor(y / 3), 73) - 0.5);
      const fleck = hash2(x, y, 97) > 0.96 ? 0.16 : 0.0;
      const shade = 0.80 + weave + mud * 0.09 + fleck;
      const idx = (y * W + x) * 3;
      pixels[idx] = clampByte(188 * shade);
      pixels[idx + 1] = clampByte(156 * shade);
      pixels[idx + 2] = clampByte(114 * shade);
    }
  }
  return sharp(pixels, { raw: { width: W, height: H, channels: 3 } })
    .png({ compressionLevel: 9, palette: true, colours: 64, effort: 1, dither: 0 })
    .toBuffer();
}

export async function build(outDir) {
  validateMetadata(source);

  const [thatchPng, timberPng, plasterRopePng] = await Promise.all([
    makeThatchTexture(),
    makeTimberTexture(),
    makePlasterRopeTexture(),
  ]);

  const texturesByMat = {
    thatch: { name: 'thatch', file: 'thatch.png', bytes: thatchPng },
    timber: { name: 'timber', file: 'timber.png', bytes: timberPng },
    plaster_rope: { name: 'plaster-rope', file: 'plaster-rope.png', bytes: plasterRopePng },
  };

  const outputs = {
    'thatch.png': thatchPng,
    'timber.png': timberPng,
    'plaster-rope.png': plasterRopePng,
  };

  const scriptSha = hashScriptFile('pipeline/shelters/shelters.py');
  const blenderVersion = detectBlenderVersion();
  const manifest = {
    bundle: 'E',
    ticket: 'BK-11',
    script: 'pipeline/shelters/shelters.py',
    scriptSha256: scriptSha,
    blenderVersion,
    supportedBlenderRange: SUPPORTED_BLENDER_RANGE,
    textures: Object.fromEntries(
      Object.values(texturesByMat).map((t) => [
        t.file,
        { size: [512, 512], bytes: t.bytes.length, sha256: sha256(t.bytes) },
      ])
    ),
    variants: {},
  };

  await MeshoptSimplifier.ready;

  const tempDir = mkdtempSync(join(tmpdir(), 'shelters-blender-'));
  try {
    for (const item of source) {
      const variant = item.variant;
      const rawPath = join(tempDir, `${variant}.parent.glb`);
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
          resolve(item.source),
          '--',
          variant,
          rawPath,
        ],
        { stdio: 'pipe' }
      );

      const parentBytes = readFileSync(rawPath);
      const parentInfo = await validateGlb(parentBytes);
      outputs[`${variant}.parent.glb`] = parentBytes;

      const variantReport = {
        ...item,
        parentSha256: sha256(parentBytes),
        originalTriangles: parentInfo.totalTriangleCount,
      };

      for (const level of ['high', 'low']) {
        const doc = await io.readBinary(parentBytes);
        const root = doc.getRoot();
        const scene = root.listScenes()[0];

        // Attach deterministic procedural sRGB textures to exact 3 materials
        for (const mat of root.listMaterials()) {
          const spec = texturesByMat[mat.getName()];
          assert.ok(spec, `unexpected material ${mat.getName()} in ${variant}`);
          mat.setBaseColorFactor([1, 1, 1, 1]);
          mat.setBaseColorTexture(
            doc.createTexture(spec.name).setImage(spec.bytes).setMimeType('image/png')
          );
        }

        // Rehearse rotated/oversized import fixture with discard-camera, then normalize
        const model = scene.listChildren()[0];
        model.setRotation([0, 1, 0, 0]).setScale([100, 100, 100]);
        scene.addChild(doc.createNode('discard-camera'));
        if (level === 'high') {
          const fixtureBytes = await io.writeBinary(doc);
          await validateGlb(fixtureBytes);
          outputs[`${variant}.fixture.glb`] = fixtureBytes;
          variantReport.fixtureSha256 = sha256(fixtureBytes);
        }
        model.setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);

        await doc.transform(dedup(), prune(), weld());
        if (level === 'low') {
          for (const prim of model.getMesh().listPrimitives()) {
            prim.setAttribute('NORMAL', null);
          }
          await doc.transform(
            weld({ tolerance: 0.004 }),
            simplify({ simplifier: MeshoptSimplifier, ratio: 0.46, error: 0.025 }),
            normals(),
            dedup(),
            prune()
          );
        }

        scene.addChild(doc.createNode(`${item.card}-anchor`).setTranslation(item.anchor));
        const bytes = await io.writeBinary(doc);
        variantReport[level] = await inspectVariantModel(item, bytes, 12000);
        outputs[`${variant}.${level}.glb`] = bytes;
      }

      manifest.variants[variant] = variantReport;
    }
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }

  // Final cross-variant check before touching outDir
  await check(
    source,
    Object.fromEntries(VARIANTS.map((v) => [v, outputs[`${v}.high.glb`]])),
    12000
  );
  await check(
    source,
    Object.fromEntries(VARIANTS.map((v) => [v, outputs[`${v}.low.glb`]])),
    12000
  );

  mkdirSync(outDir, { recursive: true });
  outputs['manifest.json'] = `${JSON.stringify(manifest, null, 2)}\n`;
  for (const [name, data] of Object.entries(outputs)) {
    writeFileSync(join(outDir, name), data);
  }
  return manifest;
}

// Atomic publish with full rollback on failure (retains backup if rollback itself fails)
export function publish(stage, files, move = renameSync) {
  const backup = mkdtempSync('.shelters-backup-');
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
        else rmSync(file, { force: true });
      } catch (e) {
        failed.push(e);
      }
    }
    if (failed.length) {
      throw new AggregateError([error, ...failed], `rollback failed, retained ${backup}`);
    }
    rmSync(backup, { recursive: true, force: true });
    throw error;
  }
  rmSync(backup, { recursive: true, force: true });
}

async function main() {
  const stage = mkdtempSync('.shelters-stage-');
  try {
    const stageOut = join(stage, 'assets/shelters');
    const report = await build(stageOut);
    const files = readdirSync(stageOut)
      .sort()
      .map((name) => join('assets/shelters', name));
    publish(stage, files);
    console.log(
      JSON.stringify(
        {
          published: files.length,
          variants: Object.fromEntries(
            VARIANTS.map((v) => [
              v,
              {
                highTris: report.variants[v].high.triangles,
                lowTris: report.variants[v].low.triangles,
                highBytes: report.variants[v].high.bytes,
                lowBytes: report.variants[v].low.bytes,
                boundsHigh: report.variants[v].high.bounds,
                dimsHigh: report.variants[v].high.dimensions,
              },
            ])
          ),
        },
        null,
        2
      )
    );
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
