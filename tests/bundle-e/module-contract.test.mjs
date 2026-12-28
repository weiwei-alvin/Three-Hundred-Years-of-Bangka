import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SHELTER_SPECS,
  BACKGROUND_SHELTERS,
  applySheltersManifest,
  selectBundleELod,
  lodForBundleE,
  transformLocalCollisionBoxes,
  isPointBlockedByBoxes,
  localToWorldXZ,
  createBundleELoader as createSheltersLoader,
  disposeBundleEAsset,
  getBundleEAttributions as getSheltersAttributions,
  getBundleEAttributionManifest,
} from '../../src/bundle-e/shelters-module.mjs';

import {
  GEAR_SPECS,
  BK03_CLAY_POT_LOCK,
  applyGearManifest,
  selectBundleELod as selectGearLod,
  createBundleELoader as createGearLoader,
  disposeBundleEAsset as disposeGearAsset,
  getBundleEAttributions as getGearAttributions,
  pickGearHit,
} from '../../src/bundle-e/gear-module.mjs';

/**
 * Helper to create a minimal valid GLB binary buffer (glTF 2.0 header + JSON chunk)
 * for exercising loader validation without external dependencies.
 */
function makeMinimalGlb(gltfJson = { asset: { version: '2.0' }, buffers: [] }) {
  const jsonText = JSON.stringify(gltfJson);
  const rawJson = new TextEncoder().encode(jsonText);
  const paddedLen = (rawJson.byteLength + 3) & ~3;
  const totalLen = 12 + 8 + paddedLen;
  const buf = new ArrayBuffer(totalLen);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);
  // Header: magic 'glTF', version 2, total length
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLen, true);
  // JSON chunk header
  view.setUint32(12, paddedLen, true);
  view.setUint32(16, 0x4e4f534a, true);
  bytes.set(rawJson, 20);
  for (let i = rawJson.byteLength; i < paddedLen; i++) bytes[20 + i] = 0x20;
  return buf;
}

/**
 * Minimal mock Three.js scene graph & resource tracker for pure Node tests.
 */
function createMockThree() {
  const live = { geometries: new Set(), materials: new Set(), textures: new Set() };

  class MockTexture {
    constructor(name = 'tex') {
      this.name = name;
      this.isTexture = true;
      this.disposed = false;
      this.imageClosed = false;
      this.image = { close: () => { this.imageClosed = true; } };
      live.textures.add(this);
    }
    dispose() {
      this.disposed = true;
      live.textures.delete(this);
    }
  }

  class MockMaterial {
    constructor(opts = {}) {
      this.isMaterial = true;
      this.map = opts.map ?? null;
      this.roughnessMap = opts.roughnessMap ?? null;
      this.normalMap = opts.normalMap ?? null;
      this.disposed = false;
      live.materials.add(this);
    }
    dispose() {
      this.disposed = true;
      live.materials.delete(this);
    }
  }

  class MockGeometry {
    constructor(name = 'geo') {
      this.name = name;
      this.isBufferGeometry = true;
      this.disposed = false;
      live.geometries.add(this);
    }
    dispose() {
      this.disposed = true;
      live.geometries.delete(this);
    }
  }

  class MockObject3D {
    constructor(name = '') {
      this.name = name;
      this.children = [];
      this.parent = null;
      this.userData = {};
      this.position = {
        x: 0, y: 0, z: 0,
        set(x, y, z) { this.x = x; this.y = y; this.z = z; },
      };
      this.rotation = { x: 0, y: 0, z: 0 };
      this.visible = true;
    }
    add(...objs) {
      for (const o of objs) {
        o.parent = this;
        this.children.push(o);
      }
    }
    remove(o) {
      const idx = this.children.indexOf(o);
      if (idx >= 0) this.children.splice(idx, 1);
      if (o.parent === this) o.parent = null;
    }
    removeFromParent() {
      if (this.parent) this.parent.remove(this);
    }
    traverse(fn) {
      fn(this);
      for (const c of [...this.children]) c.traverse(fn);
    }
    getObjectByProperty(prop, value) {
      if (this[prop] === value) return this;
      for (const c of this.children) {
        const hit = c.getObjectByProperty(prop, value);
        if (hit) return hit;
      }
      return undefined;
    }
  }

  class MockMesh extends MockObject3D {
    constructor(geometry, material, name = 'mesh') {
      super(name);
      this.isMesh = true;
      this.geometry = geometry;
      this.material = material;
    }
  }

  class MockGroup extends MockObject3D {
    constructor(name = 'group') {
      super(name);
      this.isGroup = true;
    }
  }

  return {
    live,
    THREE: {
      Group: MockGroup,
      Mesh: MockMesh,
      BufferGeometry: MockGeometry,
      MeshStandardMaterial: MockMaterial,
      Texture: MockTexture,
    },
    makeMockParsedScene(meshName = 'asset-mesh') {
      const root = new MockGroup('gltf-scene');
      const sharedTex = new MockTexture('albedo');
      const mat1 = new MockMaterial({ map: sharedTex });
      const mat2 = new MockMaterial({ map: sharedTex, normalMap: new MockTexture('normal') });
      const geo1 = new MockGeometry('geo-1');
      const geo2 = new MockGeometry('geo-2');
      root.add(new MockMesh(geo1, mat1, `${meshName}-a`));
      root.add(new MockMesh(geo2, [mat1, mat2], `${meshName}-b`));
      return root;
    },
  };
}

