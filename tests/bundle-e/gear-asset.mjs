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
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { validateBytes } from 'gltf-validator';
import {
  BK03_CLAY_POT,
  build,
  check,
  hashScriptFile,
  hashTextLf,
  normalizeLf,
  publish,
  source,
  validateClayPotReference,
} from '../../pipeline/gear/build.mjs';

const io = new NodeIO();
const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const HASH_ONLY = process.argv.includes('--hash-only');

const EXPECTED_CLAY_POT_SHA =
  'a610a703caa26e6836ab99ca6c176a3f34679cd845e75133e89ac2abfced7f59';
const EXPECTED_CLAY_POT_BYTES = 76240;
const EXPECTED_CLAY_POT_TRIS = 1344;
const EXPECTED_CLAY_POT_MATS = 3;
const EXPECTED_CLAY_POT_PATH =
  'pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb';

const PLACEMENTS = {
  'fishing-net': { position: [-3.35, 0, -1.17], rotationY: -0.26 },
  'clay-pot': { position: [-2.16, 0, 4.62], rotationY: 0 },
  'carrying-pole': { position: [3.06, 0, 5.0], rotationY: -0.32 },
};

const PIER_MAIN_AXIS_X = [-1.13, 1.13];

function extractWorldTriangles(doc) {
  const triangles = [];
  const root = doc.getRoot();
  const scene = root.listScenes()[0];
  const visit = (node) => {
    const mesh = node.getMesh();
    const matrix = node.getWorldMatrix();
    if (mesh) {
      for (const prim of mesh.listPrimitives()) {
        const pos = prim.getAttribute('POSITION');
        if (!pos) continue;
        const indices = prim.getIndices();
        const getPt = (idx) => {
          const v = [0, 0, 0];
          pos.getElement(idx, v);
          return [
            matrix[0] * v[0] + matrix[4] * v[1] + matrix[8] * v[2] + matrix[12],
            matrix[1] * v[0] + matrix[5] * v[1] + matrix[9] * v[2] + matrix[13],
            matrix[2] * v[0] + matrix[6] * v[1] + matrix[10] * v[2] + matrix[14],
          ];
        };
        if (indices) {
          const count = indices.getCount();
          for (let i = 0; i + 2 < count; i += 3) {
            triangles.push([
              getPt(indices.getScalar(i)),
              getPt(indices.getScalar(i + 1)),
              getPt(indices.getScalar(i + 2)),
            ]);
          }
        } else {
          const count = pos.getCount();
          for (let i = 0; i + 2 < count; i += 3) {
            triangles.push([getPt(i), getPt(i + 1), getPt(i + 2)]);
          }
        }
      }
    }
    for (const child of node.listChildren()) visit(child);
  };
  for (const child of scene.listChildren()) visit(child);
  return triangles;
}

function rayHitsTriangle(orig, dir, [v0, v1, v2]) {
  const eps = 1e-7;
  const e1 = [v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]];
  const e2 = [v2[0] - v0[0], v2[1] - v0[1], v2[2] - v0[2]];
  const h = [
    dir[1] * e2[2] - dir[2] * e2[1],
    dir[2] * e2[0] - dir[0] * e2[2],
    dir[0] * e2[1] - dir[1] * e2[0],
  ];
  const a = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2];
  if (a > -eps && a < eps) return null;
  const f = 1.0 / a;
  const s = [orig[0] - v0[0], orig[1] - v0[1], orig[2] - v0[2]];
  const u = f * (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]);
  if (u < 0 || u > 1) return null;
  const q = [
    s[1] * e1[2] - s[2] * e1[1],
    s[2] * e1[0] - s[0] * e1[2],
    s[0] * e1[1] - s[1] * e1[0],
  ];
  const v = f * (dir[0] * q[0] + dir[1] * q[1] + dir[2] * q[2]);
  if (v < 0 || u + v > 1) return null;
  const t = f * (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]);
  return t > eps ? t : null;
}

function raycastHits(orig, dir, triangles) {
  const hits = [];
  for (const tri of triangles) {
    const t = rayHitsTriangle(orig, dir, tri);
    if (t !== null) hits.push(t);
  }
  hits.sort((a, b) => a - b);
  return hits;
}

