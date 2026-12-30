/**
 * @fileoverview Bundle E / BK-12 (#13) Act 1 Riverbank Gear ES Module
 * (`fishing-net`, reused BK-03 `clay-pot`, and `carrying-pole`).
 *
 * Pure ES Module with zero external dependencies, designed for direct import by
 * both `preview/bundle-e/` and future GPT-6.3 Astra `index.html` integration.
 *
 * Covers:
 * - Canonical `index.html` `bank()` placements (L809-847, L1145), anchors, ring radii, and badge bumps
 * - Verbatim BK-03 clay pot reuse (`pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb`,
 *   immutable SHA-256 lock, `1,344 tris`, `3 mats`, `76,240 bytes`, fallback `act1-prop-clay_pot-v0-procedural`)
 * - Strict open-net-hole & inter-object empty-gap non-misfire picking contract (`pickGearHit`)
 * - Runtime `assets/gear/manifest.json` ingestion without brittle hardcoding
 * - LOD selection (`160 / 48` CSS px with `10%` hysteresis), safe disposal, and fallback to `bank()`
 *
 * @example
 * import {
 *   GEAR_SPECS,
 *   BK03_CLAY_POT_LOCK,
 *   createBundleELoader,
 *   pickGearHit,
 *   selectBundleELod,
 *   disposeBundleEAsset,
 *   getBundleEAttributions,
 * } from './src/bundle-e/gear-module.mjs';
 */

