import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  CHARACTER_SPECS,
  applyCharactersManifest,
  checkCharacterNonOcclusion,
  createCharacterAnimator,
  createCharactersLoader,
  disposeCharacterAsset,
  getCharacterAttributions,
  selectCharacterLod,
} from '../../src/characters/characters-module.mjs';

function makeMinimalGlb(gltfJson = { asset: { version: '2.0' }, buffers: [] }) {
  const raw = new TextEncoder().encode(JSON.stringify(gltfJson));
  const padded = (raw.byteLength + 3) & ~3;
  const total = 12 + 8 + padded;
  const buf = new ArrayBuffer(total);
  const view = new DataView(buf);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, padded, true);
  view.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(buf).set(raw, 20);
  for (let i = raw.byteLength; i < padded; i++) new Uint8Array(buf)[20 + i] = 0x20;
  return buf;
}

function createMockThree() {
  const live = { geometries: new Set(), materials: new Set(), textures: new Set() };
  class MockTexture {
    constructor() { this.isTexture = true; this.image = { close() {} }; live.textures.add(this); }
    dispose() { live.textures.delete(this); }
  }
  class MockMaterial {
    constructor(map) { this.map = map; live.materials.add(this); }
    dispose() { live.materials.delete(this); }
  }
  class MockGeometry {
    constructor() { live.geometries.add(this); }
    dispose() { live.geometries.delete(this); }
  }
  class MockNode {
    constructor(name = '') {
      this.name = name;
      this.children = [];
      this.parent = null;
      this.userData = {};
      this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.rotation = { x: 0, y: 0, z: 0 };
    }
    add(c) { c.parent = this; this.children.push(c); }
    remove(c) { this.children = this.children.filter((x) => x !== c); c.parent = null; }
    removeFromParent() { if (this.parent) this.parent.remove(this); }
    traverse(fn) { fn(this); for (const c of [...this.children]) c.traverse(fn); }
  }
  return {
    live,
    THREE: { Group: MockNode },
    makeScene() {
      const root = new MockNode('root');
      const tex = new MockTexture();
      const mesh = new MockNode('m');
      mesh.isMesh = true;
      mesh.geometry = new MockGeometry();
      mesh.material = new MockMaterial(tex);
      root.add(mesh);
      return root;
    },
  };
}

test('CHARACTER_SPECS strictly enforces non-scoring, ignorePick, and grounded origins', () => {
  const keys = Object.keys(CHARACTER_SPECS).sort();
  assert.deepEqual(keys, ['fisherman', 'merchant', 'pilgrim', 'porter']);
  for (const key of keys) {
    const spec = CHARACTER_SPECS[key];
    assert.equal(spec.interactive, false);
    assert.equal(spec.cardId, null);
    assert.equal(spec.scoring, false);
    assert.equal(spec.ignorePick, true);
    assert.equal(spec.origin, 'ground_y0_local');
    assert.equal(spec.placement.position[1], 0);
    assert.ok(spec.targetHeightM >= 1.60 && spec.targetHeightM <= 1.80);
    assert.equal(spec.motion.rootDisplacementM, 0);
  }
});

test('selectCharacterLod enforces 160/48 CSS px thresholds with 10% hysteresis', () => {
  assert.equal(selectCharacterLod(180), 2);
  assert.equal(selectCharacterLod(100), 1);
  assert.equal(selectCharacterLod(30), 0);
  assert.equal(selectCharacterLod(144, 2), 2);
  assert.equal(selectCharacterLod(143.9, 2), 1);
  assert.equal(selectCharacterLod(175.9, 1), 1);
  assert.equal(selectCharacterLod(176, 1), 2);
  assert.equal(selectCharacterLod(43.2, 1), 1);
  assert.equal(selectCharacterLod(43.1, 1), 0);
  assert.equal(selectCharacterLod(52.7, 0), 0);
  assert.equal(selectCharacterLod(52.8, 0), 1);
});

test('applyCharactersManifest merges published manifest and rejects scoring tampering', () => {
  const published = JSON.parse(readFileSync('assets/characters/manifest.json', 'utf8'));
  const merged = applyCharactersManifest(published);
  assert.equal(merged.porter.assetId, 'shared-character-porter-v1');
  assert.equal(merged.merchant.glb.low, 'assets/characters/merchant.low.glb');

  assert.throws(
    () => applyCharactersManifest({ characters: { porter: { interactive: true } } }),
    /non-scoring/i,
  );
  assert.throws(
    () => applyCharactersManifest({ characters: { fisherman: { card: 'act1-fisherman' } } }),
    /non-scoring/i,
  );
  assert.throws(
    () => applyCharactersManifest({ characters: { pilgrim: { scoring: true } } }),
    /non-scoring/i,
  );
});

