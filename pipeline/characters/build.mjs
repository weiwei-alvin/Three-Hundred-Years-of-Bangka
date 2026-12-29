import { NodeIO, getBounds } from '@gltf-transform/core';
import { dedup, prune, simplify, weld } from '@gltf-transform/functions';
import { validateBytes } from 'gltf-validator';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import assert from 'node:assert/strict';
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
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildCharacterDocument, CHARACTER_KEYS } from './geometry.mjs';

// Deterministic PNG output across repeated runs
sharp.concurrency(1);

export { CHARACTER_KEYS };

const SOURCE_PATH = 'pipeline/characters/source.json';
export const source = JSON.parse(readFileSync(SOURCE_PATH, 'utf8'));

const REQUIRED_RIGHTS = ['commercial', 'adapt', 'web-redistribute', 'AI-assisted'];
const ALLOWED_LICENSE = 'SELF-OWNED-PROJECT/internal-v1';
const ALLOWED_PERIOD = 'Qing Taiwan 1700s-1800s (inferred)';

const io = new NodeIO();
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

export function normalizeLf(data) {
  const text = typeof data === 'string' ? data : data.toString('utf8');
  return Buffer.from(text.replace(/\r\n/g, '\n').replace(/\r/g, '\n'), 'utf8');
}

export function hashTextLf(data) {
  return sha256(normalizeLf(data));
}

export function hashScriptFile(filePath = 'pipeline/characters/geometry.mjs') {
  return hashTextLf(readFileSync(filePath));
}

const formatDiagnostic = (id, reason, fallback) => `${id} ${reason} → ${fallback}`;

async function validateGlb(bytes) {
  let report;
  try {
    report = await validateBytes(bytes);
  } catch (err) {
    throw new Error(`GLB ${err?.message || String(err)}`);
  }
  const { issues, info } = report;
  if (issues.numErrors + issues.numWarnings !== 0) {
    throw new Error(`GLB ${JSON.stringify(issues.messages)}`);
  }
  return info;
}

function validateCharacterMetadata(entries, targetKey) {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('missing characters');
  }
  const seenIds = new Set();
  const seenKeys = new Set();
  for (const item of entries) {
    if (item?.id) {
      if (seenIds.has(item.id)) throw new Error(`duplicate id ${item.id}`);
      seenIds.add(item.id);
    }
    if (item?.key) {
      if (seenKeys.has(item.key)) throw new Error(`duplicate key ${item.key}`);
      seenKeys.add(item.key);
    }
  }

  const item = entries.find((c) => c.key === targetKey);
  if (!item) throw new Error(`missing character ${targetKey}`);
  if (!item.id?.trim()) throw new Error('id');
  if (item.cost !== 0) throw new Error('cost');
  if (item.license !== ALLOWED_LICENSE) throw new Error(`license (${item.license || 'missing'})`);
  assert.deepEqual(item.rights, REQUIRED_RIGHTS, 'rights');
  if (!item.author?.trim() || /^(tbd|unknown|ai)$/i.test(item.author.trim())) {
    throw new Error('author');
  }
  if (item.texture !== true || !Array.isArray(item.textures) || item.textures.length !== 3) {
    throw new Error('texture');
  }
  if (item.period !== ALLOWED_PERIOD) throw new Error('period');
  if (item.evidence_level !== '推定') throw new Error('evidence_level');
  if (item.interactive !== false) throw new Error('interactive must be false');
  if (item.card !== null) throw new Error('card must be null');
  if (item.scoring !== false) throw new Error('scoring must be false');
  if (!item.fallback?.trim()) throw new Error('fallback');
  if (item.source !== 'pipeline/characters/geometry.mjs') throw new Error('source');
  for (const f of ['title', 'history', 'date', 'changes']) {
    if (!item[f]?.trim()) throw new Error(f);
  }
  const hc = item.historical_classification;
  if (!hc || !hc.fact?.trim() || !hc.inferred?.trim() || !hc.illustrative?.trim()) {
    throw new Error('historical_classification');
  }
  assert.deepEqual(item.anchor, [0, 0, 0], 'anchor');
  return item;
}

