/**
 * @fileoverview Shared pure-ES-Module runtime utilities for 《艋舺三百年》 Bundle E
 * (BK-11 Shelters & BK-12 Riverbank Gear).
 *
 * Zero external dependencies; compatible with both modern browsers (Three.js r160
 * & preview/bundle-e/) and Node.js v22 ESM unit tests.
 */

/**
 * Default Bundle E LOD thresholds matching `index.html` (`lodFor`, L134-138)
 * and `02-spec.md` E3: 160 / 48 CSS px with ±10% hysteresis bands.
 */
export const BUNDLE_E_LOD_THRESHOLDS = Object.freeze({
  highPx: 160,
  midPx: 48,
  hysteresis: 0.1,
  highPromotePx: 176,   // 160 * 1.10
  highDemotePx: 144,    // 160 * 0.90
  midPromotePx: 52.8,   // 48 * 1.10
  midDemotePx: 43.2,    // 48 * 0.90
});

/**
 * Default player horizontal collision radius in metres, matching `index.html`
 * `allowed(x, z)` (`0.26` m, L1311).
 */
export const DEFAULT_PLAYER_RADIUS = 0.26;

/**
 * Select LOD level (`0` = low/far, `1` = mid, `2` = high/near) from projected
 * screen height in CSS pixels with 10% hysteresis around 160 px and 48 px.
 *
 * Matches `index.html` `lodFor(px, last)` (L134-138, L1138).
 *
 * @param {number} projectedHeightPx - Projected vertical height of asset in CSS px.
 * @param {number|null|undefined} [prevLod] - Previous frame LOD (`0 | 1 | 2`), or omitted for initial selection.
 * @returns {0|1|2} Selected LOD tier.
 */
export function selectBundleELod(projectedHeightPx, prevLod) {
  if (!Number.isFinite(projectedHeightPx) || projectedHeightPx <= 0) {
    return 0;
  }
  if (prevLod === undefined || prevLod === null) {
    if (projectedHeightPx >= BUNDLE_E_LOD_THRESHOLDS.highPx) return 2;
    if (projectedHeightPx >= BUNDLE_E_LOD_THRESHOLDS.midPx) return 1;
    return 0;
  }
  const highCutoff =
    prevLod === 2
      ? BUNDLE_E_LOD_THRESHOLDS.highDemotePx
      : BUNDLE_E_LOD_THRESHOLDS.highPromotePx;
  if (projectedHeightPx >= highCutoff) return 2;

  const midCutoff =
    prevLod >= 1
      ? BUNDLE_E_LOD_THRESHOLDS.midDemotePx
      : BUNDLE_E_LOD_THRESHOLDS.midPromotePx;
  if (projectedHeightPx >= midCutoff) return 1;

  return 0;
}

/**
 * Alias for {@link selectBundleELod} matching Bundle D/E naming in `index.html`.
 */
export const lodForBundleE = selectBundleELod;

/**
 * Convert a local-space `(lx, lz)` coordinate into world-space `[wx, wz]`
 * using Three.js right-handed Y-axis rotation (`rotation.y = rotY`).
 *
 * @param {number} lx - Local X coordinate (m).
 * @param {number} lz - Local Z coordinate (m).
 * @param {{ position: readonly [number, number, number], rotY?: number }} placement - World transform.
 * @returns {[number, number]} World `[wx, wz]`.
 */
export function localToWorldXZ(lx, lz, placement) {
  const [px, , pz] = placement.position;
  const a = placement.rotY ?? 0;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [px + lx * c + lz * s, pz - lx * s + lz * c];
}

/**
 * @typedef {Object} LocalCollisionBox
 * @property {string} [id] - Segment identifier (e.g. `'front-left-wall'`, `'back-screen'`).
 * @property {string} [role] - Semantic role (`'wall' | 'post' | 'screen' | 'prop'`).
 * @property {readonly [number, number, number]} min - Local `[minX, minY, minZ]` in metres.
 * @property {readonly [number, number, number]} max - Local `[maxX, maxY, maxZ]` in metres.
 */

/**
 * @typedef {Object} WorldCollisionBox
 * @property {string} id - Segment identifier.
 * @property {string} role - Semantic role.
 * @property {number} centerX - Oriented box center X in world space.
 * @property {number} centerZ - Oriented box center Z in world space.
 * @property {number} halfW - Local half-width along local X axis.
 * @property {number} halfD - Local half-depth along local Z axis.
 * @property {number} rotY - Y-axis rotation in radians.
 * @property {number} cos - Precomputed `Math.cos(rotY)`.
 * @property {number} sin - Precomputed `Math.sin(rotY)`.
 * @property {number} minY - Minimum Y in world space.
 * @property {number} maxY - Maximum Y in world space.
 * @property {[number, number, number, number]} aabb - Broad-phase world AABB `[minX, maxX, minZ, maxZ]`.
 */