// ============================================================================
// 1. Specs & Background Shelters Contract
// ============================================================================

test('SHELTER_SPECS matches index.html bank() placements, anchors, and fallbacks', () => {
  assert.ok(SHELTER_SPECS['act1-thatched-hut'], 'act1-thatched-hut spec must exist');
  assert.ok(SHELTER_SPECS['act1-straw-shed'], 'act1-straw-shed spec must exist');

  const hut = SHELTER_SPECS['act1-thatched-hut'];
  assert.equal(hut.cardId, 'act1-thatched-hut');
  assert.equal(hut.interactive, true);
  assert.deepEqual(hut.placement.position, [-12.4, 0, 0.1]);
  assert.equal(hut.placement.rotY, 0.57);
  assert.deepEqual(hut.marker.local, [0, 0.08, 2.52]);
  assert.equal(hut.marker.ringRadius, 1.09);
  assert.equal(hut.marker.badgeBump, null);
  assert.equal(hut.fallback, 'bank() / act1-thatched-hut');

  const shed = SHELTER_SPECS['act1-straw-shed'];
  assert.equal(shed.cardId, 'act1-straw-shed');
  assert.equal(shed.interactive, true);
  assert.deepEqual(shed.placement.position, [11.7, 0, 2.6]);
  assert.equal(shed.placement.rotY, -0.87);
  assert.deepEqual(shed.marker.local, [0, 0.08, 2.52]);
  assert.equal(shed.marker.ringRadius, 1.09);
  assert.equal(shed.marker.badgeBump, null);
  assert.equal(shed.fallback, 'bank() / act1-straw-shed');
});

test('BACKGROUND_SHELTERS has exactly 4 non-scoring entries matching index.html L799', () => {
  assert.equal(BACKGROUND_SHELTERS.length, 4);
  for (const bg of BACKGROUND_SHELTERS) {
    assert.equal(bg.interactive, false, `${bg.id} must have interactive: false`);
    assert.equal(bg.cardId, null, `${bg.id} must have cardId: null`);
  }

  assert.deepEqual(BACKGROUND_SHELTERS[0].placement.position, [-13, 0, 12]);
  assert.equal(BACKGROUND_SHELTERS[0].placement.rotY, 2.3);
  assert.equal(BACKGROUND_SHELTERS[0].variant, 'thatched-hut');

  assert.deepEqual(BACKGROUND_SHELTERS[1].placement.position, [5, 0, 20]);
  assert.ok(Math.abs(BACKGROUND_SHELTERS[1].placement.rotY - Math.PI) < 1e-6);
  assert.equal(BACKGROUND_SHELTERS[1].variant, 'straw-shed');

  assert.deepEqual(BACKGROUND_SHELTERS[2].placement.position, [12, 0, 16]);
  assert.equal(BACKGROUND_SHELTERS[2].placement.rotY, -2.6);
  assert.equal(BACKGROUND_SHELTERS[2].variant, 'thatched-hut');

  assert.deepEqual(BACKGROUND_SHELTERS[3].placement.position, [-5, 0, 23]);
  assert.equal(BACKGROUND_SHELTERS[3].placement.rotY, 2.8);
  assert.equal(BACKGROUND_SHELTERS[3].variant, 'thatched-hut');
});