test('createCharactersLoader tags ambient non-pickable metadata, supports simple/fallback/cancel, and disposes cleanly', async () => {
  const { THREE, makeScene, live } = createMockThree();
  const validGlb = makeMinimalGlb();
  const loader = createCharactersLoader({
    THREE,
    GLTFLoader: class {
      async parseAsync() { return { scene: makeScene(), animations: [{ name: 'idle' }] }; }
    },
    quality: 'high',
    fetchImpl: async () => ({ ok: true, status: 200, async arrayBuffer() { return validGlb; } }),
  });

  const res = await loader.load('porter');
  assert.equal(res.status, 'ready');
  assert.equal(res.interactive, false);
  assert.equal(res.cardId, null);
  assert.equal(res.ignorePick, true);
  assert.equal(res.animations.length, 1);
  res.root.traverse((n) => {
    assert.equal(n.userData.item, null);
    assert.equal(n.userData.interactive, false);
    assert.equal(n.userData.cardId, null);
    assert.equal(n.userData.ignorePick, true);
  });

  const stats = disposeCharacterAsset(res.root);
  assert.equal(stats.total, 3);
  assert.equal(live.geometries.size, 0);
  assert.equal(live.materials.size, 0);
  assert.equal(live.textures.size, 0);

  // Simple mode skips fetch
  let called = false;
  const simple = createCharactersLoader({
    quality: 'simple',
    fetchImpl: async () => { called = true; throw new Error('must not fetch'); },
  });
  const sr = await simple.load('merchant');
  assert.equal(called, false);
  assert.equal(sr.status, 'simple');
  assert.equal(sr.root, null);

  // 404 degrades gracefully
  const failLoader = createCharactersLoader({
    GLTFLoader: class { async parseAsync() { return {}; } },
    fetchImpl: async () => ({ ok: false, status: 404, async arrayBuffer() { return new ArrayBuffer(0); } }),
  });
  const fr = await failLoader.load('pilgrim');
  assert.equal(fr.status, 'fallback');
  assert.equal(fr.root, null);

  // External URI rejected
  const extGlb = makeMinimalGlb({ asset: { version: '2.0' }, buffers: [], images: [{ uri: 'https://bad.example/x.png' }] });
  const extLoader = createCharactersLoader({
    GLTFLoader: class { async parseAsync() { return { scene: makeScene() }; } },
    fetchImpl: async () => ({ ok: true, status: 200, async arrayBuffer() { return extGlb; } }),
  });
  const er = await extLoader.load('fisherman');
  assert.equal(er.status, 'fallback');
  assert.match(er.reason, /external URI/i);
});

test('createCharacterAnimator respects reducedMotion and disposes cleanly', () => {
  let updated = 0;
  let stopped = 0;
  let uncached = 0;
  class FakeMixer {
    clipAction() { return { play() {}, stop() { stopped++; } }; }
    update() { updated++; }
    stopAllAction() { stopped++; }
    uncacheRoot() { uncached++; }
  }
  const anim = createCharacterAnimator({
    THREE: { AnimationMixer: FakeMixer },
    root: {},
    animations: [{ name: 'idle' }],
  });
  assert.equal(anim.active, true);
  assert.equal(anim.update(0.1), true);
  assert.equal(updated, 1);
  anim.dispose();
  assert.equal(anim.update(0.1), false);
  assert.equal(uncached, 1);
  assert.ok(stopped >= 1);

  const staticAnim = createCharacterAnimator({
    THREE: { AnimationMixer: FakeMixer },
    root: {},
    animations: [{ name: 'idle' }],
    reducedMotion: true,
  });
  assert.equal(staticAnim.active, false);
  assert.equal(staticAnim.update(0.1), false);
});

