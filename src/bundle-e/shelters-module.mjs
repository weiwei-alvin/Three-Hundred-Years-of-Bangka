/**
 * @fileoverview Bundle E / BK-11 (#12) Act 1 Shelters ES Module (`thatched-hut` & `straw-shed`).
 *
 * Pure ES Module with zero external dependencies, designed for direct import by
 * both `preview/bundle-e/` and future GPT-6.3 Astra `index.html` integration.
 *
 * Covers:
 * - Canonical `index.html` `bank()` placements (`hut()` L780-799), scale, orientation, and `y = 0` ground origin
 * - 2 interactive scoring shelters (`act1-thatched-hut`, `act1-straw-shed`)
 * - 4 background non-scoring shelters (`interactive: false`, `cardId: null`)
 * - Segmented local collision boxes (replacing legacy solid `solid(g, 0, 0, 5.4, 4)`):
 *   - `act1-thatched-hut`: enclosed perimeter walls + >=1.20 m front doorway opening
 *   - `act1-straw-shed`: posts, back windbreak screen, and side workbench only — core open interior
 *     `x ∈ [-1.6, 1.6], z ∈ [-1.0, 1.8]` has ZERO invisible walls
 * - Runtime `assets/shelters/manifest.json` ingestion without brittle SHA/triangle hardcoding
 * - LOD selection (`160 / 48` CSS px with `10%` hysteresis), safe disposal, and automatic fallback to `bank()`
 *
 * @example
 * import {
 *   SHELTER_SPECS,
 *   BACKGROUND_SHELTERS,
 *   createBundleELoader,
 *   transformLocalCollisionBoxes,
 *   isPointBlockedByBoxes,
 *   selectBundleELod,
 *   disposeBundleEAsset,
 *   getBundleEAttributions,
 * } from './src/bundle-e/shelters-module.mjs';
 */

import {
  BUNDLE_E_LOD_THRESHOLDS,
  DEFAULT_PLAYER_RADIUS,
  selectBundleELod,
  lodForBundleE,
  localToWorldXZ,
  transformLocalCollisionBoxes,
  isPointBlockedByBoxes,
  disposeBundleEAsset,
  validateGlbBuffer,
  resolveAssetUrl,
  createAssetLoaderCore,
  getBundleEAttributions,
  getBundleEAttributionManifest,
} from './shared.mjs';

export {
  BUNDLE_E_LOD_THRESHOLDS,
  DEFAULT_PLAYER_RADIUS,
  selectBundleELod,
  lodForBundleE,
  localToWorldXZ,
  transformLocalCollisionBoxes,
  isPointBlockedByBoxes,
  disposeBundleEAsset,
  validateGlbBuffer,
  resolveAssetUrl,
  getBundleEAttributions,
  getBundleEAttributionManifest,
};

/** Default repository-relative manifest path emitted by `pipeline/shelters/build.mjs`. */
export const SHELTERS_MANIFEST_URL = 'assets/shelters/manifest.json';

/**
 * Default segmented local collision boxes for `act1-thatched-hut`, synced verbatim
 * with `assets/shelters/manifest.json`.
 * Front doorway spans `x ∈ [-0.66, +0.66]` (width `1.32 m >= 1.20 m`, height `2.08 m >= 1.95 m`),
 * matching the visual door frame at `z = 1.85`.
 */
export const THATCHED_HUT_LOCAL_COLLISION_BOXES = Object.freeze([
  Object.freeze({ id: 'back-wall', role: 'wall', min: Object.freeze([-2.58, 0, -1.98]), max: Object.freeze([2.58, 2.7, -1.72]) }),
  Object.freeze({ id: 'left-wall', role: 'wall', min: Object.freeze([-2.58, 0, -1.98]), max: Object.freeze([-2.32, 2.7, 1.98]) }),
  Object.freeze({ id: 'right-wall', role: 'wall', min: Object.freeze([2.32, 0, -1.98]), max: Object.freeze([2.58, 2.7, 1.98]) }),
  Object.freeze({ id: 'front-wall-left', role: 'wall', min: Object.freeze([-2.58, 0, 1.72]), max: Object.freeze([-0.66, 2.7, 1.98]) }),
  Object.freeze({ id: 'front-wall-right', role: 'wall', min: Object.freeze([0.66, 0, 1.72]), max: Object.freeze([2.58, 2.7, 1.98]) }),
]);