function worldAabb(localBounds, { position: [px, py, pz], rotationY: ry }) {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const lx of [localBounds.min[0], localBounds.max[0]]) {
    for (const ly of [localBounds.min[1], localBounds.max[1]]) {
      for (const lz of [localBounds.min[2], localBounds.max[2]]) {
        const wx = px + lx * c + lz * s;
        const wy = py + ly;
        const wz = pz - lx * s + lz * c;
        min[0] = Math.min(min[0], wx);
        min[1] = Math.min(min[1], wy);
        min[2] = Math.min(min[2], wz);
        max[0] = Math.max(max[0], wx);
        max[1] = Math.max(max[1], wy);
        max[2] = Math.max(max[2], wz);
      }
    }
  }
  return { min, max };
}

function aabbOverlaps(a, b) {
  return (
    a.min[0] < b.max[0] &&
    a.max[0] > b.min[0] &&
    a.min[1] < b.max[1] &&
    a.max[1] > b.min[1] &&
    a.min[2] < b.max[2] &&
    a.max[2] > b.min[2]
  );
}

async function assertValidGlb(label, bytes) {
  const report = await validateBytes(bytes);
  assert.equal(
    report.issues.numErrors + report.issues.numWarnings,
    0,
    `${label} failed gltf-validator: ${JSON.stringify(report.issues.messages)}`
  );
  return report.info;
}

// 0. Blender export kwargs compatibility unit test (4.0/4.1 vs 4.2-5.x vs minimal RNA)
console.log('0. Checking gear.py Blender export kwargs compatibility...');
execFileSync(
  'python3',
  [
    '-B',
    '-c',
    `
import importlib.util, types
spec = importlib.util.spec_from_file_location('gear_mod', 'pipeline/gear/gear.py')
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
print('   gear.py export kwargs compat: PASS')
`,
  ],
  { stdio: 'inherit' }
);

// 0b. Cross-platform LF/CRLF script_sha256 & published manifest hash consistency
console.log('0b. Checking gear.py script_sha256 & manifest LF/CRLF consistency...');
{
  const publishedManifest = JSON.parse(readFileSync('assets/gear/manifest.json', 'utf8'));
  const rawScript = readFileSync('pipeline/gear/gear.py');
  const scriptSha = hashScriptFile('pipeline/gear/gear.py');

  // Reproduce Windows core.autocrlf=true checkout in memory
  const crlfScript = Buffer.from(
    normalizeLf(rawScript).toString('utf8').replace(/\n/g, '\r\n'),
    'utf8'
  );

  for (const key of ['fishing-net', 'carrying-pole']) {
    const entry = publishedManifest.assets[key];
    assert.ok(entry, `Published manifest missing ${key}`);
    assert.equal(scriptSha, entry.script_sha256, `${key} script_sha256 mismatch`);
    assert.notEqual(
      sha256(crlfScript),
      entry.script_sha256,
      `${key} raw-byte sha256 of CRLF script should reproduce mismatch`
    );
    assert.equal(
      hashTextLf(crlfScript),
      entry.script_sha256,
      `${key} LF-normalized script_sha256 must remain identical under CRLF checkout`
    );
    for (const stage of ['parent', 'fixture', 'high', 'low']) {
      assert.equal(
        sha256(readFileSync(join('assets/gear', `${key}.${stage}.glb`))),
        entry[stage].sha256,
        `published assets/gear/${key}.${stage}.glb sha256 mismatch`
      );
    }
  }

  for (const [texFile, texMeta] of Object.entries(publishedManifest.textures)) {
    assert.equal(
      sha256(readFileSync(join('assets/gear', texFile))),
      texMeta.sha256,
      `published assets/gear/${texFile} sha256 mismatch`
    );
  }

  const rawManifest = readFileSync('assets/gear/manifest.json', 'utf8');
  const crlfManifest = Buffer.from(rawManifest.replace(/\r?\n/g, '\r\n'), 'utf8');
  assert.equal(
    hashTextLf(crlfManifest),
    hashTextLf(rawManifest),
    'manifest.json hash must remain identical under CRLF checkout'
  );

  console.log('   gear.py script_sha256 & manifest LF/CRLF consistency: PASS');
}