/**
 * Transform an array of local-space collision boxes into world-space oriented
 * bounding boxes (OBBs) plus exact broad-phase world AABBs.
 *
 * Using OBBs prevents tilted wall slabs (e.g. `thatched-hut` at `rotY = 0.57`
 * or `straw-shed` at `rotY = -0.87`) from inflating into doorways or open
 * interiors, keeping visual-to-collision error well within `02-spec.md` A2 (<= 0.2 m).
 *
 * @param {readonly LocalCollisionBox[]} localBoxes - Local collision box definitions.
 * @param {{ position: readonly [number, number, number], rotY?: number }} placement - World transform.
 * @returns {WorldCollisionBox[]} Transformed world-space boxes.
 */
export function transformLocalCollisionBoxes(localBoxes, placement) {
  if (!Array.isArray(localBoxes) || localBoxes.length === 0) return [];
  const [px, py, pz] = placement.position;
  const rotY = placement.rotY ?? 0;
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);

  return localBoxes.map((box, index) => {
    const [minX, minY, minZ] = box.min;
    const [maxX, maxY, maxZ] = box.max;
    const localCx = (minX + maxX) * 0.5;
    const localCz = (minZ + maxZ) * 0.5;
    const halfW = Math.abs(maxX - minX) * 0.5;
    const halfD = Math.abs(maxZ - minZ) * 0.5;

    const centerX = px + localCx * c + localCz * s;
    const centerZ = pz - localCx * s + localCz * c;

    const extX = Math.abs(c) * halfW + Math.abs(s) * halfD;
    const extZ = Math.abs(s) * halfW + Math.abs(c) * halfD;

    return {
      id: box.id ?? `box-${index}`,
      role: box.role ?? 'solid',
      centerX,
      centerZ,
      halfW,
      halfD,
      rotY,
      cos: c,
      sin: s,
      minY: py + minY,
      maxY: py + maxY,
      aabb: [centerX - extX, centerX + extX, centerZ - extZ, centerZ + extZ],
    };
  });
}

/**
 * Test whether horizontal point `(x, z)` with `playerRadius` is blocked by any
 * collision box. Supports both oriented {@link WorldCollisionBox} entries and
 * legacy `index.html` flat `[minX, maxX, minZ, maxZ]` AABB tuples.
 *
 * @param {number} x - World X position (m).
 * @param {number} z - World Z position (m).
 * @param {readonly (WorldCollisionBox | readonly [number, number, number, number])[]} worldBoxes - Collision boxes.
 * @param {number} [playerRadius=0.26] - Player collision radius in metres.
 * @returns {boolean} `true` if blocked, `false` if passable.
 */