/**
 * Default segmented local collision boxes for `act1-straw-shed`, synced verbatim
 * with `assets/shelters/manifest.json`.
 * Blocks ONLY the rear bamboo screen, structural posts, side workbench, and
 * leaning poles on the left; core open interior `x ∈ [-1.6, 1.6], z ∈ [-1.0, 1.8]`
 * contains ZERO collision boxes (no invisible walls).
 */
export const STRAW_SHED_LOCAL_COLLISION_BOXES = Object.freeze([
  Object.freeze({ id: 'back-screen', role: 'screen', min: Object.freeze([-2.58, 0, -1.98]), max: Object.freeze([2.58, 2.6, -1.72]) }),
  Object.freeze({ id: 'post-front-left', role: 'post', min: Object.freeze([-2.60, 0, 1.70]), max: Object.freeze([-2.30, 2.7, 2.00]) }),
  Object.freeze({ id: 'post-mid-left', role: 'post', min: Object.freeze([-2.60, 0, -0.15]), max: Object.freeze([-2.30, 2.7, 0.15]) }),
  Object.freeze({ id: 'post-front-right', role: 'post', min: Object.freeze([2.30, 0, 1.70]), max: Object.freeze([2.60, 2.7, 2.00]) }),
  Object.freeze({ id: 'post-mid-right', role: 'post', min: Object.freeze([2.30, 0, -0.15]), max: Object.freeze([2.60, 2.7, 0.15]) }),
  Object.freeze({ id: 'side-workbench', role: 'prop', min: Object.freeze([1.74, 0, -1.28]), max: Object.freeze([2.40, 0.92, 0.98]) }),
  Object.freeze({ id: 'leaning-poles-left', role: 'prop', min: Object.freeze([-2.46, 0, -1.58]), max: Object.freeze([-1.88, 2.2, 0.68]) }),
]);

/**
 * Canonical specs for the 2 interactive scoring shelters in Act 1 (`bank()` L798).
 *
 * Coordinate convention:
 * - Units: `1 unit = 1 m`, right-handed `+Y` up, grounded pivot `minY = 0`
 * - Front facade faces local `+Z` (where local marker `[0, 0.08, 2.52]` sits)
 * - `badgeBump: null` delegates to `index.html` auto formula `0.44 + Math.min(0.53, dist * 0.027)`
 */
export const SHELTER_SPECS = Object.freeze({
  'act1-thatched-hut': {
    ticket: 'BK-11 (#12)',
    assetId: 'act1-structure-thatched-hut-v1',
    variant: 'thatched-hut',
    cardId: 'act1-thatched-hut',
    interactive: true,
    vocab: Object.freeze({
      en: 'thatched hut',
      ja: '茅葺き小屋（かやぶきごや）',
      zh: '茅草屋',
    }),
    origin: 'ground_y0_local',
    frontAxis: '+Z',
    projectedMetres: 4.84,
    placement: Object.freeze({
      position: Object.freeze([-12.4, 0, 0.1]),
      rotY: 0.57,
      scale: 1,
    }),
    marker: Object.freeze({
      attachTo: 'group',
      local: Object.freeze([0, 0.08, 2.52]),
      world: Object.freeze([
        -12.4 + 2.52 * Math.sin(0.57),
        0.08,
        0.1 + 2.52 * Math.cos(0.57),
      ]),
      ringRadius: 1.09,
      badgeBump: null,
    }),
    doorway: Object.freeze({
      localCenter: Object.freeze([0, 1.04, 1.85]),
      minX: -0.66,
      maxX: 0.66,
      width: 1.32,
      height: 2.08,
      z: 1.85,
    }),
    glb: {
      high: 'assets/shelters/thatched-hut.high.glb',
      low: 'assets/shelters/thatched-hut.low.glb',
    },
    fallback: 'bank() / act1-thatched-hut',
    collisionBoxes: THATCHED_HUT_LOCAL_COLLISION_BOXES,
    manifestMeta: null,
  },
  'act1-straw-shed': {
    ticket: 'BK-11 (#12)',
    assetId: 'act1-structure-straw-shed-v1',
    variant: 'straw-shed',
    cardId: 'act1-straw-shed',
    interactive: true,
    vocab: Object.freeze({
      en: 'straw shed',
      ja: '藁小屋（わらごや）',
      zh: '草寮',
    }),
    origin: 'ground_y0_local',
    frontAxis: '+Z',
    projectedMetres: 4.84,
    placement: Object.freeze({
      position: Object.freeze([11.7, 0, 2.6]),
      rotY: -0.87,
      scale: 1,
    }),
    marker: Object.freeze({
      attachTo: 'group',
      local: Object.freeze([0, 0.08, 2.52]),
      world: Object.freeze([
        11.7 + 2.52 * Math.sin(-0.87),
        0.08,
        2.6 + 2.52 * Math.cos(-0.87),
      ]),
      ringRadius: 1.09,
      badgeBump: null,
    }),
    openInterior: Object.freeze({
      localMin: Object.freeze([-1.6, 0, -1.0]),
      localMax: Object.freeze([1.6, 2.4, 1.8]),
    }),
    glb: {
      high: 'assets/shelters/straw-shed.high.glb',
      low: 'assets/shelters/straw-shed.low.glb',
    },
    fallback: 'bank() / act1-straw-shed',
    collisionBoxes: STRAW_SHED_LOCAL_COLLISION_BOXES,
    manifestMeta: null,
  },
});