// 1. BK-03 clay pot immutability lock (MUST NEVER be rebuilt or modified)
console.log('1. Checking BK-03 clay pot immutability lock...');
const clayPotBytes = readFileSync(EXPECTED_CLAY_POT_PATH);
const clayPotSha = sha256(clayPotBytes);
assert.equal(clayPotSha, EXPECTED_CLAY_POT_SHA, 'BK-03 clay pot SHA-256 mismatch');
assert.equal(clayPotBytes.length, EXPECTED_CLAY_POT_BYTES, 'BK-03 clay pot byte size mismatch');
const clayPotInfo = await assertValidGlb(EXPECTED_CLAY_POT_PATH, clayPotBytes);
assert.equal(clayPotInfo.totalTriangleCount, EXPECTED_CLAY_POT_TRIS, 'BK-03 clay pot triangle count');
const clayPotDoc = await io.readBinary(clayPotBytes);
assert.equal(
  clayPotDoc.getRoot().listMaterials().length,
  EXPECTED_CLAY_POT_MATS,
  'BK-03 clay pot material count'
);
const bk03SceneManifest = JSON.parse(
  readFileSync('pipeline/release/current/scene-manifest.json', 'utf8')
);
const bk03Attribution = JSON.parse(
  readFileSync('pipeline/release/current/attribution.json', 'utf8')
);
const bk03Asset = bk03SceneManifest.active_assets.find(
  (a) => a.asset_id === 'act1-prop-clay_pot-v1-lod0'
);
const bk03AttrAsset = bk03Attribution.assets.find(
  (a) => a.asset_id === 'act1-prop-clay_pot-v1-lod0'
);
assert.ok(bk03Asset && bk03AttrAsset, 'BK-03 metadata missing');
assert.equal(bk03Asset.delivery.sha256, EXPECTED_CLAY_POT_SHA);
assert.equal(bk03Asset.license_id, 'SELF-OWNED-PROJECT');
assert.equal(bk03Asset.license_version, 'internal-v1');
assert.equal(bk03Asset.evidence_level, '推定');
assert.equal(bk03Asset.rights_id, 'rights-act1-clay_pot-v1');
assert.equal(bk03Asset.historical_id, 'hist-act1-clay_pot-v1');
assert.equal(bk03AttrAsset.license_id, 'SELF-OWNED-PROJECT');
assert.equal(bk03AttrAsset.historical.evidence_level, '推定');
assert.equal(BK03_CLAY_POT.sha256, EXPECTED_CLAY_POT_SHA);