test('GEAR_SPECS matches index.html bank() placements and BK-03 clay pot immutable lock', () => {
  const net = GEAR_SPECS['act1-fishing-net'];
  const pot = GEAR_SPECS['act1-clay-pot'];
  const pole = GEAR_SPECS['act1-carrying-pole'];

  assert.ok(net && pot && pole);

  assert.equal(net.cardId, 'act1-fishing-net');
  assert.equal(net.interactive, true);
  assert.deepEqual(net.placement.position, [-3.35, 0, -1.17]);
  assert.equal(net.placement.rotY, -0.26);
  assert.deepEqual(net.marker.local, [0, 0.08, 0.26]);
  assert.equal(net.marker.ringRadius, 0.71);
  assert.equal(net.marker.badgeBump, null);
  assert.equal(net.fallback, 'bank() / act1-fishing-net');

  assert.equal(pot.cardId, 'act1-clay-pot');
  assert.equal(pot.interactive, true);
  assert.equal(pot.reusedFromTicket, 'BK-03 (#4)');
  assert.deepEqual(pot.placement.position, [-2.16, 0, 4.62]);
  assert.equal(pot.placement.rotY, 0);
  assert.deepEqual(pot.marker.world, [-2.16, 0.06, 4.62]);
  assert.equal(pot.marker.ringRadius, 0.66);
  assert.equal(pot.marker.badgeBump, 1.23);
  assert.equal(pot.glb.high, 'pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb');
  assert.equal(pot.glb.low, 'pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb');
  assert.equal(pot.fallback, 'act1-prop-clay_pot-v0-procedural');
  assert.equal(
    BK03_CLAY_POT_LOCK.sha256,
    'a610a703caa26e6836ab99ca6c176a3f34679cd845e75133e89ac2abfced7f59',
  );
  assert.equal(BK03_CLAY_POT_LOCK.triangles, 1344);
  assert.equal(BK03_CLAY_POT_LOCK.materials, 3);
  assert.equal(BK03_CLAY_POT_LOCK.bytes, 76240);

  assert.equal(pole.cardId, 'act1-carrying-pole');
  assert.equal(pole.interactive, true);
  assert.deepEqual(pole.placement.position, [3.06, 0, 5.0]);
  assert.equal(pole.placement.rotY, -0.32);
  assert.deepEqual(pole.marker.world, [3.06, 0.06, 5.36]);
  assert.equal(pole.marker.ringRadius, 0.83);
  assert.equal(pole.marker.badgeBump, 1.41);
  assert.equal(pole.fallback, 'bank() / act1-carrying-pole');
});

// ============================================================================
// 2. LOD Switching with 160 / 48 CSS px & 10% Hysteresis
// ============================================================================

test('selectBundleELod enforces 160/48 CSS px thresholds with 10% hysteresis', () => {
  assert.equal(selectBundleELod, lodForBundleE);
  assert.equal(selectBundleELod, selectGearLod);

  // Initial selection (no prevLod)
  assert.equal(selectBundleELod(200), 2);
  assert.equal(selectBundleELod(160), 2);
  assert.equal(selectBundleELod(159.9), 1);
  assert.equal(selectBundleELod(48), 1);
  assert.equal(selectBundleELod(47.9), 0);
  assert.equal(selectBundleELod(0), 0);
  assert.equal(selectBundleELod(-10), 0);
  assert.equal(selectBundleELod(Number.NaN), 0);

  // Hysteresis around 160 px (10% band: [144, 176])
  assert.equal(selectBundleELod(144, 2), 2, 'stays at LOD 2 down to 144 px');
  assert.equal(selectBundleELod(159, 2), 2, 'stays at LOD 2 inside band');
  assert.equal(selectBundleELod(143.9, 2), 1, 'drops from LOD 2 to 1 below 144 px');
  assert.equal(selectBundleELod(160, 1), 1, 'does not promote to LOD 2 at 160 px from LOD 1');
  assert.equal(selectBundleELod(175.9, 1), 1, 'does not promote to LOD 2 below 176 px');
  assert.equal(selectBundleELod(176, 1), 2, 'promotes from LOD 1 to 2 at 176 px');

  // Hysteresis around 48 px (10% band: [43.2, 52.8])
  assert.equal(selectBundleELod(43.2, 1), 1, 'stays at LOD 1 down to 43.2 px');
  assert.equal(selectBundleELod(47, 1), 1, 'stays at LOD 1 inside band');
  assert.equal(selectBundleELod(43.1, 1), 0, 'drops from LOD 1 to 0 below 43.2 px');
  assert.equal(selectBundleELod(48, 0), 0, 'does not promote to LOD 1 at 48 px from LOD 0');
  assert.equal(selectBundleELod(52.7, 0), 0, 'does not promote to LOD 1 below 52.8 px');
  assert.equal(selectBundleELod(52.8, 0), 1, 'promotes from LOD 0 to 1 at 52.8 px');
  assert.equal(selectBundleELod(176, 0), 2, 'promotes straight from LOD 0 to 2 at >=176 px');
});

// ============================================================================
// 3. Collision Box Transform & Walkability (Doorway vs Open Interior)
// ============================================================================