/**
 * 4 non-scoring background shelters matching `index.html` line 799 verbatim:
 * `hut(-13,12,2.3); hut(5,20,PI,true); hut(12,16,-2.6); hut(-5,23,2.8);`
 *
 * All entries strictly enforce `interactive: false` and `cardId: null` so they
 * never create markers, never trigger cards, and never inflate Act 1 score (10/10).
 */
export const BACKGROUND_SHELTERS = Object.freeze([
  Object.freeze({
    id: 'act1-bg-shelter-1',
    variant: 'thatched-hut',
    variantCardId: 'act1-thatched-hut',
    interactive: false,
    cardId: null,
    placement: Object.freeze({ position: Object.freeze([-13, 0, 12]), rotY: 2.3, scale: 1 }),
    fallback: 'bank() / hut(-13,12,2.3)',
  }),
  Object.freeze({
    id: 'act1-bg-shelter-2',
    variant: 'straw-shed',
    variantCardId: 'act1-straw-shed',
    interactive: false,
    cardId: null,
    placement: Object.freeze({ position: Object.freeze([5, 0, 20]), rotY: Math.PI, scale: 1 }),
    fallback: 'bank() / hut(5,20,PI,true)',
  }),
  Object.freeze({
    id: 'act1-bg-shelter-3',
    variant: 'thatched-hut',
    variantCardId: 'act1-thatched-hut',
    interactive: false,
    cardId: null,
    placement: Object.freeze({ position: Object.freeze([12, 0, 16]), rotY: -2.6, scale: 1 }),
    fallback: 'bank() / hut(12,16,-2.6)',
  }),
  Object.freeze({
    id: 'act1-bg-shelter-4',
    variant: 'thatched-hut',
    variantCardId: 'act1-thatched-hut',
    interactive: false,
    cardId: null,
    placement: Object.freeze({ position: Object.freeze([-5, 0, 23]), rotY: 2.8, scale: 1 }),
    fallback: 'bank() / hut(-5,23,2.8)',
  }),
]);

/**
 * Normalize a manifest variant entry into our local collision box format if
 * `shelters-modeler` exports `collisionBoxes` or `collision` in `assets/shelters/manifest.json`.
 *
 * @param {any} rawBoxes
 * @returns {readonly any[] | null}
 */
function normalizeManifestCollisionBoxes(rawBoxes) {
  if (!Array.isArray(rawBoxes) || rawBoxes.length === 0) return null;
  const normalized = [];
  for (let i = 0; i < rawBoxes.length; i++) {
    const b = rawBoxes[i];
    if (b && Array.isArray(b.min) && Array.isArray(b.max) && b.min.length === 3 && b.max.length === 3) {
      normalized.push({
        id: b.id ?? b.name ?? `manifest-box-${i}`,
        role: b.role ?? 'solid',
        min: [...b.min],
        max: [...b.max],
      });
    } else if (
      b &&
      typeof b.minX === 'number' &&
      typeof b.maxX === 'number' &&
      typeof b.minZ === 'number' &&
      typeof b.maxZ === 'number'
    ) {
      normalized.push({
        id: b.id ?? b.name ?? `manifest-box-${i}`,
        role: b.role ?? 'solid',
        min: [b.minX, b.minY ?? 0, b.minZ],
        max: [b.maxX, b.maxY ?? 2.7, b.maxZ],
      });
    } else if (Array.isArray(b) && b.length === 4) {
      // [minX, maxX, minZ, maxZ]
      normalized.push({
        id: `manifest-box-${i}`,
        role: 'solid',
        min: [b[0], 0, b[2]],
        max: [b[1], 2.7, b[3]],
      });
    }
  }
  return normalized.length > 0 ? normalized : null;
}