// 2. Double clean rebuild determinism (C3)
const rebuildA = HASH_ONLY ? null : mkdtempSync(join(tmpdir(), 'gear-rebuild-a-'));
const rebuildB = HASH_ONLY ? null : mkdtempSync(join(tmpdir(), 'gear-rebuild-b-'));
let reportA;
let reportB;
try {
  if (HASH_ONLY) {
    console.log('2. Skipping Blender double clean rebuild (--hash-only mode)...');
  } else {
    console.log('2. Running double clean rebuild determinism check (C3)...');
    reportA = await build(rebuildA);
    reportB = await build(rebuildB);
    assert.deepEqual(reportA, reportB, 'Double clean rebuild report diverged');

    const filesA = readdirSync(rebuildA).sort();
    const filesB = readdirSync(rebuildB).sort();
    assert.deepEqual(filesA, filesB, 'Rebuild file sets differ');

    const publishedManifest = JSON.parse(readFileSync('assets/gear/manifest.json', 'utf8'));
    const sameBlenderVersion = reportA.blender_version === publishedManifest.blender_version;

    for (const file of filesA) {
      const bytesA = readFileSync(join(rebuildA, file));
      const bytesB = readFileSync(join(rebuildB, file));
      assert.equal(
        sha256(bytesA),
        sha256(bytesB),
        `Non-deterministic rebuild bytes for ${file}`
      );
      assert.ok(
        existsSync(join('assets/gear', file)),
        `Published assets/gear/${file} missing`
      );
      if (sameBlenderVersion || file.endsWith('.png')) {
        const pubBytes = readFileSync(join('assets/gear', file));
        if (file.endsWith('.json')) {
          assert.deepEqual(
            normalizeLf(bytesA),
            normalizeLf(pubBytes),
            `Published assets/gear/${file} differs from clean rebuild`
          );
        } else {
          assert.deepEqual(
            bytesA,
            pubBytes,
            `Published assets/gear/${file} differs from clean rebuild`
          );
        }
      }
    }

    if (!sameBlenderVersion) {
      console.log(
        `   Cross-version Blender check: local ${reportA.blender_version} vs published ${publishedManifest.blender_version}`
      );
      assert.equal(
        reportA.assets['clay-pot'].sha256,
        publishedManifest.assets['clay-pot'].sha256,
        'BK-03 clay-pot SHA-256 must match across Blender versions'
      );
      for (const key of ['fishing-net', 'carrying-pole']) {
        const a = reportA.assets[key];
        const b = publishedManifest.assets[key];
        assert.ok(b, `Published manifest missing ${key}`);
        assert.equal(a.script_sha256, b.script_sha256, `${key} script_sha256 mismatch`);
        assert.equal(a.id, b.id);
        assert.deepEqual(a.anchor, b.anchor);
        for (const stage of ['parent', 'fixture', 'high', 'low']) {
          const pubBytes = readFileSync(join('assets/gear', `${key}.${stage}.glb`));
          const pubInfo = await assertValidGlb(`published assets/gear/${key}.${stage}.glb`, pubBytes);
          if (stage === 'low') {
            assert.ok(
              pubInfo.totalTriangleCount <= 12000 &&
                pubInfo.totalTriangleCount <= a.high.triangles * 0.78,
              `published ${key}.low.glb out of budget`
            );
          } else {
            assert.equal(
              pubInfo.totalTriangleCount,
              a[stage].triangles,
              `published ${key}.${stage}.glb triangle count mismatch`
            );
          }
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
        }
      }
    }
  }

  // 3. Verify assets/gear/manifest.json preserves BK-03 clay pot metadata verbatim
  console.log('3. Checking assets/gear/manifest.json & BK-03 verbatim preservation...');
  const manifest = JSON.parse(readFileSync('assets/gear/manifest.json', 'utf8'));
  const clayManifest = manifest.assets['clay-pot'];
  assert.ok(clayManifest, 'manifest missing clay-pot entry');
  assert.equal(clayManifest.reused_from, 'BK-03');
  assert.equal(clayManifest.asset_id, 'act1-prop-clay_pot-v1-lod0');
  assert.equal(clayManifest.glb_path, EXPECTED_CLAY_POT_PATH);
  assert.equal(clayManifest.sha256, EXPECTED_CLAY_POT_SHA);
  assert.equal(clayManifest.bytes, EXPECTED_CLAY_POT_BYTES);
  assert.equal(clayManifest.triangles, EXPECTED_CLAY_POT_TRIS);
  assert.equal(clayManifest.materials, EXPECTED_CLAY_POT_MATS);
  assert.equal(clayManifest.license_id, 'SELF-OWNED-PROJECT');
  assert.equal(clayManifest.license_version, 'internal-v1');
  assert.equal(clayManifest.evidence_level, '推定');
  assert.equal(clayManifest.rights_id, 'rights-act1-clay_pot-v1');
  assert.equal(clayManifest.historical_id, 'hist-act1-clay_pot-v1');
  assert.equal(clayManifest.fallback, 'act1-prop-clay_pot-v0-procedural');
  assert.deepEqual(clayManifest.anchor, bk03Asset.anchor);

  // 4. Validate all GLBs with Khronos gltf-validator (0 errors, 0 warnings) + E1 budgets + grounding
  console.log('4. Validating all GLBs (0 errors / 0 warnings), E1 budgets, and grounding...');
  const builtKeys = ['fishing-net', 'carrying-pole'];
  const localBoundsByAsset = {
    'clay-pot': getBounds(clayPotDoc.getRoot().listScenes()[0]),
  };

  for (const key of builtKeys) {
    for (const variant of ['parent', 'fixture', 'high', 'low']) {
      const path = join('assets/gear', `${key}.${variant}.glb`);
      const bytes = readFileSync(path);
      const info = await assertValidGlb(path, bytes);
      if (variant === 'high' || variant === 'low') {
        const doc = await io.readBinary(bytes);
        const root = doc.getRoot();
        const scene = root.listScenes()[0];
        const bounds = getBounds(scene);
        if (variant === 'high') localBoundsByAsset[key] = bounds;

        assert.ok(
          bounds.min[1] >= -0.002 && bounds.min[1] <= 0.002,
          `${key}.${variant}.glb not grounded: minY=${bounds.min[1]}`
        );
        assert.ok(
          info.totalTriangleCount <= 12000,
          `${key}.${variant}.glb exceeds 12,000 tris: ${info.totalTriangleCount}`
        );
        assert.ok(
          root.listMaterials().length <= 3,
          `${key}.${variant}.glb exceeds 3 materials: ${root.listMaterials().length}`
        );
        assert.ok(
          bytes.length <= 4000000,
          `${key}.${variant}.glb exceeds 4MB: ${bytes.length}`
        );
        assert.ok(root.listTextures().length >= 1, `${key}.${variant}.glb missing procedural textures`);
        for (const tex of root.listTextures()) {
          const [w, h] = tex.getSize();
          assert.ok(
            Math.max(w, h) <= 512,
            `${key}.${variant}.glb texture ${tex.getName()} exceeds 512px: ${w}x${h}`
          );
        }
      }
    }

    const highTris = manifest.assets[key].high.triangles;
    const lowTris = manifest.assets[key].low.triangles;
    assert.ok(
      highTris > lowTris,
      `${key} high (${highTris}) must exceed low (${lowTris}) triangles`
    );
    assert.ok(
      lowTris <= highTris * 0.78,
      `${key} low (${lowTris}) should meaningfully reduce from high (${highTris})`
    );
    assert.ok(
      manifest.assets[key].low.bytes < manifest.assets[key].high.bytes,
      `${key} low bytes (${manifest.assets[key].low.bytes}) should be smaller than high (${manifest.assets[key].high.bytes})`
    );
  }

  // 5. Open net mesh hole check (both high and low!) + hollow bucket check (both high and low!)
  console.log('5. Verifying open fishing-net mesh holes (high & low) and hollow carrying-pole buckets...');
  for (const variant of ['high', 'low']) {
    const netDoc = await io.readBinary(
      readFileSync(join('assets/gear', `fishing-net.${variant}.glb`))
    );
    const tris = extractWorldTriangles(netDoc);
    let openCount = 0;
    let totalCells = 0;
    for (let i = 1; i <= 10; i++) {
      for (let j = 1; j <= 6; j++) {
        totalCells++;
        const cx = (i + 0.5 - 6) * 0.226;
        const cy = 2.19 - (j + 0.5) * 0.172 - 0.43 * Math.sin(((i + 0.5) * Math.PI) / 12);
        const hits = raycastHits([cx, cy, -2.0], [0, 0, 1], tris);
        if (hits.length === 0) openCount++;
      }
    }
    assert.ok(
      openCount / totalCells >= 0.95,
      `fishing-net.${variant}.glb lacks open holes: only ${openCount}/${totalCells} cell centers passed raycast`
    );

    // Verify solid hits on left & right stakes and top head-rope so mesh is genuinely present
    assert.ok(
      raycastHits([-1.36, 1.2, -2.0], [0, 0, 1], tris).length > 0,
      `fishing-net.${variant}.glb missing left drying stake`
    );
    assert.ok(
      raycastHits([1.36, 1.2, -2.0], [0, 0, 1], tris).length > 0,
      `fishing-net.${variant}.glb missing right drying stake`
    );
    assert.ok(
      raycastHits([0, 2.19 - 0.43, -2.0], [0, 0, 1], tris).length > 0,
      `fishing-net.${variant}.glb missing top head-rope`
    );
    console.log(`   fishing-net.${variant}.glb open-hole raycast: ${openCount}/${totalCells} clear holes`);
  }

  // Hollow bucket verification on carrying-pole (high & low)
  for (const variant of ['high', 'low']) {
    const poleDoc = await io.readBinary(
      readFileSync(join('assets/gear', `carrying-pole.${variant}.glb`))
    );
    const poleTris = extractWorldTriangles(poleDoc);
    for (const sx of [-1.15, 1.15]) {
      // Cast downward from y=0.85 (below the overhead pole at y~1.18, above bucket rim at y=0.62)
      const downHits = raycastHits([sx, 0.85, 0], [0, -1, 0], poleTris);
      assert.ok(downHits.length > 0, `carrying-pole.${variant}.glb bucket at x=${sx} has no floor`);
      const firstHitY = 0.85 - downHits[0];
      assert.ok(
        firstHitY < 0.25,
        `carrying-pole.${variant}.glb bucket at x=${sx} is solid-capped instead of hollow (first hit at y=${firstHitY.toFixed(3)})`
      );
    }
  }

  // 6. Non-overlapping riverbank layout & ferry pier main axis clearance
  console.log('6. Verifying non-overlapping riverbank world AABBs & pier axis clearance...');
  const worldBoxes = {};
  for (const [key, placement] of Object.entries(PLACEMENTS)) {
    worldBoxes[key] = worldAabb(localBoundsByAsset[key], placement);
    const { min, max } = worldBoxes[key];
    const clearsPierAxis = max[0] < PIER_MAIN_AXIS_X[0] || min[0] > PIER_MAIN_AXIS_X[1];
    assert.ok(
      clearsPierAxis,
      `${key} world X [${min[0].toFixed(2)}, ${max[0].toFixed(2)}] blocks ferry pier axis [${PIER_MAIN_AXIS_X.join(', ')}]`
    );
  }
  const pairs = [
    ['fishing-net', 'clay-pot'],
    ['fishing-net', 'carrying-pole'],
    ['clay-pot', 'carrying-pole'],
  ];
  for (const [a, b] of pairs) {
    assert.equal(
      aabbOverlaps(worldBoxes[a], worldBoxes[b]),
      false,
      `World AABB overlap between ${a} and ${b}`
    );
  }
  console.log('   World AABBs:', JSON.stringify(worldBoxes));

  // 7. T2 11 negative rejection cases + BK-03 clay pot SHA tamper + carrying-pole negative (13 total!)
  console.log('7. Running T2 11 negative cases + BK-03 clay pot SHA tamper + carrying-pole rejection...');
  const goodNetBytes = readFileSync('assets/gear/fishing-net.high.glb');
  const goodPoleBytes = readFileSync('assets/gear/carrying-pole.high.glb');
  const netMeta = source.assets.find((a) => a.key === 'fishing-net');
  const poleMeta = source.assets.find((a) => a.key === 'carrying-pole');
  const clayMeta = source.clay_pot;

  const cloneSource = (patchNet = {}, opts = {}) => {
    const assets = opts.duplicate
      ? [
          { ...netMeta, ...patchNet },
          { ...netMeta, ...patchNet },
          { ...poleMeta, ...(opts.patchPole || {}) },
        ]
      : [{ ...netMeta, ...patchNet }, { ...poleMeta, ...(opts.patchPole || {}) }];
    return {
      ...source,
      assets,
      clay_pot: { ...clayMeta, ...(opts.patchClay || {}) },
    };
  };

  const negativeCases = [
    {
      name: '1-paid-cost',
      keyword: 'cost',
      expectedId: netMeta.id,
      expectedFallback: netMeta.fallback,
      run: () => check(cloneSource({ cost: 1 }), 'fishing-net', goodNetBytes),
    },
    {
      name: '2-unknown-license',
      keyword: 'license',
      expectedId: netMeta.id,
      expectedFallback: netMeta.fallback,
      run: () => check(cloneSource({ license: 'unknown' }), 'fishing-net', goodNetBytes),
    },
    {
      name: '3-nc-license',
      keyword: 'license',
      expectedId: netMeta.id,
      expectedFallback: netMeta.fallback,
      run: () => check(cloneSource({ license: 'CC-BY-NC-SA' }), 'fishing-net', goodNetBytes),
    },
    {
      name: '4-missing-author',
      keyword: 'author',
      expectedId: netMeta.id,
      expectedFallback: netMeta.fallback,
      run: () => check(cloneSource({ author: '' }), 'fishing-net', goodNetBytes),
    },
    {
      name: '5-unapproved-texture',
      keyword: 'texture',
      expectedId: netMeta.id,
      expectedFallback: netMeta.fallback,
      run: () => check(cloneSource({ texture: false }), 'fishing-net', goodNetBytes),
    },
    {
      name: '6-cross-period-unmarked',
      keyword: 'period',
      expectedId: netMeta.id,
      expectedFallback: netMeta.fallback,
      run: () => check(cloneSource({ period: '1900' }), 'fishing-net', goodNetBytes),
    },
    {
      name: '7-missing-id',
      keyword: 'id',
      expectedId: netMeta.card,
      expectedFallback: netMeta.fallback,
      run: () => check(cloneSource({ id: '' }), 'fishing-net', goodNetBytes),
    },
    {
      name: '8-duplicate-id',
      keyword: 'duplicate',
      expectedId: netMeta.id,
      expectedFallback: netMeta.fallback,
      run: () => check(cloneSource({}, { duplicate: true }), 'fishing-net', goodNetBytes),
    },
    {
      name: '9-corrupt-glb',
      keyword: 'GLB',
      expectedId: netMeta.id,
      expectedFallback: netMeta.fallback,
      run: () => check(cloneSource(), 'fishing-net', Buffer.from('not-a-valid-glb')),
    },
    {
      name: '10-missing-fallback',
      keyword: 'fallback',
      expectedId: netMeta.id,
      expectedFallback: netMeta.fallback,
      run: () => check(cloneSource({ fallback: '' }), 'fishing-net', goodNetBytes),
    },
    {
      name: '11-over-budget',
      keyword: 'budget',
      expectedId: netMeta.id,
      expectedFallback: netMeta.fallback,
      run: () => check(cloneSource(), 'fishing-net', goodNetBytes, { maxTriangles: 100 }),
    },
    {
      name: '12-bk03-clay-pot-sha-tamper',
      keyword: 'sha256',
      expectedId: 'act1-prop-clay_pot-v1-lod0',
      expectedFallback: 'act1-prop-clay_pot-v0-procedural',
      run: () =>
        validateClayPotReference({
          ...clayMeta,
          sha256: '0000000000000000000000000000000000000000000000000000000000000000',
        }),
    },
    {
      name: '13-carrying-pole-nc-license',
      keyword: 'license',
      expectedId: poleMeta.id,
      expectedFallback: poleMeta.fallback,
      run: () =>
        check(
          cloneSource({}, { patchPole: { license: 'CC BY-NC' } }),
          'carrying-pole',
          goodPoleBytes
        ),
    },
  ];

  // Snapshot existing published assets before running negative CLI & API checks
  const publishedSnapshot = () =>
    Object.fromEntries(
      readdirSync('assets/gear')
        .sort()
        .map((f) => [f, sha256(readFileSync(join('assets/gear', f)))])
    );
  const beforePublished = publishedSnapshot();

  for (const tc of negativeCases) {
    await assert.rejects(
      async () => await tc.run(),
      (err) => {
        const msg = err?.message || '';
        const ok =
          msg.includes(tc.expectedId) &&
          msg.includes(tc.keyword) &&
          msg.includes(tc.expectedFallback);
        assert.ok(
          ok,
          `${tc.name} error lacked required fields (${tc.expectedId}, ${tc.keyword}, ${tc.expectedFallback}): got "${msg}"`
        );
        console.log(`   [PASS reject ${tc.name}]: ${msg}`);
        return true;
      }
    );
  }

  assert.deepEqual(
    publishedSnapshot(),
    beforePublished,
    'API negative checks mutated published assets/gear/'
  );

  // 8. End-to-end CLI rejection + immutability check in isolated temp workspace
  console.log('8. Verifying CLI negative rejection preserves prior outputs unchanged...');
  const isoDir = mkdtempSync(join(tmpdir(), 'gear-cli-neg-'));
  try {
    for (const p of ['pipeline/gear', 'pipeline/release', 'assets/gear']) {
      cpSync(p, join(isoDir, p), { recursive: true });
    }
    symlinkSync(
      resolve('node_modules'),
      join(isoDir, 'node_modules'),
      process.platform === 'win32' ? 'junction' : 'dir'
    );
    const isoSnap = () =>
      Object.fromEntries(
        readdirSync(join(isoDir, 'assets/gear'))
          .sort()
          .map((f) => [f, sha256(readFileSync(join(isoDir, 'assets/gear', f)))])
      );
    const cliCases = [
      ['cost', cloneSource({ cost: 100 }), netMeta.id, netMeta.fallback],
      [
        'sha256',
        cloneSource({}, { patchClay: { sha256: 'deadbeef'.repeat(8) } }),
        'act1-prop-clay_pot-v1-lod0',
        'act1-prop-clay_pot-v0-procedural',
      ],
    ];
    for (const [reason, badSource, expId, expFb] of cliCases) {
      writeFileSync(
        join(isoDir, 'pipeline/gear/source.json'),
        JSON.stringify(badSource, null, 2) + '\n'
      );
      const before = isoSnap();
      const res = spawnSync(process.execPath, ['pipeline/gear/build.mjs'], {
        cwd: isoDir,
        encoding: 'utf8',
      });
      assert.equal(res.status, 1, `CLI should have failed for ${reason}`);
      assert.deepEqual(isoSnap(), before, `CLI mutated assets/gear on ${reason} failure`);
      assert.ok(
        res.stderr.includes(expId) &&
          res.stderr.includes(reason) &&
          res.stderr.includes(expFb),
        `CLI stderr missing diagnostic fields for ${reason}: ${res.stderr}`
      );
    }
  } finally {
    rmSync(isoDir, { recursive: true, force: true });
  }

  // 9. Atomic publish rollback test
  console.log('9. Testing atomic publish rollback on simulated write failure...');
  const priorCwd = process.cwd();
  const rollbackDir = mkdtempSync(join(tmpdir(), 'gear-rollback-'));
  try {
    process.chdir(rollbackDir);
    mkdirSync('assets/gear', { recursive: true });
    mkdirSync('stage/assets/gear', { recursive: true });
    writeFileSync('assets/gear/fishing-net.high.glb', 'original-high');
    writeFileSync('assets/gear/fishing-net.low.glb', 'original-low');
    writeFileSync('stage/assets/gear/fishing-net.high.glb', 'new-high');
    writeFileSync('stage/assets/gear/extra.tmp', 'new-extra');
    writeFileSync('stage/assets/gear/fishing-net.low.glb', 'new-low');

    assert.throws(
      () =>
        publish(
          'stage',
          [
            'assets/gear/fishing-net.high.glb',
            'assets/gear/extra.tmp',
            'assets/gear/fishing-net.low.glb',
          ],
          (from, to) => {
            if (to.endsWith('low.glb')) throw Error('simulated write failure');
            renameSync(from, to);
          }
        ),
      /simulated write failure/
    );
    assert.equal(existsSync('assets/gear/extra.tmp'), false, 'New file was not rolled back');
    assert.equal(
      readFileSync('assets/gear/fishing-net.high.glb', 'utf8'),
      'original-high',
      'Overwritten file was not restored'
    );
    assert.equal(
      readFileSync('assets/gear/fishing-net.low.glb', 'utf8'),
      'original-low',
      'Untouched file changed'
    );
  } finally {
    process.chdir(priorCwd);
    rmSync(rollbackDir, { recursive: true, force: true });
  }

  console.log(
    `ALL BK-12 GEAR ASSET TESTS PASSED${HASH_ONLY ? ' (--hash-only; Blender double rebuild skipped)' : ''}!`
  );
} finally {
  if (rebuildA) rmSync(rebuildA, { recursive: true, force: true });
  if (rebuildB) rmSync(rebuildB, { recursive: true, force: true });
}