test('thatched-hut walls block while front doorway allows passage in rotated world coordinates', () => {
  const hut = SHELTER_SPECS['act1-thatched-hut'];
  const worldBoxes = transformLocalCollisionBoxes(hut.collisionBoxes, hut.placement);
  assert.equal(worldBoxes.length, 5, 'thatched-hut should have 5 segmented wall collision boxes');

  // Doorway threshold at local (0, 1.85) and approach (0, 2.5) and interior (0, 0.5) must be OPEN
  for (const [lx, lz] of [[0, 2.5], [0, 1.85], [0, 1.2], [0, 0.5], [0.25, 1.85], [-0.25, 1.85]]) {
    const [wx, wz] = localToWorldXZ(lx, lz, hut.placement);
    assert.equal(
      isPointBlockedByBoxes(wx, wz, worldBoxes, 0.26),
      false,
      `thatched-hut doorway/interior local (${lx}, ${lz}) -> world (${wx.toFixed(2)}, ${wz.toFixed(2)}) must be passable`,
    );
  }

  // Solid front-wall-left, front-wall-right, left-wall, right-wall, and back-wall must BLOCK
  for (const [lx, lz] of [[-1.6, 1.85], [1.6, 1.85], [-2.45, 0], [2.45, 0], [0, -1.85]]) {
    const [wx, wz] = localToWorldXZ(lx, lz, hut.placement);
    assert.equal(
      isPointBlockedByBoxes(wx, wz, worldBoxes, 0.26),
      true,
      `thatched-hut wall local (${lx}, ${lz}) -> world (${wx.toFixed(2)}, ${wz.toFixed(2)}) must block`,
    );
  }
});

test('straw-shed open interior center stays 100% OPEN (zero invisible walls) while posts/back screen block', () => {
  const shed = SHELTER_SPECS['act1-straw-shed'];
  const worldBoxes = transformLocalCollisionBoxes(shed.collisionBoxes, shed.placement);
  assert.equal(worldBoxes.length, 7, 'straw-shed should have 7 segmented post/screen/prop boxes');

  // Verify ZERO collision box overlaps core open interior [-1.6, 1.6] x [-1.0, 1.8]
  for (const b of shed.collisionBoxes) {
    const overlapsCore =
      b.min[0] < 1.6 && b.max[0] > -1.6 &&
      b.min[2] < 1.8 && b.max[2] > -1.0;
    assert.equal(overlapsCore, false, `straw-shed box ${b.id} must NOT overlap openCore [-1.6,1.6]x[-1.0,1.8]`);
  }

  // Sweep walkable core interior with playerRadius = 0.26 (x in [-1.4, 1.4], z in [-1.0, 1.8])
  for (let lx = -1.4; lx <= 1.401; lx += 0.35) {
    for (let lz = -1.0; lz <= 1.801; lz += 0.4) {
      const [wx, wz] = localToWorldXZ(lx, lz, shed.placement);
      assert.equal(
        isPointBlockedByBoxes(wx, wz, worldBoxes, 0.26),
        false,
        `straw-shed interior local (${lx.toFixed(2)}, ${lz.toFixed(1)}) must NOT be blocked by invisible walls`,
      );
    }
  }

  // Front entry center (0, 1.85) and (0, 2.0) must also be open
  for (const [lx, lz] of [[0, 1.85], [0, 2.0]]) {
    const [frontX, frontZ] = localToWorldXZ(lx, lz, shed.placement);
    assert.equal(isPointBlockedByBoxes(frontX, frontZ, worldBoxes, 0.26), false);
  }

  // Back bamboo screen (0, -1.85), corner posts, workbench, and leaning poles must block
  for (const [lx, lz] of [[0, -1.85], [-2.45, 1.85], [2.45, 1.85], [2.05, 0], [-2.15, -0.4]]) {
    const [wx, wz] = localToWorldXZ(lx, lz, shed.placement);
    assert.equal(
      isPointBlockedByBoxes(wx, wz, worldBoxes, 0.26),
      true,
      `straw-shed structural obstacle local (${lx}, ${lz}) must block`,
    );
  }
});

test('isPointBlockedByBoxes also supports legacy flat [minX, maxX, minZ, maxZ] tuples', () => {
  const legacyBoxes = [[-2, 2, -1, 1]];
  assert.equal(isPointBlockedByBoxes(0, 0, legacyBoxes, 0.26), true);
  assert.equal(isPointBlockedByBoxes(2.2, 0, legacyBoxes, 0.26), true);
  assert.equal(isPointBlockedByBoxes(2.3, 0, legacyBoxes, 0.26), false);
});