/**
 * Merge runtime `assets/shelters/manifest.json` metadata (exact SHA-256, bounds,
 * triangle counts, GLB paths, and collision boxes) into a cloned specs map so
 * callers avoid brittle compile-time hardcoding.
 *
 * @param {any} manifest - Parsed `assets/shelters/manifest.json`.
 * @param {Record<string, any>} [targetSpecs] - Optional mutable spec map to update.
 * @returns {Record<string, any>} Updated specs map.
 */
export function applySheltersManifest(manifest, targetSpecs = null) {
  const specs = targetSpecs ?? {
    'act1-thatched-hut': { ...SHELTER_SPECS['act1-thatched-hut'], glb: { ...SHELTER_SPECS['act1-thatched-hut'].glb } },
    'act1-straw-shed': { ...SHELTER_SPECS['act1-straw-shed'], glb: { ...SHELTER_SPECS['act1-straw-shed'].glb } },
  };
  if (!manifest || typeof manifest !== 'object') return specs;

  const variants = manifest.variants ?? manifest.assets ?? manifest;
  const mapping = [
    ['act1-thatched-hut', 'thatched-hut'],
    ['act1-straw-shed', 'straw-shed'],
  ];

  for (const [cardId, variantKey] of mapping) {
    const entry =
      variants?.[variantKey] ??
      variants?.[cardId] ??
      (Array.isArray(variants)
        ? variants.find((v) => v.card === cardId || v.cardId === cardId || v.variant === variantKey)
        : null);
    if (!entry) continue;

    const spec = specs[cardId];
    if (entry.id) spec.assetId = entry.id;
    const highPath = entry.high?.path ?? (entry.high?.file ? `assets/shelters/${entry.high.file}` : null);
    const lowPath = entry.low?.path ?? (entry.low?.file ? `assets/shelters/${entry.low.file}` : null);
    if (highPath) spec.glb.high = highPath;
    if (lowPath) spec.glb.low = lowPath;
    const boxes = normalizeManifestCollisionBoxes(entry.collisionBoxes ?? entry.collision);
    if (boxes) spec.collisionBoxes = boxes;
    spec.manifestMeta = entry;
  }

  return specs;
}

/**
 * Create a Bundle E Shelters loader (`act1-thatched-hut`, `act1-straw-shed`,
 * and 4 non-scoring background shelters).
 *
 * @param {object} [options]
 * @param {any} [options.THREE] - Three.js namespace.
 * @param {any} [options.GLTFLoader] - Three.js `GLTFLoader` constructor or instance.
 * @param {'high'|'low'|'simple'|'canvas'} [options.quality='high'] - Initial visual tier.
 * @param {string} [options.baseUrl=''] - Base URL prefix (e.g. `''` or `'../../'`).
 * @param {any} [options.manifest] - Optional pre-loaded `assets/shelters/manifest.json`.
 * @param {typeof fetch} [options.fetchImpl] - Optional fetch override.
 * @param {number} [options.timeoutMs=12000] - Per-GLB timeout in ms.
 */
export function createBundleELoader({
  THREE = null,
  GLTFLoader = null,
  quality = 'high',
  baseUrl = '',
  manifest = null,
  fetchImpl = globalThis.fetch,
  timeoutMs = 12000,
} = {}) {
  const localSpecs = applySheltersManifest(manifest, null);
  return createAssetLoaderCore({
    THREE,
    GLTFLoader,
    quality,
    baseUrl,
    fetchImpl,
    timeoutMs,
    specs: localSpecs,
    backgroundSpecs: BACKGROUND_SHELTERS,
    manifestPath: SHELTERS_MANIFEST_URL,
    onManifest: applySheltersManifest,
  });
}