export function isPointBlockedByBoxes(
  x,
  z,
  worldBoxes,
  playerRadius = DEFAULT_PLAYER_RADIUS,
) {
  if (!Array.isArray(worldBoxes) || worldBoxes.length === 0) return false;
  for (const b of worldBoxes) {
    if (Array.isArray(b)) {
      if (
        x > b[0] - playerRadius &&
        x < b[1] + playerRadius &&
        z > b[2] - playerRadius &&
        z < b[3] + playerRadius
      ) {
        return true;
      }
      continue;
    }
    if (!b || typeof b.centerX !== 'number') continue;
    // Fast broad-phase AABB reject
    if (Array.isArray(b.aabb)) {
      if (
        x <= b.aabb[0] - playerRadius ||
        x >= b.aabb[1] + playerRadius ||
        z <= b.aabb[2] - playerRadius ||
        z >= b.aabb[3] + playerRadius
      ) {
        continue;
      }
    }
    // Exact inverse Y-rotation into box local XZ frame
    const dx = x - b.centerX;
    const dz = z - b.centerZ;
    const cos = b.cos ?? Math.cos(b.rotY ?? 0);
    const sin = b.sin ?? Math.sin(b.rotY ?? 0);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (
      Math.abs(lx) < b.halfW + playerRadius &&
      Math.abs(lz) < b.halfD + playerRadius
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Dispose all geometries, materials, and textures owned by a loaded Bundle E
 * Three.js subtree, closing `ImageBitmap` sources when supported and detaching
 * `root` from its parent. Safe on `null`/`undefined` and deduplicates shared
 * resources via `Set`.
 *
 * Matches `index.html` `releaseModel(root)` (L188-199) and `02-spec.md` E5.
 *
 * @param {any} root - Loaded Three.js Object3D/Group root.
 * @returns {{ geometries: number, materials: number, textures: number, total: number }} Disposal summary.
 */
export function disposeBundleEAsset(root) {
  const stats = { geometries: 0, materials: 0, textures: 0, total: 0 };
  if (!root) return stats;

  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  if (typeof root.removeFromParent === 'function') {
    root.removeFromParent();
  }

  const visit = (node) => {
    if (!node) return;
    if (node.geometry && typeof node.geometry.dispose === 'function') {
      geometries.add(node.geometry);
    }
    const mats = Array.isArray(node.material)
      ? node.material
      : node.material
        ? [node.material]
        : [];
    for (const mat of mats) {
      if (!mat) continue;
      if (typeof mat.dispose === 'function') materials.add(mat);
      for (const value of Object.values(mat)) {
        if (value && value.isTexture && typeof value.dispose === 'function') {
          textures.add(value);
        }
      }
    }
  };

  if (typeof root.traverse === 'function') {
    root.traverse(visit);
  } else {
    visit(root);
  }

  for (const tex of textures) {
    tex.image?.close?.();
    tex.dispose();
  }
  for (const mat of materials) {
    mat.dispose();
  }
  for (const geo of geometries) {
    geo.dispose();
  }

  stats.geometries = geometries.size;
  stats.materials = materials.size;
  stats.textures = textures.size;
  stats.total = stats.geometries + stats.materials + stats.textures;
  return stats;
}

/**
 * Validate a raw GLB `ArrayBuffer` before passing it to `GLTFLoader.parseAsync`.
 * Enforces glTF 2.0 header magic (`0x46546c67`), exact byte length, valid JSON
 * chunk, and zero external buffer/image URIs (`02-spec.md` C2 / `index.html` L227-230).
 *
 * @param {ArrayBuffer} bytes - Raw binary GLB payload.
 * @returns {object} Parsed glTF JSON chunk.
 */
export function validateGlbBuffer(bytes) {
  if (!(bytes instanceof ArrayBuffer) || bytes.byteLength < 20) {
    throw new Error('Invalid GLB: payload too short');
  }
  const header = new DataView(bytes);
  const magic = header.getUint32(0, true);
  const totalLen = header.getUint32(8, true);
  if (magic !== 0x46546c67 || totalLen !== bytes.byteLength) {
    throw new Error('Invalid GLB: magic or byteLength mismatch');
  }
  const jsonLen = header.getUint32(12, true);
  if (20 + jsonLen > bytes.byteLength) {
    throw new Error('Invalid GLB: truncated JSON chunk');
  }
  const json = JSON.parse(
    new TextDecoder().decode(new Uint8Array(bytes, 20, jsonLen)),
  );
  const refs = [...(json.buffers || []), ...(json.images || [])];
  if (refs.some((entry) => entry && typeof entry.uri === 'string' && entry.uri.length > 0)) {
    throw new Error('Invalid GLB: contains external URI');
  }
  return json;
}

/**
 * Resolve a relative asset path against an optional `baseUrl`.
 *
 * @param {string} baseUrl - Base URL prefix (e.g. `''`, `'.'`, `'/game'`, `'../../'`).
 * @param {string} assetPath - Repository-relative path (e.g. `'assets/shelters/thatched-hut.high.glb'`).
 * @returns {string} Joined URL.
 */
export function resolveAssetUrl(baseUrl, assetPath) {
  if (!baseUrl) return assetPath;
  const cleanBase = String(baseUrl).replace(/\/+$/, '');
  const cleanPath = String(assetPath).replace(/^\/+/, '');
  return `${cleanBase}/${cleanPath}`;
}

/**
 * Instantiate or reuse a `GLTFLoader` instance passed to {@link createAssetLoaderCore}.
 *
 * @param {any} GLTFLoader - Constructor or pre-constructed loader instance.
 * @returns {any} Loader instance.
 */
function resolveGltfLoader(GLTFLoader) {
  if (!GLTFLoader) return null;
  if (typeof GLTFLoader === 'function') return new GLTFLoader();
  if (typeof GLTFLoader.parseAsync === 'function' || typeof GLTFLoader.loadAsync === 'function') {
    return GLTFLoader;
  }
  return null;
}

/**
 * Tag a loaded Three.js root and all descendant meshes with canonical teaching
 * card metadata so `index.html` raycasting (`identify()`), hover labels, and
 * non-scoring background isolation remain exact.
 *
 * @param {any} root - Loaded Three.js Object3D root.
 * @param {{ cardId: string|null, interactive: boolean, itemRef?: any, assetId: string, lod: string }} meta
 */
export function tagBundleESubtree(root, meta) {
  const effectiveItem = meta.interactive ? (meta.itemRef ?? (meta.cardId ? { id: meta.cardId } : null)) : null;
  const effectiveCardId = meta.interactive ? meta.cardId : null;

  const apply = (node) => {
    if (!node) return;
    node.userData = node.userData || {};
    node.userData.item = effectiveItem;
    node.userData.interactive = Boolean(meta.interactive);
    node.userData.cardId = effectiveCardId;
    node.userData.bundleE = {
      assetId: meta.assetId,
      lod: meta.lod,
      interactive: Boolean(meta.interactive),
    };
  };

  if (typeof root.traverse === 'function') {
    root.traverse(apply);
  } else {
    apply(root);
  }
}

/**
 * Shared loader factory used by `shelters-module.mjs` and `gear-module.mjs`.
 *
 * Never rejects with unhandled promise rejections on asset/network failure:
 * degrades gracefully to the spec's procedural `bank()` fallback while keeping
 * `cardId` and `interactive` intact (`02-spec.md` E4 & E5).
 *
 * @param {object} config
 * @param {any} [config.THREE] - Three.js namespace (optional for pure-data/simple mode).
 * @param {any} [config.GLTFLoader] - Three.js `GLTFLoader` class or instance.
 * @param {'high'|'low'|'simple'|'canvas'} [config.quality='high'] - Target visual quality tier.
 * @param {string} [config.baseUrl=''] - Base URL prefix for GLB/manifest requests.
 * @param {typeof fetch} [config.fetchImpl] - Custom fetch implementation (defaults to `globalThis.fetch`).
 * @param {number} [config.timeoutMs=12000] - Per-asset fetch/decode timeout in ms (`02-spec.md` E4: 12s).
 * @param {Record<string, any>} config.specs - Map of spec key -> asset spec.
 * @param {readonly any[]} [config.backgroundSpecs=[]] - Optional non-scoring background specs.
 * @param {string} [config.manifestPath] - Default relative path to `manifest.json`.
 * @param {(manifest: any, specs: Record<string, any>) => void} [config.onManifest] - Manifest merger callback.
 */
export function createAssetLoaderCore({
  THREE = null,
  GLTFLoader = null,
  quality = 'high',
  baseUrl = '',
  fetchImpl = globalThis.fetch,
  timeoutMs = 12000,
  specs,
  backgroundSpecs = [],
  manifestPath = null,
  onManifest = null,
}) {
  const activeControllers = new Set();
  const normalizedQuality =
    quality === 'canvas' || quality === 'simple'
      ? 'simple'
      : quality === 'low'
        ? 'low'
        : 'high';

  let currentQuality = normalizedQuality;
  let gltfLoaderInstance = null;

  function cancelAll() {
    for (const ctrl of activeControllers) {
      ctrl.abort();
    }
    activeControllers.clear();
  }

  async function loadManifest(overrideUrl) {
    const target = overrideUrl ?? (manifestPath ? resolveAssetUrl(baseUrl, manifestPath) : null);
    if (!target || typeof fetchImpl !== 'function') {
      return { status: 'skipped', manifest: null };
    }
    try {
      const response = await fetchImpl(target, { mode: 'same-origin', redirect: 'error' });
      if (!response || !response.ok) {
        return { status: 'fallback', reason: `HTTP ${response?.status ?? 'error'}`, manifest: null };
      }
      const manifest = await response.json();
      if (typeof onManifest === 'function') {
        onManifest(manifest, specs);
      }
      return { status: 'ready', manifest };
    } catch (error) {
      return {
        status: 'fallback',
        reason: error?.message || 'Manifest fetch failed',
        error,
        manifest: null,
      };
    }
  }

  async function loadSpec(spec, options = {}) {
    const tier = options.quality ?? currentQuality;
    const isSimple = tier === 'simple' || tier === 'canvas';
    const interactive = Boolean(spec.interactive);
    const cardId = interactive ? spec.cardId : null;
    const itemRef = interactive ? (options.itemRef ?? { id: cardId }) : null;

    if (isSimple) {
      return {
        status: 'simple',
        assetId: spec.assetId,
        cardId,
        interactive,
        lod: 'simple',
        fallback: spec.fallback,
        root: options.fallbackRoot ?? null,
        collisionBoxes: transformLocalCollisionBoxes(spec.collisionBoxes ?? [], spec.placement),
        dispose: () => ({ geometries: 0, materials: 0, textures: 0, total: 0 }),
      };
    }

    const glbRelPath = tier === 'low' ? (spec.glb?.low ?? spec.glb?.high) : spec.glb?.high;
    if (!glbRelPath) {
      return {
        status: 'fallback',
        reason: `No GLB path configured for ${spec.assetId}`,
        assetId: spec.assetId,
        cardId,
        interactive,
        lod: 'simple',
        fallback: spec.fallback,
        root: options.fallbackRoot ?? null,
      };
    }

    const loader = gltfLoaderInstance ?? (gltfLoaderInstance = resolveGltfLoader(GLTFLoader));
    if (!loader) {
      return {
        status: 'fallback',
        reason: 'GLTFLoader unavailable',
        assetId: spec.assetId,
        cardId,
        interactive,
        lod: 'simple',
        fallback: spec.fallback,
        root: options.fallbackRoot ?? null,
      };
    }

    if (typeof fetchImpl !== 'function') {
      return {
        status: 'fallback',
        reason: 'fetch implementation unavailable',
        assetId: spec.assetId,
        cardId,
        interactive,
        lod: 'simple',
        fallback: spec.fallback,
        root: options.fallbackRoot ?? null,
      };
    }

    const controller = new AbortController();
    activeControllers.add(controller);
    const externalSignal = options.signal;
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) controller.abort();
      else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, options.timeoutMs ?? timeoutMs);

    try {
      const url = resolveAssetUrl(baseUrl, glbRelPath);
      const response = await fetchImpl(url, {
        signal: controller.signal,
        mode: 'same-origin',
        redirect: 'error',
      });
      if (!response || !response.ok) {
        throw new Error(`HTTP ${response?.status ?? 'network-error'} fetching ${url}`);
      }
      const bytes = await response.arrayBuffer();
      if (controller.signal.aborted) {
        throw new Error(timedOut ? 'Timeout loading GLB' : 'Aborted');
      }

      validateGlbBuffer(bytes);

      const parsed = await loader.parseAsync(bytes, '');
      const sceneRoot = parsed?.scene;
      if (!sceneRoot) {
        throw new Error('GLB parsed without scene');
      }
      if (typeof sceneRoot.getObjectByProperty === 'function' && !sceneRoot.getObjectByProperty('isMesh', true)) {
        disposeBundleEAsset(sceneRoot);
        throw new Error('GLB scene contains no meshes');
      }
      if (controller.signal.aborted) {
        disposeBundleEAsset(sceneRoot);
        throw new Error(timedOut ? 'Timeout decoding GLB' : 'Aborted');
      }

      const [px, py, pz] = spec.placement.position;
      if (sceneRoot.position?.set) {
        sceneRoot.position.set(px, py, pz);
      } else if (sceneRoot.position) {
        sceneRoot.position.x = px;
        sceneRoot.position.y = py;
        sceneRoot.position.z = pz;
      }
      if (sceneRoot.rotation) {
        sceneRoot.rotation.y = spec.placement.rotY ?? 0;
      }
      sceneRoot.name = spec.rootName ?? `bundle-e-${spec.assetId}`;

      tagBundleESubtree(sceneRoot, {
        cardId,
        interactive,
        itemRef,
        assetId: spec.assetId,
        lod: tier,
      });

      return {
        status: 'ready',
        assetId: spec.assetId,
        cardId,
        interactive,
        lod: tier,
        url,
        fallback: spec.fallback,
        root: sceneRoot,
        collisionBoxes: transformLocalCollisionBoxes(spec.collisionBoxes ?? [], spec.placement),
        dispose: () => disposeBundleEAsset(sceneRoot),
      };
    } catch (error) {
      const aborted = controller.signal.aborted && !timedOut;
      return {
        status: aborted ? 'aborted' : 'fallback',
        reason: timedOut ? `Timeout (${options.timeoutMs ?? timeoutMs} ms)` : (error?.message || 'GLB load failed'),
        error,
        assetId: spec.assetId,
        cardId,
        interactive,
        lod: 'simple',
        fallback: spec.fallback,
        root: options.fallbackRoot ?? null,
        collisionBoxes: transformLocalCollisionBoxes(spec.collisionBoxes ?? [], spec.placement),
      };
    } finally {
      clearTimeout(timer);
      activeControllers.delete(controller);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  return {
    get quality() {
      return currentQuality;
    },
    setQuality(next) {
      currentQuality =
        next === 'canvas' || next === 'simple'
          ? 'simple'
          : next === 'low'
            ? 'low'
            : 'high';
    },
    specs,
    backgroundSpecs,
    THREE,
    loadManifest,
    load(idOrKey, options = {}) {
      const spec = specs[idOrKey];
      if (!spec) {
        return Promise.resolve({
          status: 'fallback',
          reason: `Unknown Bundle E asset key: ${idOrKey}`,
          assetId: String(idOrKey),
          cardId: null,
          interactive: false,
          lod: 'simple',
          fallback: null,
          root: null,
        });
      }
      return loadSpec(spec, options);
    },
    loadBackground(indexOrId, options = {}) {
      const bg =
        typeof indexOrId === 'number'
          ? backgroundSpecs[indexOrId]
          : backgroundSpecs.find((entry) => entry.id === indexOrId);
      if (!bg) {
        return Promise.resolve({
          status: 'fallback',
          reason: `Unknown background shelter: ${indexOrId}`,
          assetId: String(indexOrId),
          cardId: null,
          interactive: false,
          lod: 'simple',
          fallback: null,
          root: null,
        });
      }
      const parentSpec = specs[bg.variantCardId];
      const mergedSpec = {
        ...parentSpec,
        assetId: bg.id,
        rootName: `bundle-e-${bg.id}`,
        cardId: null,
        interactive: false,
        placement: bg.placement,
        fallback: bg.fallback,
      };
      return loadSpec(mergedSpec, { ...options, itemRef: null });
    },
    cancelAll,
    dispose: disposeBundleEAsset,
  };
}

/**
 * Verbatim BK-03 clay pot immutable lock data from:
 * - `pipeline/release/current/scene-manifest.json`
 * - `pipeline/release/current/attribution.json`
 *
 * Reused verbatim in BK-12 (#13) without rebuilding or modifying the GLB.
 */
export const BK03_CLAY_POT_ATTRIBUTION = Object.freeze({
  ticket: 'BK-03 (#4) / reused in BK-12 (#13)',
  acquisition_cost_twd: 0,
  asset_id: 'act1-prop-clay_pot-v1-lod0',
  author: 'Three-Hundred-Years-of-Bangka Project Contributors',
  b2_clauses: Object.freeze({
    ai_assisted_processing_allowed: true,
    commercial_use: true,
    derivatives_allowed: true,
    embedded_materials_and_fonts_cleared: true,
    platform_terms_compatible: true,
    public_web_redistribution: true,
  }),
  delivery: Object.freeze({
    bytes: 76240,
    format: 'glb',
    materials: 3,
    path: 'pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb',
    release_relative_path: 'assets/act1-prop-clay_pot-v1-lod0.glb',
    sha256: 'a610a703caa26e6836ab99ca6c176a3f34679cd845e75133e89ac2abfced7f59',
    triangles: 1344,
    vertices: 1470,
  }),
  fallback_asset_id: 'act1-prop-clay_pot-v0-procedural',
  historical_id: 'hist-act1-clay_pot-v1',
  rights_id: 'rights-act1-clay_pot-v1',
  historical: Object.freeze({
    card_short_note_zh:
      '推定：18 世紀初淡水河岸交易碼頭脈絡下之日用／儲物陶罐示意，確切器型、紋飾與擺放數量非實測原貌。',
    conflicting_views_note:
      '目前未見艋舺渡口該位置出土同期完整陶罐之測繪圖；北臺灣陶瓷貿易文獻亦指出十七世紀以來同時流通原住民陶器與外來輸入陶瓷，故僅作教學示意。',
    depicted_era_range: Object.freeze([1700, 1735]),
    disclosed_before_interaction: true,
    evidence_level: '推定',
    references: Object.freeze([
      Object.freeze({
        author_or_institution:
          '文化部文化資產局／臺北市政府（引自 docs/bangka-3d/01-audit.md）',
        citation_rights: '政府公開檔案（限史料引用與文字判讀，不含無權照片貼圖）',
        cross_period_comparison_note: null,
        cross_period_reference: false,
        depicted_era: '18 世紀初艋舺河岸交易脈絡',
        depicted_era_range: Object.freeze([1700, 1735]),
        source_url:
          'https://data.boch.gov.tw/upload/file/2022-08-11/e30ed413-5d09-494a-85a6-6fafb54cd620/艋舺龍山寺保存計畫說明書.pdf#page=20',
        supported_details: '支持 18 世紀初河岸存在交易碼頭與日常往來物資脈絡。',
        title: '艋舺龍山寺保存計畫說明書（頁 20）',
        unsupported_details:
          '不能支持本模型之確切罐體尺寸、胎色、雙帶紋飾或三只並列擺放位置。',
        work_year: '2022',
      }),
      Object.freeze({
        author_or_institution: '盧泰康（國立臺南藝術大學藝術史學系）',
        citation_rights: '學術公開論文（僅書目與文字論述引用，未擷取圖檔作貼圖）',
        cross_period_comparison_note:
          '本論文涵蓋 1626–1642 年，早於第一幕 1700–1735 年，僅作為北臺灣水路陶瓷容器貿易之跨期背景對照，不作直接同期器型佐證。',
        cross_period_reference: true,
        depicted_era: '17 世紀前半（西班牙據北臺灣時期 1626–1642）',
        depicted_era_range: Object.freeze([1626, 1642]),
        source_url:
          'https://arthistory.tnnua.edu.tw/var/file/46/1046/img/770/119532063.pdf',
        supported_details:
          '跨期背景參考：說明北臺灣早於 18 世紀即透過水路貿易流通裝盛物資之陶瓷容器。',
        title: '盧泰康〈十七世紀前半西班牙人在北臺灣的陶瓷貿易〉',
        unsupported_details:
          '年代較本幕早約數十年且地點含雞籠，不能直接證明 18 世紀初艋舺河岸即使用同款西班牙運補陶甕。',
        work_year: '2013',
      }),
    ]),
    scene_era: '18 世紀初（c. early 1700s）',
  }),
  license_checked_date: '2026-12-27',
  license_id: 'SELF-OWNED-PROJECT',
  license_url: 'docs/bangka-3d/02-spec.md#b-零素材費與商用資格',
  license_version: 'internal-v1',
  modification_history: Object.freeze({
    changes_summary:
      '依 index.html 既有 pot() 參數重建三只陶罐群組，補齊 NORMAL、TEXCOORD_0、線性 RGB COLOR_0、3 組 PBR metallicRoughness 材質與地面樞紐（minY=0），輸出零外部相依 .glb。',
    inspected_date: '2026-12-27',
    kind: 'derivative',
    modifier: 'BK-03 主責（Gemini）',
    parent_asset_id: 'act1-prop-clay_pot-v0-procedural',
    parent_version: '165724ea394aa14d67501df61a4ba2aa7782e23b',
    processing_params:
      'variant=selfmade-v1, radialSegments=16, pivot=ground_y0_local, anchor_world=[-2.16,0.06,4.62]',
    processing_tool: 'node pipeline/lib/glb-builder.mjs (pure Node.js v22, zero external deps)',
  }),
  retained_notice:
    '自製樣本資產（由 act1-prop-clay_pot-v0-procedural 重建為索引化 glTF 2.0 檔案），可商用、改作與離線再散布。',
  source_url: 'pipeline/lib/glb-builder.mjs',
  source_version: '1.0.0-selfmade-v1',
  vocab_en: 'clay pot',
  vocab_id: 'act1-clay-pot',
  vocab_ja: '土器（どき）',
  vocab_zh: '陶罐',
  work_title: '河岸陶罐組（自製 glTF 2.0 樣本包）',
});

const SHARED_B2_SELF_OWNED = Object.freeze({
  ai_assisted_processing_allowed: true,
  commercial_use: true,
  derivatives_allowed: true,
  embedded_materials_and_fonts_cleared: true,
  platform_terms_compatible: true,
  public_web_redistribution: true,
});

/**
 * Unified public attribution records for Bundle E (BK-11 + BK-12, including
 * verbatim BK-03 clay pot). Strictly excludes rejected external candidates
 * (`02-spec.md` B3).
 */
export const BUNDLE_E_ATTRIBUTIONS = Object.freeze([
  Object.freeze({
    ticket: 'BK-11 (#12)',
    acquisition_cost_twd: 0,
    asset_id: 'act1-structure-thatched-hut-v1',
    author: 'Three-Hundred-Years-of-Bangka Project Contributors (agy / shelters-modeler)',
    b2_clauses: SHARED_B2_SELF_OWNED,
    delivery: Object.freeze({
      format: 'glb',
      high_path: 'assets/shelters/thatched-hut.high.glb',
      low_path: 'assets/shelters/thatched-hut.low.glb',
      manifest_path: 'assets/shelters/manifest.json',
      materials: 3,
    }),
    fallback_asset_id: 'bank() / act1-thatched-hut',
    historical_id: 'hist-act1-thatched_hut-v1',
    rights_id: 'rights-act1-thatched_hut-v1',
    historical: Object.freeze({
      card_short_note_zh:
        '推定：18 世紀初淡水河岸封閉式茅草住居教學示意，屋架、編竹泥牆與門窗尺度非歷史實測原貌。',
      depicted_era_range: Object.freeze([1700, 1735]),
      disclosed_before_interaction: true,
      evidence_level: '推定',
      scene_era: '18 世紀初（c. early 1700s）',
    }),
    license_checked_date: '2026-12-28',
    license_id: 'SELF-OWNED-PROJECT',
    license_url: 'docs/bangka-3d/02-spec.md#b-零素材費與商用資格',
    license_version: 'internal-v1',
    retained_notice:
      '專案自製參數化住居模型（Blender 4.0–4.5，基準 4.0.2 + Sharp 程序貼圖 + glTF Transform），NT$0，可商用、改作與公開網頁再散布。',
    source_url: 'pipeline/shelters/shelters.py',
    vocab_en: 'thatched hut',
    vocab_id: 'act1-thatched-hut',
    vocab_ja: '茅葺き小屋（かやぶきごや）',
    vocab_zh: '茅草屋',
    work_title: '河岸封閉式茅草屋（自製共用住居模組）',
  }),
  Object.freeze({
    ticket: 'BK-11 (#12)',
    acquisition_cost_twd: 0,
    asset_id: 'act1-structure-straw-shed-v1',
    author: 'Three-Hundred-Years-of-Bangka Project Contributors (agy / shelters-modeler)',
    b2_clauses: SHARED_B2_SELF_OWNED,
    delivery: Object.freeze({
      format: 'glb',
      high_path: 'assets/shelters/straw-shed.high.glb',
      low_path: 'assets/shelters/straw-shed.low.glb',
      manifest_path: 'assets/shelters/manifest.json',
      materials: 3,
    }),
    fallback_asset_id: 'bank() / act1-straw-shed',
    historical_id: 'hist-act1-straw_shed-v1',
    rights_id: 'rights-act1-straw_shed-v1',
    historical: Object.freeze({
      card_short_note_zh:
        '推定：18 世紀初淡水河岸開放式草寮遮棚教學示意，便於辨識住居與勞作遮棚開口差異，非實測原貌。',
      depicted_era_range: Object.freeze([1700, 1735]),
      disclosed_before_interaction: true,
      evidence_level: '推定',
      scene_era: '18 世紀初（c. early 1700s）',
    }),
    license_checked_date: '2026-12-28',
    license_id: 'SELF-OWNED-PROJECT',
    license_url: 'docs/bangka-3d/02-spec.md#b-零素材費與商用資格',
    license_version: 'internal-v1',
    retained_notice:
      '專案自製參數化遮棚模型（Blender 4.0–4.5，基準 4.0.2 + Sharp 程序貼圖 + glTF Transform），NT$0，可商用、改作與公開網頁再散布。',
    source_url: 'pipeline/shelters/shelters.py',
    vocab_en: 'straw shed',
    vocab_id: 'act1-straw-shed',
    vocab_ja: '藁小屋（わらごや）',
    vocab_zh: '草寮',
    work_title: '河岸開放式草寮（自製共用住居模組）',
  }),
  Object.freeze({
    ticket: 'BK-12 (#13)',
    acquisition_cost_twd: 0,
    asset_id: 'act1-prop-fishing_net-v1',
    author: 'Three-Hundred-Years-of-Bangka Project Contributors (agy / gear-modeler)',
    b2_clauses: SHARED_B2_SELF_OWNED,
    delivery: Object.freeze({
      format: 'glb',
      high_path: 'assets/gear/fishing-net.high.glb',
      low_path: 'assets/gear/fishing-net.low.glb',
      manifest_path: 'assets/gear/manifest.json',
      materials: 3,
    }),
    fallback_asset_id: 'bank() / act1-fishing-net',
    historical_id: 'hist-act1-fishing_net-v1',
    rights_id: 'rights-act1-fishing_net-v1',
    historical: Object.freeze({
      card_short_note_zh:
        '推定：18 世紀初淡水河岸曬網架與麻繩漁網教學示意，網目尺寸與支架形制非出土實測。',
      depicted_era_range: Object.freeze([1700, 1735]),
      disclosed_before_interaction: true,
      evidence_level: '推定',
      scene_era: '18 世紀初（c. early 1700s）',
    }),
    license_checked_date: '2026-12-28',
    license_id: 'SELF-OWNED-PROJECT',
    license_url: 'docs/bangka-3d/02-spec.md#b-零素材費與商用資格',
    license_version: 'internal-v1',
    retained_notice:
      '專案自製參數化漁網模型（實體離散繩線與繩結、開放網孔），NT$0，可商用、改作與公開網頁再散布。',
    source_url: 'pipeline/gear/gear.py',
    vocab_en: 'fishing net',
    vocab_id: 'act1-fishing-net',
    vocab_ja: '漁網（ぎょもう）',
    vocab_zh: '漁網',
    work_title: '河岸曬網架與漁網（自製開放網孔模型）',
  }),
  BK03_CLAY_POT_ATTRIBUTION,
  Object.freeze({
    ticket: 'BK-12 (#13)',
    acquisition_cost_twd: 0,
    asset_id: 'act1-prop-carrying_pole-v1',
    author: 'Three-Hundred-Years-of-Bangka Project Contributors (agy / gear-modeler)',
    b2_clauses: SHARED_B2_SELF_OWNED,
    delivery: Object.freeze({
      format: 'glb',
      high_path: 'assets/gear/carrying-pole.high.glb',
      low_path: 'assets/gear/carrying-pole.low.glb',
      manifest_path: 'assets/gear/manifest.json',
      materials: 3,
    }),
    fallback_asset_id: 'bank() / act1-carrying-pole',
    historical_id: 'hist-act1-carrying_pole-v1',
    rights_id: 'rights-act1-carrying_pole-v1',
    historical: Object.freeze({
      card_short_note_zh:
        '推定：18 世紀初淡水河岸竹扁擔、麻繩吊索與雙木桶挑具教學示意，非特定單一館藏測繪復原。',
      depicted_era_range: Object.freeze([1700, 1735]),
      disclosed_before_interaction: true,
      evidence_level: '推定',
      scene_era: '18 世紀初（c. early 1700s）',
    }),
    license_checked_date: '2026-12-28',
    license_id: 'SELF-OWNED-PROJECT',
    license_url: 'docs/bangka-3d/02-spec.md#b-零素材費與商用資格',
    license_version: 'internal-v1',
    retained_notice:
      '專案自製參數化扁擔挑具模型（Blender 4.0–4.5，基準 4.0.2 + Sharp 程序貼圖 + glTF Transform），NT$0，可商用、改作與公開網頁再散布。',
    source_url: 'pipeline/gear/gear.py',
    vocab_en: 'carrying pole',
    vocab_id: 'act1-carrying-pole',
    vocab_ja: '天秤棒（てんびんぼう）',
    vocab_zh: '扁擔',
    work_title: '河岸竹扁擔與木桶（自製勞動器物模型）',
  }),
]);

/**
 * Return the published Bundle E attribution list (BK-11 + BK-12 + verbatim BK-03).
 * Never includes rejected external candidates.
 *
 * @param {{ ticket?: 'BK-11' | 'BK-12' }} [options] - Optional ticket filter.
 * @returns {object[]} Published attribution entries.
 */
export function getBundleEAttributions(options = {}) {
  if (options?.ticket === 'BK-11') {
    return BUNDLE_E_ATTRIBUTIONS.filter((a) => a.ticket.startsWith('BK-11'));
  }
  if (options?.ticket === 'BK-12') {
    return BUNDLE_E_ATTRIBUTIONS.filter(
      (a) => a.ticket.includes('BK-12'),
    );
  }
  return [...BUNDLE_E_ATTRIBUTIONS];
}

/**
 * Return a manifest-shaped attribution document matching BK-03 `attribution.json`
 * conventions (`rejected_candidates_included: false`, `total_acquisition_cost_twd: 0`).
 *
 * @returns {object} Attribution wrapper object.
 */
export function getBundleEAttributionManifest() {
  const assets = getBundleEAttributions();
  return {
    schema_version: 'bundle-e-attribution/1.0',
    policy_note:
      '公開署名僅由實際發布清單產生，所有退件與未核准候選素材已排除於本檔之外。',
    rejected_candidates_included: false,
    published_asset_count: assets.length,
    total_acquisition_cost_twd: 0,
    assets,
  };
}