// ============================================================================
// 4. Loader Contract (high / low / simple / fallback / userData preservation)
// ============================================================================

test('createBundleELoader loads high/low GLB, preserves userData.item/interactive/cardId, and handles background huts', async () => {
  const { THREE, makeMockParsedScene, live } = createMockThree();
  const validGlb = makeMinimalGlb();
  const fetchedUrls = [];

  const mockFetch = async (url) => {
    fetchedUrls.push(url);
    return {
      ok: true,
      status: 200,
      async arrayBuffer() { return validGlb; },
    };
  };

  class MockGLTFLoader {
    async parseAsync(_buffer, _path) {
      return { scene: makeMockParsedScene('shelter') };
    }
  }

  const loader = createSheltersLoader({
    THREE,
    GLTFLoader: MockGLTFLoader,
    quality: 'high',
    baseUrl: '/game',
    fetchImpl: mockFetch,
  });

  const itemRef = { id: 'act1-thatched-hut' };
  const res = await loader.load('act1-thatched-hut', { itemRef });

  assert.equal(res.status, 'ready');
  assert.equal(res.cardId, 'act1-thatched-hut');
  assert.equal(res.interactive, true);
  assert.equal(res.lod, 'high');
  assert.ok(fetchedUrls[0].endsWith('/game/assets/shelters/thatched-hut.high.glb'));
  assert.equal(res.root.position.x, -12.4);
  assert.equal(res.root.position.z, 0.1);
  assert.equal(res.root.rotation.y, 0.57);
  assert.equal(res.root.userData.cardId, 'act1-thatched-hut');
  assert.equal(res.root.userData.interactive, true);
  assert.equal(res.root.userData.item, itemRef);

  // Every child mesh must preserve userData.item and userData.interactive
  let meshCount = 0;
  res.root.traverse((o) => {
    if (o.isMesh) {
      meshCount++;
      assert.equal(o.userData.item, itemRef);
      assert.equal(o.userData.interactive, true);
      assert.equal(o.userData.cardId, 'act1-thatched-hut');
    }
  });
  assert.ok(meshCount > 0);

  // Background shelter must have interactive: false and cardId: null
  const bgRes = await loader.loadBackground(0);
  assert.equal(bgRes.status, 'ready');
  assert.equal(bgRes.interactive, false);
  assert.equal(bgRes.cardId, null);
  bgRes.root.traverse((o) => {
    if (o.isMesh) {
      assert.equal(o.userData.item, null);
      assert.equal(o.userData.interactive, false);
      assert.equal(o.userData.cardId, null);
    }
  });

  // Clean up both loaded scenes
  disposeBundleEAsset(res.root);
  disposeBundleEAsset(bgRes.root);
  assert.equal(live.geometries.size, 0);
  assert.equal(live.materials.size, 0);
  assert.equal(live.textures.size, 0);
});

test('createBundleELoader supports simple mode and degrades to fallback without unhandled rejections', async () => {
  const { THREE } = createMockThree();

  // Simple mode skips network fetch completely
  let fetchCalled = false;
  const simpleLoader = createGearLoader({
    THREE,
    GLTFLoader: null,
    quality: 'simple',
    baseUrl: '',
    fetchImpl: async () => { fetchCalled = true; throw new Error('should not fetch'); },
  });

  const simpleRes = await simpleLoader.load('act1-clay-pot', { itemRef: { id: 'act1-clay-pot' } });
  assert.equal(fetchCalled, false);
  assert.equal(simpleRes.status, 'simple');
  assert.equal(simpleRes.cardId, 'act1-clay-pot');
  assert.equal(simpleRes.interactive, true);
  assert.equal(simpleRes.fallback, 'act1-prop-clay_pot-v0-procedural');

  // HTTP 404 degrades cleanly to fallback (never rejects)
  const failing404Loader = createGearLoader({
    THREE,
    GLTFLoader: class { async parseAsync() { throw new Error('unused'); } },
    quality: 'low',
    baseUrl: '',
    fetchImpl: async () => ({ ok: false, status: 404, async arrayBuffer() { return new ArrayBuffer(0); } }),
  });

  const fail404 = await failing404Loader.load('act1-fishing-net');
  assert.equal(fail404.status, 'fallback');
  assert.equal(fail404.cardId, 'act1-fishing-net');
  assert.equal(fail404.fallback, 'bank() / act1-fishing-net');
  assert.match(fail404.reason, /404/);

  // External URI inside GLB must be rejected to fallback
  const externalUriGlb = makeMinimalGlb({
    asset: { version: '2.0' },
    buffers: [],
    images: [{ uri: 'https://evil.example/tex.png' }],
  });
  const extLoader = createGearLoader({
    THREE,
    GLTFLoader: class { async parseAsync() { return { scene: {} }; } },
    quality: 'high',
    baseUrl: '',
    fetchImpl: async () => ({ ok: true, status: 200, async arrayBuffer() { return externalUriGlb; } }),
  });

  const extFail = await extLoader.load('act1-carrying-pole');
  assert.equal(extFail.status, 'fallback');
  assert.equal(extFail.fallback, 'bank() / act1-carrying-pole');
  assert.match(extFail.reason, /external URI/i);
});