import {
  BUNDLE_E_LOD_THRESHOLDS,
  DEFAULT_PLAYER_RADIUS,
  BK03_CLAY_POT_ATTRIBUTION,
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

/** Default repository-relative manifest path emitted by `pipeline/gear/build.mjs`. */
export const GEAR_MANIFEST_URL = 'assets/gear/manifest.json';

/**
 * Immutable verification lock for the BK-03 (#4) clay pot asset reused verbatim
 * in BK-12 (#13). Any modification or SHA drift must be rejected by build/QA gates.
 */
export const BK03_CLAY_POT_LOCK = Object.freeze({
  ticket: 'BK-03 (#4)',
  assetId: 'act1-prop-clay_pot-v1-lod0',
  vocabId: 'act1-clay-pot',
  path: 'pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb',
  sha256: 'a610a703caa26e6836ab99ca6c176a3f34679cd845e75133e89ac2abfced7f59',
  triangles: 1344,
  vertices: 1470,
  materials: 3,
  bytes: 76240,
  licenseId: 'SELF-OWNED-PROJECT',
  licenseVersion: 'internal-v1',
  evidenceLevel: '推定',
  rightsId: 'rights-act1-clay_pot-v1',
  historicalId: 'hist-act1-clay_pot-v1',
  fallback: 'act1-prop-clay_pot-v0-procedural',
  bbox: Object.freeze({
    min: Object.freeze([-1.24384, 0, -1.11384]),
    max: Object.freeze([0.56632, 1.1799, 0.55672]),
    size: Object.freeze([1.81016, 1.1799, 1.67056]),
  }),
});

/**
 * Canonical specs for the 3 interactive riverbank gear targets in Act 1 (`bank()` L809-847).
 *
 * Walkability note (`02-spec.md` A2 / BK-12 AC#1):
 * None of the three props block the main riverbank route or ferry pier axis
 * (`x ∈ [-1.13, 1.13]`). Consistent with `index.html` `bank()`, they have zero
 * blocking wall rectangles by default (`collisionBoxes: []`) so students can
 * approach closely from multiple angles for close-up inspection.
 */
export const GEAR_SPECS = Object.freeze({
  'act1-fishing-net': {
    ticket: 'BK-12 (#13)',
    assetId: 'act1-prop-fishing_net-v1',
    cardId: 'act1-fishing-net',
    interactive: true,
    openMeshHoles: true,
    vocab: Object.freeze({
      en: 'fishing net',
      ja: '漁網（ぎょもう）',
      zh: '漁網',
    }),
    origin: 'ground_y0_local',
    projectedMetres: 2.5,
    placement: Object.freeze({
      position: Object.freeze([-3.35, 0, -1.17]),
      rotY: -0.26,
      scale: 1,
    }),
    marker: Object.freeze({
      attachTo: 'group',
      local: Object.freeze([0, 0.08, 0.26]),
      world: Object.freeze([
        -3.35 + 0.26 * Math.sin(-0.26),
        0.08,
        -1.17 + 0.26 * Math.cos(-0.26),
      ]),
      ringRadius: 0.71,
      badgeBump: null,
    }),
    glb: {
      high: 'assets/gear/fishing-net.high.glb',
      low: 'assets/gear/fishing-net.low.glb',
    },
    fallback: 'bank() / act1-fishing-net',
    collisionBoxes: Object.freeze([]),
    manifestMeta: null,
  },
  'act1-clay-pot': {
    ticket: 'BK-12 (#13)',
    reusedFromTicket: 'BK-03 (#4)',
    assetId: 'act1-prop-clay_pot-v1-lod0',
    cardId: 'act1-clay-pot',
    interactive: true,
    vocab: Object.freeze({
      en: 'clay pot',
      ja: '土器（どき）',
      zh: '陶罐',
    }),
    origin: 'ground_y0_local',
    projectedMetres: 1.2,
    placement: Object.freeze({
      position: Object.freeze([-2.16, 0, 4.62]),
      rotY: 0,
      scale: 1,
    }),
    marker: Object.freeze({
      attachTo: 'world',
      local: Object.freeze([0, 0.06, 0]),
      world: Object.freeze([-2.16, 0.06, 4.62]),
      ringRadius: 0.66,
      badgeBump: 1.23,
    }),
    glb: {
      high: BK03_CLAY_POT_LOCK.path,
      low: BK03_CLAY_POT_LOCK.path,
    },
    immutableLock: BK03_CLAY_POT_LOCK,
    attribution: BK03_CLAY_POT_ATTRIBUTION,
    fallback: 'act1-prop-clay_pot-v0-procedural',
    collisionBoxes: Object.freeze([]),
    manifestMeta: null,
  },
  'act1-carrying-pole': {
    ticket: 'BK-12 (#13)',
    assetId: 'act1-prop-carrying_pole-v1',
    cardId: 'act1-carrying-pole',
    interactive: true,
    vocab: Object.freeze({
      en: 'carrying pole',
      ja: '天秤棒（てんびんぼう）',
      zh: '扁擔',
    }),
    origin: 'ground_y0_local',
    projectedMetres: 1.4,
    placement: Object.freeze({
      position: Object.freeze([3.06, 0, 5.0]),
      rotY: -0.32,
      scale: 1,
    }),
    marker: Object.freeze({
      attachTo: 'world',
      // World marker in index.html L843 is [3.06, 0.06, 5.36] (+[0, 0.06, 0.36] from group [3.06, 0, 5.0] rot -0.32).
      // Inverse-rotating [0, 0.06, 0.36] by +0.32 rad gives local exact [0.11324, 0.06, 0.34172].
      glbAnchorNodeOffset: Object.freeze([0, 0.06, 0.36]),
      local: Object.freeze([
        0.36 * Math.sin(0.32),
        0.06,
        0.36 * Math.cos(0.32),
      ]),
      world: Object.freeze([3.06, 0.06, 5.36]),
      ringRadius: 0.83,
      badgeBump: 1.41,
    }),
    glb: {
      high: 'assets/gear/carrying-pole.high.glb',
      low: 'assets/gear/carrying-pole.low.glb',
    },
    fallback: 'bank() / act1-carrying-pole',
    collisionBoxes: Object.freeze([]),
    manifestMeta: null,
  },
});

export {pickGearHit, GEAR_PICK_TOLERANCE} from './pick.mjs';

/**
 * Merge runtime `assets/gear/manifest.json` metadata into a cloned gear specs map.
 * Rejects any attempt to override the immutable BK-03 clay pot SHA-256!
 *
 * @param {any} manifest - Parsed `assets/gear/manifest.json`.
 * @param {Record<string, any>} [targetSpecs] - Optional mutable spec map to update.
 * @returns {Record<string, any>} Updated specs map.
 */
export function applyGearManifest(manifest, targetSpecs = null) {
  const specs = targetSpecs ?? {
    'act1-fishing-net': { ...GEAR_SPECS['act1-fishing-net'], glb: { ...GEAR_SPECS['act1-fishing-net'].glb } },
    'act1-clay-pot': { ...GEAR_SPECS['act1-clay-pot'], glb: { ...GEAR_SPECS['act1-clay-pot'].glb } },
    'act1-carrying-pole': { ...GEAR_SPECS['act1-carrying-pole'], glb: { ...GEAR_SPECS['act1-carrying-pole'].glb } },
  };
  if (!manifest || typeof manifest !== 'object') return specs;

  const entries = manifest.items ?? manifest.assets ?? manifest;
  const mapping = [
    ['act1-fishing-net', 'fishing-net'],
    ['act1-clay-pot', 'clay-pot'],
    ['act1-carrying-pole', 'carrying-pole'],
  ];

  for (const [cardId, key] of mapping) {
    const entry =
      entries?.[key] ??
      entries?.[cardId] ??
      (Array.isArray(entries)
        ? entries.find((v) => v.card === cardId || v.cardId === cardId || v.vocab_id === cardId || v.key === key)
        : null);
    if (!entry) continue;

    if (cardId === 'act1-clay-pot') {
      const sha = entry.sha256 ?? entry.delivery?.sha256 ?? entry.high?.sha256;
      if (sha && sha !== BK03_CLAY_POT_LOCK.sha256) {
        throw new Error(
          `BK-03 clay pot SHA-256 mismatch: expected ${BK03_CLAY_POT_LOCK.sha256}, got ${sha}`,
        );
      }
      specs[cardId].manifestMeta = entry;
      continue;
    }

    const highPath = entry.high?.path ?? (entry.high?.file ? `assets/gear/${entry.high.file}` : null);
    const lowPath = entry.low?.path ?? (entry.low?.file ? `assets/gear/${entry.low.file}` : null);
    if (highPath) specs[cardId].glb.high = highPath;
    if (lowPath) specs[cardId].glb.low = lowPath;
    specs[cardId].manifestMeta = entry;
  }

  return specs;
}

/**
 * Create a Bundle E Riverbank Gear loader (`act1-fishing-net`, verbatim BK-03
 * `act1-clay-pot`, and `act1-carrying-pole`).
 *
 * @param {object} [options]
 * @param {any} [options.THREE] - Three.js namespace.
 * @param {any} [options.GLTFLoader] - Three.js `GLTFLoader` constructor or instance.
 * @param {'high'|'low'|'simple'|'canvas'} [options.quality='high'] - Initial visual tier.
 * @param {string} [options.baseUrl=''] - Base URL prefix.
 * @param {any} [options.manifest] - Optional pre-loaded `assets/gear/manifest.json`.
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
  const localSpecs = applyGearManifest(manifest, null);
  return createAssetLoaderCore({
    THREE,
    GLTFLoader,
    quality,
    baseUrl,
    fetchImpl,
    timeoutMs,
    specs: localSpecs,
    backgroundSpecs: [],
    manifestPath: GEAR_MANIFEST_URL,
    onManifest: applyGearManifest,
  });
}