function inspectIdleAnimation(root, characterKey) {
  const anims = root.listAnimations();
  if (anims.length === 0) throw new Error('missing idle animation');
  const idle = anims.find((a) => a.getName() === 'idle') || anims[0];
  let maxTime = 0;
  const rootNode = root.listNodes().find((n) => n.getName() === `character-${characterKey}`);
  if (!rootNode) throw new Error(`missing root node character-${characterKey}`);

  for (const ch of idle.listChannels()) {
    const target = ch.getTargetNode();
    if (target === rootNode && ch.getTargetPath() === 'translation') {
      const arr = ch.getSampler()?.getOutput()?.getArray();
      if (arr) {
        for (let i = 0; i < arr.length; i++) {
          if (Math.abs(arr[i]) > 1e-4) {
            throw new Error(`root drift detected in animation (${arr[i]})`);
          }
        }
      }
    }
    const tArr = ch.getSampler()?.getInput()?.getArray();
    if (tArr && tArr.length > 0) {
      maxTime = Math.max(maxTime, tArr[tArr.length - 1]);
    }
  }
  if (maxTime <= 0) throw new Error('invalid idle animation duration');
  return {
    clip: idle.getName(),
    durationSec: Number(maxTime.toFixed(3)),
    channels: idle.listChannels().length,
  };
}

async function inspectModel(item, bytes, options = {}) {
  const limit = options.maxTriangles ?? 12000;
  const maxMaterials = options.maxMaterials ?? 3;
  const maxBytes = options.maxBytes ?? 4_000_000;
  const maxTexturePx = options.maxTexturePx ?? 512;

  const info = await validateGlb(bytes);
  const doc = await io.readBinary(bytes);
  const root = doc.getRoot();
  const scene = root.listScenes()[0];
  const materials = root.listMaterials().map((m) => [m.getName(), Number(m.getRoughnessFactor().toFixed(3))]);
  const textures = root.listTextures().map((t) => ({
    name: t.getName(),
    size: t.getSize(),
    bytes: t.getImage()?.byteLength ?? 0,
  }));
  const bounds = getBounds(scene);
  const dims = bounds.max.map((v, i) => Number((v - bounds.min[i]).toFixed(4)));

  if (Math.abs(bounds.min[1]) > 0.002) {
    throw new Error(`grounded minY=${bounds.min[1].toFixed(4)}`);
  }
  const height = dims[1];
  if (height < 1.55 || height > 1.85) {
    throw new Error(`height ${height} outside [1.55, 1.85]`);
  }

  const anchorNode = root.listNodes().find((n) => n.getName() === `${item.key}-anchor`);
  assert.deepEqual(anchorNode?.getTranslation(), item.anchor, 'anchor');

  const animInfo = inspectIdleAnimation(root, item.key);

  if (
    info.totalTriangleCount > limit ||
    materials.length > maxMaterials ||
    bytes.length > maxBytes ||
    textures.some((t) => Math.max(...t.size) > maxTexturePx)
  ) {
    throw new Error('budget');
  }
  if (textures.length !== 3) throw new Error(`texture count ${textures.length} != 3`);

  return {
    bounds: {
      min: bounds.min.map((v) => Number(v.toFixed(4))),
      max: bounds.max.map((v) => Number(v.toFixed(4))),
    },
    dimensions: dims,
    anchor: item.anchor,
    triangles: info.totalTriangleCount,
    materials: materials.length,
    pbr: materials,
    textures,
    animation: animInfo,
    bytes: bytes.length,
    sha256: sha256(bytes),
  };
}