// ============================================================================
// 5. Resource Disposal Contract
// ============================================================================

test('disposeBundleEAsset disposes geometries, materials, and textures cleanly to zero', () => {
  assert.equal(disposeBundleEAsset, disposeGearAsset);

  const { THREE, makeMockParsedScene, live } = createMockThree();
  const parent = new THREE.Group('scene');
  const root = makeMockParsedScene('disposal-test');
  parent.add(root);

  assert.equal(live.geometries.size, 2);
  assert.equal(live.materials.size, 2);
  assert.equal(live.textures.size, 2);

  const stats = disposeBundleEAsset(root);
  assert.equal(stats.geometries, 2);
  assert.equal(stats.materials, 2);
  assert.equal(stats.textures, 2);
  assert.equal(root.parent, null, 'disposed root must be removed from parent');
  assert.equal(parent.children.length, 0);
  assert.equal(live.geometries.size, 0);
  assert.equal(live.materials.size, 0);
  assert.equal(live.textures.size, 0);

  // Safe no-op on null/undefined
  const emptyStats = disposeBundleEAsset(null);
  assert.equal(emptyStats.total, 0);
});

// ============================================================================
// 6. Attribution & Provenance Contract (BK-11, BK-12, verbatim BK-03, zero TanitXR)
// ============================================================================

test('getBundleEAttributions includes BK-11, BK-12, exact verbatim BK-03 clay pot, and NEVER rejected Tanit XR', () => {
  const shelterAttrs = getSheltersAttributions();
  const gearAttrs = getGearAttributions();

  assert.ok(Array.isArray(shelterAttrs) && shelterAttrs.length >= 5);
  assert.deepEqual(shelterAttrs, gearAttrs, 'both modules expose unified Bundle E attribution list');

  const ids = new Set(gearAttrs.map((a) => a.vocab_id));
  for (const requiredId of [
    'act1-thatched-hut',
    'act1-straw-shed',
    'act1-fishing-net',
    'act1-clay-pot',
    'act1-carrying-pole',
  ]) {
    assert.ok(ids.has(requiredId), `attribution list must include ${requiredId}`);
  }

  // Exact verbatim BK-03 clay pot metadata
  const potAttr = gearAttrs.find((a) => a.vocab_id === 'act1-clay-pot');
  assert.equal(potAttr.asset_id, 'act1-prop-clay_pot-v1-lod0');
  assert.equal(potAttr.author, 'Three-Hundred-Years-of-Bangka Project Contributors');
  assert.equal(potAttr.license_id, 'SELF-OWNED-PROJECT');
  assert.equal(potAttr.license_version, 'internal-v1');
  assert.equal(potAttr.license_url, 'docs/bangka-3d/02-spec.md#b-零素材費與商用資格');
  assert.equal(potAttr.acquisition_cost_twd, 0);
  assert.equal(
    potAttr.delivery.sha256,
    'a610a703caa26e6836ab99ca6c176a3f34679cd845e75133e89ac2abfced7f59',
  );
  assert.equal(potAttr.delivery.triangles, 1344);
  assert.equal(potAttr.delivery.materials, 3);
  assert.equal(potAttr.delivery.bytes, 76240);
  assert.equal(potAttr.fallback_asset_id, 'act1-prop-clay_pot-v0-procedural');
  assert.equal(potAttr.historical.evidence_level, '推定');
  assert.deepEqual(potAttr.historical.depicted_era_range, [1700, 1735]);
  assert.equal(potAttr.historical.disclosed_before_interaction, true);
  assert.equal(potAttr.modification_history.parent_asset_id, 'act1-prop-clay_pot-v0-procedural');
  assert.equal(
    potAttr.modification_history.parent_version,
    '165724ea394aa14d67501df61a4ba2aa7782e23b',
  );

  // All published entries must be NT$0 and commercially cleared
  for (const entry of gearAttrs) {
    assert.equal(entry.acquisition_cost_twd, 0);
    assert.equal(entry.b2_clauses.commercial_use, true);
    assert.equal(entry.b2_clauses.derivatives_allowed, true);
    assert.equal(entry.b2_clauses.public_web_redistribution, true);
    assert.equal(entry.b2_clauses.ai_assisted_processing_allowed, true);
  }

  // Rejected Tanit XR external candidate MUST NEVER appear in public attribution list!
  const serialized = JSON.stringify(gearAttrs);
  assert.equal(serialized.includes('Tanit'), false, 'Tanit XR must never appear in public attributions');
  assert.equal(serialized.includes('CC-BY-NC-SA'), false, 'CC-BY-NC-SA must never appear in public attributions');
  assert.equal(serialized.includes('tanitxr'), false, 'tanitxr asset_id must never appear in public attributions');
  assert.equal(serialized.includes('Patrick Molen'), false, 'rejected author must never appear in public attributions');
});