test('character placements do not occlude Act 1-3 opening sightlines or walkways', () => {
  const act1Cams = [[0, 2.15, 10.1], [1.55, 3.33, 15.5]];
  const act1Targets = [
    { id: 'act1-banyan', position: [-5.52, 0.12, 2.15] },
    { id: 'act1-thatched-hut', position: [-11.04, 0.08, 2.22] },
    { id: 'act1-straw-shed', position: [9.77, 0.08, 4.22] },
    { id: 'act1-sailboat', position: [9.9, 0.23, -16.2] },
    { id: 'act1-ferry', position: [0, 0.21, -4] },
    { id: 'act1-fishing-net', position: [-3.42, 0.08, -0.92] },
    { id: 'act1-canoe', position: [5.42, 0.07, -4.53] },
    { id: 'act1-reeds', position: [2.61, 0.06, -0.62] },
    { id: 'act1-clay-pot', position: [-2.16, 0.06, 4.62] },
    { id: 'act1-carrying-pole', position: [3.06, 0.06, 5.36] },
  ];
  for (const key of ['porter', 'fisherman']) {
    const spec = CHARACTER_SPECS[key];
    const check = checkCharacterNonOcclusion({
      characterPos: spec.placement.position,
      characterRadiusM: spec.collisionRadiusM,
      cameraPositions: act1Cams,
      targets: act1Targets,
      walkwayBounds: [-1.13, 1.13, -14.37, -2.58],
    });
    assert.equal(check.ok, true, `${key} occludes Act 1: ${JSON.stringify(check)}`);
  }

  const act2Cams = [[-0.4, 1.82, 11.8], [0.85, 1.82, 13.95]];
  const act2Targets = [
    { id: 'act2-incense-pouch', position: [-2.87, 2.33, 5.8] },
    { id: 'act2-temple', position: [0, 0.44, -4.17] },
    { id: 'act2-dragon-pillar', position: [3.45, 0.08, -2.93] },
    { id: 'act2-stone-lion', position: [-2.9, 0.07, -0.92] },
    { id: 'act2-lantern', position: [5.17, 1.64, 1.73] },
    { id: 'act2-incense-burner', position: [0, 0.07, 2.23] },
    { id: 'act2-altar-table', position: [3.38, 0.08, 4.62] },
    { id: 'act2-fortune-sticks', position: [-2.36, 1.04, 1.09] },
    { id: 'act2-herb-stall', position: [-6.77, 0.08, -0.89] },
    { id: 'act2-stage', position: [8.55, 0.06, 2.95] },
  ];
  const pilgrimCheck = checkCharacterNonOcclusion({
    characterPos: CHARACTER_SPECS.pilgrim.placement.position,
    characterRadiusM: CHARACTER_SPECS.pilgrim.collisionRadiusM,
    cameraPositions: act2Cams,
    targets: act2Targets,
  });
  assert.equal(pilgrimCheck.ok, true, `pilgrim occludes Act 2: ${JSON.stringify(pilgrimCheck)}`);

  const act3Cams = [[0.55, 1.81, 15], [0.26, 1.82, 15.75]];
  const act3Targets = [
    { id: 'act3-shophouse', position: [4.24, 0.08, -6] },
    { id: 'act3-arcade', position: [-4.58, 0.06, 6.5] },
    { id: 'act3-red-brick', position: [4.42, 0.09, 3.21] },
    { id: 'act3-tea-shop', position: [-5.58, 0.07, 0] },
    { id: 'act3-signboard', position: [-4.22, 1.95, 4.63] },
    { id: 'act3-rice-sack', position: [5.06, 0.09, -1.65] },
    { id: 'act3-abacus', position: [5.87, 1.08, 1.08] },
    { id: 'act3-oil-lamp', position: [6.08, 1.03, 13] },
    { id: 'act3-well', position: [-2.74, 0.09, 4.48] },
    { id: 'act3-sedan-chair', position: [0.61, 0.08, -3.73] },
  ];
  const merchantCheck = checkCharacterNonOcclusion({
    characterPos: CHARACTER_SPECS.merchant.placement.position,
    characterRadiusM: CHARACTER_SPECS.merchant.collisionRadiusM,
    cameraPositions: act3Cams,
    targets: act3Targets,
    walkwayBounds: [-0.2, 1.4, -13, 5],
  });
  assert.equal(merchantCheck.ok, true, `merchant occludes Act 3: ${JSON.stringify(merchantCheck)}`);
});

test('getCharacterAttributions reports NT$0 self-owned, non-scoring, and historical classification', () => {
  const attrs = getCharacterAttributions();
  assert.equal(attrs.length, 4);
  for (const a of attrs) {
    assert.equal(a.ticket, 'BK-38');
    assert.equal(a.acquisition_cost_twd, 0);
    assert.equal(a.license_id, 'SELF-OWNED-PROJECT');
    assert.equal(a.interactive, false);
    assert.equal(a.scoring, false);
    assert.equal(a.evidence_level, '推定');
    assert.equal(a.b2_clauses.commercial_use, true);
    assert.match(a.historical_note, /史實/);
    assert.match(a.historical_note, /推定/);
    assert.match(a.historical_note, /示意/);
  }
});