export async function check(entries, bytesByKey, options = {}) {
  const limit = typeof options === 'number' ? options : (options.maxTriangles ?? 12000);
  const reports = {};
  for (const key of CHARACTER_KEYS) {
    const entry = Array.isArray(entries) ? entries.find((c) => c.key === key) : null;
    const id = entry?.id?.trim() ? entry.id.trim() : `character-${key}`;
    const fallback = entry?.fallback?.trim() ? entry.fallback.trim() : 'none (ambient character omitted in simple/fallback mode)';
    try {
      const validItem = validateCharacterMetadata(entries, key);
      const bytes = bytesByKey?.[key];
      if (!bytes) throw new Error('GLB missing');
      reports[key] = await inspectModel(validItem, bytes, { maxTriangles: limit });
    } catch (err) {
      throw new Error(formatDiagnostic(id, err.message, fallback), { cause: err });
    }
  }
  return reports;
}

// Deterministic procedural 256x256 sRGB PNG textures matching UV bands in geometry.mjs
const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));

function hash2(x, y, seed) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

async function makeBandTexture(bandFn) {
  const W = 256;
  const H = 256;
  const buf = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const [r, g, b] = bandFn(x, y, u, v);
      const idx = (y * W + x) * 3;
      buf[idx] = clampByte(r);
      buf[idx + 1] = clampByte(g);
      buf[idx + 2] = clampByte(b);
    }
  }
  return sharp(buf, { raw: { width: W, height: H, channels: 3 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

function makeClothTexture(mainRgb, secRgb, trimRgb, seed) {
  return makeBandTexture((x, y, u, v) => {
    const weave =
      ((Math.sin(x * 0.9) + Math.cos(y * 0.9)) * 0.5) * 6 +
      (hash2(x >> 1, y >> 1, seed) - 0.5) * 10 +
      Math.sin(u * Math.PI * 8 + v * Math.PI * 2) * 3;
    const base = v < 0.52 ? mainRgb : v < 0.84 ? secRgb : trimRgb;
    return [base[0] + weave, base[1] + weave * 0.95, base[2] + weave * 0.9];
  });
}

async function generateTextures() {
  const skinHair = await makeBandTexture((x, y, u, v) => {
    const noise = (hash2(x >> 1, y >> 1, 101) - 0.5) * 7;
    if (v < 0.45) {
      // Warm sun-tanned skin tone
      const blush = Math.sin(u * Math.PI * 2) * 3;
      return [207 + noise + blush, 157 + noise * 0.85, 120 + noise * 0.75];
    }
    if (v < 0.78) {
      // Black hair / queue braid / satin skullcap
      const strand = Math.sin(x * 0.65) * 4;
      return [34 + noise * 0.4 + strand, 30 + noise * 0.4 + strand, 28 + noise * 0.4 + strand];
    }
    // Dark cloth shoe / sandal sole accent
    const grain = Math.sin(y * 0.75) * 5;
    return [62 + noise + grain, 52 + noise + grain, 44 + noise + grain];
  });

  const clothPorter = await makeClothTexture([78, 103, 122], [61, 56, 50], [184, 161, 125], 201);
  const clothFisherman = await makeClothTexture([44, 72, 94], [89, 66, 48], [191, 160, 108], 202);
  const clothPilgrim = await makeClothTexture([78, 93, 107], [43, 51, 61], [138, 126, 104], 203);
  const clothMerchant = await makeClothTexture([196, 174, 134], [89, 46, 40], [44, 34, 31], 204);

  const bambooWood = await makeBandTexture((x, y, u, v) => {
    const noise = (hash2(x >> 1, y >> 1, 301) - 0.5) * 8;
    if (v < 0.42) {
      // Woven golden bamboo douli / baskets
      const wA = Math.sin(x * 0.45) * 10;
      const wB = Math.sin(y * 0.45) * 10;
      const cell = ((Math.floor(x / 7) + Math.floor(y / 7)) % 2 === 0 ? wA : wB);
      return [196 + cell + noise, 158 + cell * 0.85 + noise, 94 + cell * 0.65 + noise];
    }
    if (v < 0.74) {
      // Curved bamboo pole / warm timber
      const grain = Math.sin(x * 0.25 + Math.sin(y * 0.08) * 1.2) * 12;
      const node = Math.abs((y % 48) - 24) < 2 ? -24 : 0;
      return [162 + grain + node + noise, 118 + grain * 0.8 + node + noise, 66 + grain * 0.6 + node + noise];
    }
    // Hemp twine / coiled net / cloth wrap
    const ply = Math.sin(x * 0.55 + y * 0.55) * 12;
    return [142 + ply + noise, 118 + ply * 0.88 + noise, 84 + ply * 0.72 + noise];
  });

  const incenseWood = await makeBandTexture((x, y, u, v) => {
    const noise = (hash2(x >> 1, y >> 1, 401) - 0.5) * 7;
    if (v < 0.42) {
      // Warm lacquered wood (abacus frame, incense stem)
      const grain = Math.sin(x * 0.3 + Math.sin(y * 0.09)) * 10;
      return [132 + grain + noise, 78 + grain * 0.75 + noise, 42 + grain * 0.55 + noise];
    }
    if (v < 0.74) {
      // Red-umber incense shaft & abacus beads
      const ridge = Math.sin(y * 0.5) * 8;
      return [154 + ridge + noise, 66 + ridge * 0.6 + noise, 46 + ridge * 0.5 + noise];
    }
    // Pale ash / ledger paper / dark bead trim
    const fibers = Math.sin(x * 0.4) * 5 + Math.cos(y * 0.6) * 4;
    return [218 + fibers + noise, 206 + fibers + noise, 180 + fibers + noise];
  });

  return {
    'skin-hair.png': skinHair,
    'cloth-porter.png': clothPorter,
    'cloth-fisherman.png': clothFisherman,
    'cloth-pilgrim.png': clothPilgrim,
    'cloth-merchant.png': clothMerchant,
    'bamboo-wood.png': bambooWood,
    'incense-wood.png': incenseWood,
  };
}

const MATERIAL_TEXTURE_MAP = {
  porter: ['skin-hair.png', 'cloth-porter.png', 'bamboo-wood.png'],
  fisherman: ['skin-hair.png', 'cloth-fisherman.png', 'bamboo-wood.png'],
  pilgrim: ['skin-hair.png', 'cloth-pilgrim.png', 'incense-wood.png'],
  merchant: ['skin-hair.png', 'cloth-merchant.png', 'incense-wood.png'],
};

const SIMPLIFY_RATIO = {
  porter: 0.40,
  fisherman: 0.40,
  pilgrim: 0.42,
  merchant: 0.40,
};

function sanitizePrimitives(root, recomputeNormals = false) {
  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      const idx = prim.getIndices();
      const posArr = pos?.getArray();
      if (posArr && idx) {
        const oldIdx = idx.getArray();
        const kept = [];
        for (let i = 0; i + 2 < oldIdx.length; i += 3) {
          const a = oldIdx[i];
          const b = oldIdx[i + 1];
          const c = oldIdx[i + 2];
          if (a === b || b === c || a === c) continue;
          const ax = posArr[a * 3], ay = posArr[a * 3 + 1], az = posArr[a * 3 + 2];
          const e1x = posArr[b * 3] - ax, e1y = posArr[b * 3 + 1] - ay, e1z = posArr[b * 3 + 2] - az;
          const e2x = posArr[c * 3] - ax, e2y = posArr[c * 3 + 1] - ay, e2z = posArr[c * 3 + 2] - az;
          const cx = e1y * e2z - e1z * e2y;
          const cy = e1z * e2x - e1x * e2z;
          const cz = e1x * e2y - e1y * e2x;
          if (cx * cx + cy * cy + cz * cz > 1e-14) kept.push(a, b, c);
        }
        if (kept.length !== oldIdx.length && kept.length > 0) {
          idx.setArray(oldIdx instanceof Uint32Array ? new Uint32Array(kept) : new Uint16Array(kept));
        }
      }
      if (recomputeNormals && posArr && idx) {
        const idxs = idx.getArray();
        const accN = new Float32Array(posArr.length);
        for (let i = 0; i + 2 < idxs.length; i += 3) {
          const a = idxs[i], b = idxs[i + 1], c = idxs[i + 2];
          const ax = posArr[a * 3], ay = posArr[a * 3 + 1], az = posArr[a * 3 + 2];
          const e1x = posArr[b * 3] - ax, e1y = posArr[b * 3 + 1] - ay, e1z = posArr[b * 3 + 2] - az;
          const e2x = posArr[c * 3] - ax, e2y = posArr[c * 3 + 1] - ay, e2z = posArr[c * 3 + 2] - az;
          const nx = e1y * e2z - e1z * e2y;
          const ny = e1z * e2x - e1x * e2z;
          const nz = e1x * e2y - e1y * e2x;
          for (const vi of [a, b, c]) {
            accN[vi * 3] += nx;
            accN[vi * 3 + 1] += ny;
            accN[vi * 3 + 2] += nz;
          }
        }
        for (let i = 0; i < accN.length; i += 3) {
          const len = Math.hypot(accN[i], accN[i + 1], accN[i + 2]);
          if (!Number.isFinite(len) || len < 1e-6) {
            accN[i] = 0;
            accN[i + 1] = 1;
            accN[i + 2] = 0;
          } else {
            accN[i] /= len;
            accN[i + 1] /= len;
            accN[i + 2] /= len;
          }
        }
        const normAttr = prim.getAttribute('NORMAL');
        if (normAttr) {
          normAttr.setArray(accN);
        }
      } else {
        const norm = prim.getAttribute('NORMAL');
        const normArr = norm?.getArray();
        if (normArr) {
          let changed = false;
          for (let i = 0; i < normArr.length; i += 3) {
            const nx = normArr[i], ny = normArr[i + 1], nz = normArr[i + 2];
            const len = Math.hypot(nx, ny, nz);
            if (!Number.isFinite(len) || len < 1e-6) {
              normArr[i] = 0; normArr[i + 1] = 1; normArr[i + 2] = 0; changed = true;
            } else if (Math.abs(len - 1) > 1e-4) {
              normArr[i] = nx / len; normArr[i + 1] = ny / len; normArr[i + 2] = nz / len; changed = true;
            }
          }
          if (changed) norm.setArray(normArr);
        }
      }
    }
  }
}

export async function build(outDir, options = {}) {
  const repoRoot = options.repoRoot ?? process.cwd();
  const currentSource =
    options.source ?? JSON.parse(readFileSync(join(repoRoot, SOURCE_PATH), 'utf8'));

  // 1. Validate metadata for all 4 characters up front
  for (const key of CHARACTER_KEYS) {
    const entry = currentSource.characters?.find((c) => c.key === key);
    try {
      validateCharacterMetadata(currentSource.characters, key);
    } catch (err) {
      throw new Error(
        formatDiagnostic(entry?.id || key, err.message, entry?.fallback || 'none'),
        { cause: err },
      );
    }
  }

  // 2. Deterministic procedural textures
  const textures = await generateTextures();
  const outputs = { ...textures };
  const scriptSha = hashScriptFile(join(repoRoot, 'pipeline/characters/geometry.mjs'));

  await MeshoptSimplifier.ready;

  const characterReports = {};

  for (const key of CHARACTER_KEYS) {
    const entry = currentSource.characters.find((c) => c.key === key);
    const parentDoc = buildCharacterDocument(key);
    const parentBytes = await io.writeBinary(parentDoc);
    const parentInfo = await validateGlb(parentBytes);
    outputs[`${key}.parent.glb`] = parentBytes;

    const report = {
      ...entry,
      script_sha256: scriptSha,
      parent: {
        file: `${key}.parent.glb`,
        triangles: parentInfo.totalTriangleCount,
        bytes: parentBytes.length,
        sha256: sha256(parentBytes),
      },
    };

    const texNames = MATERIAL_TEXTURE_MAP[key];

    for (const level of ['high', 'low']) {
      const doc = await io.readBinary(parentBytes);
      const root = doc.getRoot();
      const scene = root.listScenes()[0];

      // Attach 3 deterministic sRGB PNG textures to the 3 PBR materials
      const matList = root.listMaterials();
      for (let i = 0; i < matList.length; i++) {
        const texFile = texNames[i];
        const tex = doc
          .createTexture(texFile.replace(/\.png$/, ''))
          .setImage(textures[texFile])
          .setMimeType('image/png');
        matList[i].setBaseColorTexture(tex).setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0);
      }

      // Rehearse rotated/oversized import fixture with discard-camera on high pass
      const charRoot = scene.listChildren()[0];
      charRoot.setRotation([0, 1, 0, 0]).setScale([100, 100, 100]);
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
          sha256: sha256(fixtureBytes),
        };
      }
      discardNode.dispose();
      charRoot.setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);

      await doc.transform(dedup(), prune());

      if (level === 'low') {
        await doc.transform(
          weld({ tolerance: 0.002 }),
          simplify({
            simplifier: MeshoptSimplifier,
            ratio: SIMPLIFY_RATIO[key],
            error: 0.038,
          }),
          dedup(),
          prune(),
        );
        sanitizePrimitives(root, true);
      }

      // Ground check safety: ensure static legs remain grounded at y = 0 within tolerance
      scene.addChild(doc.createNode(`${key}-anchor`).setTranslation(entry.anchor));
      const glbBytes = await io.writeBinary(doc);
      const inspected = await inspectModel(entry, glbBytes);
      report[level] = {
        file: `${key}.${level}.glb`,
        ...inspected,
      };
      outputs[`${key}.${level}.glb`] = glbBytes;
    }

    characterReports[key] = report;
  }

  const manifest = {
    schema_version: 'bk38-characters-manifest/1.0',
    ticket: currentSource.ticket,
    date: currentSource.date,
    generator: 'pure-node (@gltf-transform/core 4.5.1 + meshoptimizer 1.3.0 + sharp 0.35.6)',
    script: 'pipeline/characters/geometry.mjs',
    scriptSha256: scriptSha,
    textures: Object.fromEntries(
      Object.entries(textures).map(([name, buf]) => [
        name,
        { size: [256, 256], bytes: buf.length, sha256: sha256(buf) },
      ]),
    ),
    characters: characterReports,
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
  const backup = mkdtempSync('.characters-backup-');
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
  } catch (err) {
    const failed = [];
    for (const { file, prior } of replaced.reverse()) {
      try {
        if (prior) renameSync(prior, file);
        else if (existsSync(file)) rmSync(file);
      } catch (rErr) {
        failed.push(rErr);
      }
    }
    if (failed.length) {
      throw new AggregateError([err, ...failed], `rollback failed, retained ${backup}`);
    }
    rmSync(backup, { recursive: true, force: true });
    throw err;
  }
  rmSync(backup, { recursive: true, force: true });
}

async function release() {
  const stage = mkdtempSync('.characters-stage-');
  try {
    const outRel = 'assets/characters';
    const report = await build(join(stage, outRel));
    const files = readdirSync(join(stage, outRel))
      .sort()
      .map((name) => join(outRel, name));
    publish(stage, files);
    console.log(
      JSON.stringify(
        {
          published: files.length,
          characters: Object.fromEntries(
            CHARACTER_KEYS.map((k) => [
              k,
              {
                highTris: report.characters[k].high.triangles,
                lowTris: report.characters[k].low.triangles,
                highBytes: report.characters[k].high.bytes,
                lowBytes: report.characters[k].low.bytes,
                height: report.characters[k].high.dimensions[1],
                durationSec: report.characters[k].high.animation.durationSec,
                sha256_high: report.characters[k].high.sha256,
                sha256_low: report.characters[k].low.sha256,
              },
            ]),
          ),
        },
        null,
        2,
      ),
    );
  } catch (err) {
    console.error(err.message.replaceAll('\n', ' '));
    process.exitCode = 1;
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await release();
}