// ============================================================================
// 7. Gear Picking Contract (Open Net Holes & Empty Gaps Must Never Misfire)
// ============================================================================

test('pickGearHit enforces open-net-hole and inter-object gap non-misfire rules', () => {
  const netItem = { id: 'act1-fishing-net' };
  const potItem = { id: 'act1-clay-pot' };
  const poleItem = { id: 'act1-carrying-pole' };

  // 1. Direct twine hit returns fishing-net
  assert.equal(
    pickGearHit([{ distance: 3.1, object: { userData: { item: netItem, interactive: true } } }], null, null),
    netItem,
  );

  // 2. Direct hit on clay pot or carrying pole returns only its own card
  assert.equal(
    pickGearHit([{ distance: 2.5, object: { userData: { item: potItem, interactive: true } } }], null, null),
    potItem,
  );
  assert.equal(
    pickGearHit([{ distance: 4.0, object: { userData: { item: poleItem, interactive: true } } }], null, null),
    poleItem,
  );

  // 3. Empty gap / open net hole hitting empty sky (no intersections) returns null (never snaps!)
  assert.equal(pickGearHit([], null, null), null);

  // 4. Open net hole where ray passes through hole and hits ground/water (item: null) returns null
  assert.equal(
    pickGearHit(
      [
        { distance: 4.2, object: { userData: { item: null, interactive: false } } },
        // Even if a distant interactive mesh was behind the ground, frontmost hit blocks it
        { distance: 9.0, object: { userData: { item: potItem, interactive: true } } },
      ],
      null,
      null,
    ),
    null,
  );

  // 5. Non-interactive background hut hit returns null even if interactive prop lies behind it
  assert.equal(
    pickGearHit(
      [
        { distance: 2.0, object: { userData: { item: null, interactive: false } } },
        { distance: 6.0, object: { userData: { item: netItem, interactive: true } } },
      ],
      null,
      null,
    ),
    null,
  );

  // 6. Badge hit within screen tolerance and unoccluded succeeds
  assert.equal(
    pickGearHit(
      [{ distance: 5.0, object: { userData: { item: null } } }],
      { item: netItem, distance: 3.2, screenDistPx: 12, touch: false },
      null,
    ),
    netItem,
  );

  // 7. Badge hit outside tolerance (clicking gap near badge) returns null
  assert.equal(
    pickGearHit(
      [],
      { item: netItem, distance: 3.2, screenDistPx: 22, touch: false },
      null,
    ),
    null,
  );

  // 8. Occluded badge behind a solid wall (wall at 2.0m, badge at 5.0m) returns null
  assert.equal(
    pickGearHit(
      [{ distance: 2.0, object: { userData: { item: null, interactive: false } } }],
      { item: potItem, distance: 5.0, screenDistPx: 5, touch: true },
      null,
    ),
    null,
  );

  // 9. Ring hit unoccluded succeeds; occluded ring returns null
  assert.equal(
    pickGearHit(
      [{ distance: 4.0, object: { userData: { item: null } } }],
      null,
      { item: poleItem, distance: 4.1 },
    ),
    poleItem,
  );
  assert.equal(
    pickGearHit(
      [{ distance: 2.0, object: { userData: { item: null } } }],
      null,
      { item: poleItem, distance: 4.1 },
    ),
    null,
  );
});

// ============================================================================
// 8. Manifest Merge, BK-03 SHA Tamper Guard, Abort Cancellation, & Wrapper
// ============================================================================

test('applySheltersManifest and applyGearManifest merge runtime manifests and reject BK-03 SHA tampering', () => {
  const mergedShelters = applySheltersManifest({
    variants: {
      'straw-shed': {
        high: { path: 'assets/shelters/straw-shed.high.glb', triangles: 5100 },
        low: { path: 'assets/shelters/straw-shed.low.glb', triangles: 2400 },
        collisionBoxes: [
          { id: 'back-screen', role: 'screen', min: [-2.65, 0, -2.1], max: [2.65, 2.6, -1.9] },
        ],
      },
    },
  });
  assert.equal(mergedShelters['act1-straw-shed'].collisionBoxes.length, 1);
  assert.equal(mergedShelters['act1-straw-shed'].manifestMeta.high.triangles, 5100);

  // Valid BK-03 SHA passes
  const mergedGear = applyGearManifest({
    items: {
      'clay-pot': {
        sha256: BK03_CLAY_POT_LOCK.sha256,
        triangles: 1344,
      },
    },
  });
  assert.equal(mergedGear['act1-clay-pot'].manifestMeta.triangles, 1344);

  // Tampered BK-03 SHA MUST throw!
  assert.throws(
    () =>
      applyGearManifest({
        items: {
          'clay-pot': {
            sha256: '0000000000000000000000000000000000000000000000000000000000000000',
          },
        },
      }),
    /SHA-256 mismatch/,
  );
});

test('createBundleELoader cancelAll aborts in-flight loads and disposes late scenes without leaks', async () => {
  const { THREE, makeMockParsedScene, live } = createMockThree();
  const validGlb = makeMinimalGlb();
  let releaseParse;
  const parseGate = new Promise((resolve) => { releaseParse = resolve; });

  const loader = createSheltersLoader({
    THREE,
    GLTFLoader: class {
      async parseAsync() {
        await parseGate;
        return { scene: makeMockParsedScene('late-shelter') };
      }
    },
    quality: 'high',
    baseUrl: '',
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      async arrayBuffer() { return validGlb; },
    }),
  });

  const pending = loader.load('act1-straw-shed');
  // Yield one microtask so fetch finishes and parseAsync is awaiting gate
  await Promise.resolve();
  await Promise.resolve();
  loader.cancelAll();
  releaseParse();

  const res = await pending;
  assert.equal(res.status, 'aborted');
  assert.equal(res.root, null);
  assert.equal(live.geometries.size, 0, 'late scene geometries must be disposed on abort');
  assert.equal(live.materials.size, 0, 'late scene materials must be disposed on abort');
  assert.equal(live.textures.size, 0, 'late scene textures must be disposed on abort');
});

test('getBundleEAttributionManifest declares zero cost and rejected_candidates_included=false', () => {
  const doc = getBundleEAttributionManifest();
  assert.equal(doc.rejected_candidates_included, false);
  assert.equal(doc.total_acquisition_cost_twd, 0);
  assert.equal(doc.published_asset_count, 5);
  assert.equal(doc.assets.length, 5);
});

test('applySheltersManifest and applyGearManifest support {minX,maxX,minZ,maxZ} boxes and high.file/low.file schemas', () => {
  const shelters = applySheltersManifest({
    variants: {
      'thatched-hut': {
        id: 'act1-structure-thatched-hut-v1',
        collisionBoxes: [
          { id: 'back-wall', minX: -2.58, maxX: 2.58, minZ: -1.98, maxZ: -1.72 },
          { id: 'front-wall-left', minX: -2.58, maxX: -0.66, minZ: 1.72, maxZ: 1.98 },
          { id: 'front-wall-right', minX: 0.66, maxX: 2.58, minZ: 1.72, maxZ: 1.98 },
        ],
      },
    },
  });
  const boxes = transformLocalCollisionBoxes(
    shelters['act1-thatched-hut'].collisionBoxes,
    shelters['act1-thatched-hut'].placement,
  );
  assert.equal(boxes.length, 3);
  const [doorX, doorZ] = localToWorldXZ(0, 1.85, shelters['act1-thatched-hut'].placement);
  const [wallX, wallZ] = localToWorldXZ(-1.6, 1.85, shelters['act1-thatched-hut'].placement);
  assert.equal(isPointBlockedByBoxes(doorX, doorZ, boxes, 0.26), false);
  assert.equal(isPointBlockedByBoxes(wallX, wallZ, boxes, 0.26), true);

  const gear = applyGearManifest({
    assets: {
      'fishing-net': {
        high: { file: 'fishing-net.high.glb', triangles: 6740 },
        low: { file: 'fishing-net.low.glb', triangles: 2828 },
      },
      'clay-pot': {
        sha256: BK03_CLAY_POT_LOCK.sha256,
        triangles: 1344,
      },
    },
  });
  assert.equal(gear['act1-fishing-net'].glb.high, 'assets/gear/fishing-net.high.glb');
  assert.equal(gear['act1-fishing-net'].glb.low, 'assets/gear/fishing-net.low.glb');
  assert.equal(gear['act1-clay-pot'].manifestMeta.triangles, 1344);
});


