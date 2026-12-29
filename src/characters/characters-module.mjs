/**
 * @fileoverview Pure ES Module contract for 《艋舺三百年》 BK-38 Qing-era
 * Taiwanese character assets (`porter`, `fisherman`, `pilgrim`, `merchant`).
 *
 * Zero external dependencies; compatible with both Three.js r160 browsers and
 * Node.js v24 ESM unit tests.
 *
 * Hard invariants:
 * - Ambient background figures ONLY: `interactive: false`, `cardId: null`, `scoring: false`.
 * - Excluded from raycasting (`userData.ignorePick = true`, `userData.item = null`) so
 *   characters NEVER block or steal vocabulary card discovery.
 * - Grounded at `minY = 0` (`1 unit = 1 m`, `+Y` up, front facing `+Z`).
 * - Idle animation clips keep root node translation locked at `[0, 0, 0]`.
 */

export const CHARACTERS_MANIFEST_URL = 'assets/characters/manifest.json';

export const CHARACTER_LOD_THRESHOLDS = Object.freeze({
  highPx: 160,
  midPx: 48,
  hysteresis: 0.1,
  highPromotePx: 176,
  highDemotePx: 144,
  midPromotePx: 52.8,
  midDemotePx: 43.2,
});

const SHARED_B2_CLAUSES = Object.freeze({
  commercial_use: true,
  derivatives_allowed: true,
  public_web_redistribution: true,
  embedded_materials_and_fonts_cleared: true,
  ai_assisted_processing_allowed: true,
  platform_terms_compatible: true,
});

export const CHARACTER_SPECS = Object.freeze({
  porter: {
    ticket: 'BK-38',
    key: 'porter',
    assetId: 'shared-character-porter-v1',
    roleZh: '挑夫',
    roleEn: 'porter',
    act: 1,
    optionalReuseActs: Object.freeze([3]),
    interactive: false,
    cardId: null,
    scoring: false,
    ignorePick: true,
    origin: 'ground_y0_local',
    frontAxis: '+Z',
    targetHeightM: 1.72,
    projectedMetres: 1.72,
    collisionRadiusM: 0.34,
    placement: Object.freeze({
      position: Object.freeze([7.0, 0, 1.5]),
      rotY: -1.10,
      scale: 1.0,
    }),
    optionalPlacements: Object.freeze([
      Object.freeze({
        act: 3,
        position: Object.freeze([-4.4, 0, -9.2]),
        rotY: 1.15,
        scale: 1.0,
      }),
    ]),
    motion: Object.freeze({
      type: 'idle_loop',
      clip: 'idle',
      durationSec: 4.0,
      rootDisplacementM: 0,
    }),
    evidenceLevel: '推定',
    glb: {
      high: 'assets/characters/porter.high.glb',
      low: 'assets/characters/porter.low.glb',
    },
    fallback: 'none (ambient character omitted in simple/fallback mode)',
    manifestMeta: null,
  },
  fisherman: {
    ticket: 'BK-38',
    key: 'fisherman',
    assetId: 'act1-character-fisherman-v1',
    roleZh: '漁夫',
    roleEn: 'fisherman',
    act: 1,
    optionalReuseActs: Object.freeze([]),
    interactive: false,
    cardId: null,
    scoring: false,
    ignorePick: true,
    origin: 'ground_y0_local',
    frontAxis: '+Z',
    targetHeightM: 1.71,
    projectedMetres: 1.71,
    collisionRadiusM: 0.34,
    placement: Object.freeze({
      position: Object.freeze([-5.65, 0, -1.55]),
      rotY: 0.72,
      scale: 1.0,
    }),
    optionalPlacements: Object.freeze([]),
    motion: Object.freeze({
      type: 'idle_loop',
      clip: 'idle',
      durationSec: 4.4,
      rootDisplacementM: 0,
    }),
    evidenceLevel: '推定',
    glb: {
      high: 'assets/characters/fisherman.high.glb',
      low: 'assets/characters/fisherman.low.glb',
    },
    fallback: 'none (ambient character omitted in simple/fallback mode)',
    manifestMeta: null,
  },
  pilgrim: {
    ticket: 'BK-38',
    key: 'pilgrim',
    assetId: 'act2-character-pilgrim-v1',
    roleZh: '香客',
    roleEn: 'pilgrim',
    act: 2,
    optionalReuseActs: Object.freeze([]),
    interactive: false,
    cardId: null,
    scoring: false,
    ignorePick: true,
    origin: 'ground_y0_local',
    frontAxis: '+Z',
    targetHeightM: 1.69,
    projectedMetres: 1.69,
    collisionRadiusM: 0.32,
    placement: Object.freeze({
      position: Object.freeze([-4.85, 0, -0.25]),
      rotY: 2.55,
      scale: 1.0,
    }),
    optionalPlacements: Object.freeze([]),
    motion: Object.freeze({
      type: 'idle_loop',
      clip: 'idle',
      durationSec: 4.8,
      rootDisplacementM: 0,
    }),
    evidenceLevel: '推定',
    glb: {
      high: 'assets/characters/pilgrim.high.glb',
      low: 'assets/characters/pilgrim.low.glb',
    },
    fallback: 'none (ambient character omitted in simple/fallback mode)',
    manifestMeta: null,
  },
  merchant: {
    ticket: 'BK-38',
    key: 'merchant',
    assetId: 'act3-character-merchant-v1',
    roleZh: '商人',
    roleEn: 'merchant',
    act: 3,
    optionalReuseActs: Object.freeze([]),
    interactive: false,
    cardId: null,
    scoring: false,
    ignorePick: true,
    origin: 'ground_y0_local',
    frontAxis: '+Z',
    targetHeightM: 1.73,
    projectedMetres: 1.73,
    collisionRadiusM: 0.33,
    placement: Object.freeze({
      position: Object.freeze([-3.95, 0, -2.60]),
      rotY: 1.35,
      scale: 1.0,
    }),
    optionalPlacements: Object.freeze([]),
    motion: Object.freeze({
      type: 'idle_loop',
      clip: 'idle',
      durationSec: 5.0,
      rootDisplacementM: 0,
    }),
    evidenceLevel: '推定',
    glb: {
      high: 'assets/characters/merchant.high.glb',
      low: 'assets/characters/merchant.low.glb',
    },
    fallback: 'none (ambient character omitted in simple/fallback mode)',
    manifestMeta: null,
  },
});

export function selectCharacterLod(projectedHeightPx, prevLod) {
  if (!Number.isFinite(projectedHeightPx) || projectedHeightPx <= 0) return 0;
  if (prevLod === undefined || prevLod === null) {
    if (projectedHeightPx >= CHARACTER_LOD_THRESHOLDS.highPx) return 2;
    if (projectedHeightPx >= CHARACTER_LOD_THRESHOLDS.midPx) return 1;
    return 0;
  }
  const highCutoff =
    prevLod === 2
      ? CHARACTER_LOD_THRESHOLDS.highDemotePx
      : CHARACTER_LOD_THRESHOLDS.highPromotePx;
  if (projectedHeightPx >= highCutoff) return 2;
  const midCutoff =
    prevLod >= 1
      ? CHARACTER_LOD_THRESHOLDS.midDemotePx
      : CHARACTER_LOD_THRESHOLDS.midPromotePx;
  if (projectedHeightPx >= midCutoff) return 1;
  return 0;
}

export function resolveAssetUrl(baseUrl, assetPath) {
  if (!baseUrl) return assetPath;
  return `${String(baseUrl).replace(/\/+$/, '')}/${String(assetPath).replace(/^\/+/, '')}`;
}

export function validateGlbBuffer(bytes) {
  if (!(bytes instanceof ArrayBuffer) || bytes.byteLength < 20) {
    throw new Error('Invalid GLB: payload too short');
  }
  const view = new DataView(bytes);
  const magic = view.getUint32(0, true);
  const totalLen = view.getUint32(8, true);
  if (magic !== 0x46546c67 || totalLen !== bytes.byteLength) {
    throw new Error('Invalid GLB: magic or byteLength mismatch');
  }
  const jsonLen = view.getUint32(12, true);
  if (20 + jsonLen > bytes.byteLength) {
    throw new Error('Invalid GLB: truncated JSON chunk');
  }
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, jsonLen)));
  const refs = [...(json.buffers || []), ...(json.images || [])];
  if (refs.some((entry) => entry && typeof entry.uri === 'string' && entry.uri.length > 0)) {
    throw new Error('Invalid GLB: contains external URI');
  }
  return json;
}

function cloneSpecs() {
  return Object.fromEntries(
    Object.entries(CHARACTER_SPECS).map(([k, spec]) => [
      k,
      { ...spec, glb: { ...spec.glb } },
    ]),
  );
}

/**
 * Merge runtime `assets/characters/manifest.json` metadata.
 * Rejects any attempt to turn an ambient character into a scoring/interactive object!
 */
export function applyCharactersManifest(manifest, targetSpecs = null) {
  const specs = targetSpecs ?? cloneSpecs();
  if (!manifest || typeof manifest !== 'object') return specs;

  const map = manifest.characters ?? manifest;
  for (const key of Object.keys(CHARACTER_SPECS)) {
    const entry = map?.[key];
    if (!entry) continue;
    if (entry.interactive === true || entry.scoring === true || (entry.card !== undefined && entry.card !== null)) {
      throw new Error(
        `BK-38 character "${key}" must remain non-scoring (interactive=false, scoring=false, card=null)`,
      );
    }
    const spec = specs[key];
    if (entry.id) spec.assetId = entry.id;
    if (entry.high?.file) spec.glb.high = `assets/characters/${entry.high.file}`;
    if (entry.low?.file) spec.glb.low = `assets/characters/${entry.low.file}`;
    spec.manifestMeta = entry;
  }
  return specs;
}

export function disposeCharacterAsset(root) {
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

  if (typeof root.traverse === 'function') root.traverse(visit);
  else visit(root);

  for (const tex of textures) {
    tex.image?.close?.();
    tex.dispose();
  }
  for (const mat of materials) mat.dispose();
  for (const geo of geometries) geo.dispose();

  stats.geometries = geometries.size;
  stats.materials = materials.size;
  stats.textures = textures.size;
  stats.total = stats.geometries + stats.materials + stats.textures;
  return stats;
}

function tagAmbientCharacter(root, key, assetId, lod) {
  const apply = (node) => {
    if (!node) return;
    node.userData = node.userData || {};
    node.userData.item = null;
    node.userData.interactive = false;
    node.userData.cardId = null;
    node.userData.scoring = false;
    node.userData.ignorePick = true;
    node.userData.characterKey = key;
    node.userData.characterMeta = { assetId, lod, interactive: false, cardId: null };
  };
  if (typeof root.traverse === 'function') root.traverse(apply);
  else apply(root);
}

/**
 * Create a Three.js `AnimationMixer` wrapper for an ambient character's `idle` clip.
 * Gracefully degrades to static pose if `THREE.AnimationMixer` or clips are absent.
 */
export function createCharacterAnimator({ THREE, root, animations = [], clipName = 'idle', reducedMotion = false }) {
  if (!THREE?.AnimationMixer || !root || !Array.isArray(animations) || animations.length === 0 || reducedMotion) {
    return {
      active: false,
      clipName: null,
      update: () => false,
      stop: () => {},
      dispose: () => {},
    };
  }
  const clip = animations.find((a) => a?.name === clipName) || animations[0];
  const mixer = new THREE.AnimationMixer(root);
  const action = mixer.clipAction(clip);
  action.play();
  let stopped = false;

  return {
    active: true,
    clipName: clip.name || clipName,
    update(dtSec) {
      if (stopped || !Number.isFinite(dtSec) || dtSec <= 0) return false;
      mixer.update(dtSec);
      return true;
    },
    stop() {
      stopped = true;
      action.stop();
    },
    dispose() {
      stopped = true;
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
    },
  };
}

/**
 * Pure geometric non-occlusion & clearance check against camera-to-target sightlines
 * and walkway clearance in XZ plane.
 */
export function checkCharacterNonOcclusion({
  characterPos,
  characterRadiusM = 0.34,
  cameraPositions = [],
  targets = [],
  safetyMarginM = 0.25,
  walkwayBounds = null,
  minWalkwayClearanceM = 1.2,
}) {
  const [cx, , cz] = characterPos;
  const threshold = characterRadiusM + safetyMarginM;
  const blockedSightlines = [];

  for (const cam of cameraPositions) {
    const [ax, , az] = cam;
    for (const tgt of targets) {
      const [bx, , bz] = tgt.position;
      const abx = bx - ax;
      const abz = bz - az;
      const lenSq = abx * abx + abz * abz;
      let t = 0;
      if (lenSq > 1e-8) {
        t = ((cx - ax) * abx + (cz - az) * abz) / lenSq;
        t = Math.max(0, Math.min(1, t));
      }
      const px = ax + abx * t;
      const pz = az + abz * t;
      const dist = Math.hypot(cx - px, cz - pz);
      if (dist < threshold) {
        blockedSightlines.push({
          targetId: tgt.id,
          camera: cam,
          distanceM: Number(dist.toFixed(3)),
          thresholdM: Number(threshold.toFixed(3)),
        });
      }
    }
  }

  let walkwayBlocked = false;
  let walkwayClearanceM = null;
  if (walkwayBounds) {
    const [minX, maxX, minZ, maxZ] = walkwayBounds;
    if (cz >= minZ - characterRadiusM && cz <= maxZ + characterRadiusM) {
      const leftDist = Math.abs(cx - minX) - characterRadiusM;
      const rightDist = Math.abs(cx - maxX) - characterRadiusM;
      const inside = cx >= minX - characterRadiusM && cx <= maxX + characterRadiusM;
      walkwayClearanceM = inside ? 0 : Math.min(leftDist, rightDist);
      walkwayBlocked = inside || walkwayClearanceM < minWalkwayClearanceM;
    }
  }

  return {
    ok: blockedSightlines.length === 0 && !walkwayBlocked,
    blockedSightlines,
    walkwayBlocked,
    walkwayClearanceM: walkwayClearanceM === null ? null : Number(walkwayClearanceM.toFixed(3)),
  };
}

/**
 * Create an ambient character loader (`porter`, `fisherman`, `pilgrim`, `merchant`).
 * Never throws unhandled rejections; degrades cleanly to omitted ambient figure (`root: null`).
 */
export function createCharactersLoader({
  THREE = null,
  GLTFLoader = null,
  quality = 'high',
  baseUrl = '',
  manifest = null,
  fetchImpl = globalThis.fetch,
  timeoutMs = 12000,
} = {}) {
  const localSpecs = applyCharactersManifest(manifest, null);
  const activeControllers = new Set();
  const normalize = (q) => (q === 'simple' || q === 'canvas' ? 'simple' : q === 'low' ? 'low' : 'high');
  let currentQuality = normalize(quality);
  let gltfInstance = null;

  const getLoader = () => {
    if (gltfInstance) return gltfInstance;
    if (!GLTFLoader) return null;
    gltfInstance = typeof GLTFLoader === 'function' ? new GLTFLoader() : GLTFLoader;
    return gltfInstance;
  };

  function cancelAll() {
    for (const ctrl of activeControllers) ctrl.abort();
    activeControllers.clear();
  }

  async function loadManifest(overrideUrl) {
    const target = overrideUrl ?? resolveAssetUrl(baseUrl, CHARACTERS_MANIFEST_URL);
    if (!target || typeof fetchImpl !== 'function') return { status: 'skipped', manifest: null };
    try {
      const response = await fetchImpl(target, { mode: 'same-origin', redirect: 'error' });
      if (!response || !response.ok) {
        return { status: 'fallback', reason: `HTTP ${response?.status ?? 'error'}`, manifest: null };
      }
      const data = await response.json();
      applyCharactersManifest(data, localSpecs);
      return { status: 'ready', manifest: data };
    } catch (error) {
      return { status: 'fallback', reason: error?.message || 'Manifest fetch failed', error, manifest: null };
    }
  }

  async function load(key, options = {}) {
    const spec = localSpecs[key];
    if (!spec) {
      return {
        status: 'fallback',
        reason: `Unknown character key: ${key}`,
        key: String(key),
        assetId: String(key),
        interactive: false,
        cardId: null,
        scoring: false,
        root: null,
        animations: [],
      };
    }

    const tier = normalize(options.quality ?? currentQuality);
    if (tier === 'simple') {
      return {
        status: 'simple',
        key,
        assetId: spec.assetId,
        interactive: false,
        cardId: null,
        scoring: false,
        ignorePick: true,
        lod: 'simple',
        root: null,
        animations: [],
        dispose: () => ({ geometries: 0, materials: 0, textures: 0, total: 0 }),
      };
    }

    const loader = getLoader();
    if (!loader || typeof fetchImpl !== 'function') {
      return {
        status: 'fallback',
        reason: !loader ? 'GLTFLoader unavailable' : 'fetch unavailable',
        key,
        assetId: spec.assetId,
        interactive: false,
        cardId: null,
        scoring: false,
        root: null,
        animations: [],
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
      const relPath = tier === 'low' ? spec.glb.low : spec.glb.high;
      const url = resolveAssetUrl(baseUrl, relPath);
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
        throw new Error(timedOut ? 'Timeout loading character GLB' : 'Aborted');
      }
      validateGlbBuffer(bytes);
      const parsed = await loader.parseAsync(bytes, '');
      const sceneRoot = parsed?.scene;
      if (!sceneRoot) throw new Error('GLB parsed without scene');
      if (controller.signal.aborted) {
        disposeCharacterAsset(sceneRoot);
        throw new Error(timedOut ? 'Timeout decoding character GLB' : 'Aborted');
      }

      const placement = options.placement ?? spec.placement;
      const [px, py, pz] = placement.position;
      if (sceneRoot.position?.set) sceneRoot.position.set(px, py, pz);
      else if (sceneRoot.position) {
        sceneRoot.position.x = px;
        sceneRoot.position.y = py;
        sceneRoot.position.z = pz;
      }
      if (sceneRoot.rotation) sceneRoot.rotation.y = placement.rotY ?? 0;
      sceneRoot.name = `bk38-character-${key}`;

      tagAmbientCharacter(sceneRoot, key, spec.assetId, tier);

      return {
        status: 'ready',
        key,
        assetId: spec.assetId,
        interactive: false,
        cardId: null,
        scoring: false,
        ignorePick: true,
        lod: tier,
        url,
        root: sceneRoot,
        animations: parsed.animations || [],
        dispose: () => disposeCharacterAsset(sceneRoot),
      };
    } catch (error) {
      const aborted = controller.signal.aborted && !timedOut;
      return {
        status: aborted ? 'aborted' : 'fallback',
        reason: timedOut ? `Timeout (${options.timeoutMs ?? timeoutMs} ms)` : (error?.message || 'Character load failed'),
        error,
        key,
        assetId: spec.assetId,
        interactive: false,
        cardId: null,
        scoring: false,
        ignorePick: true,
        root: null,
        animations: [],
      };
    } finally {
      clearTimeout(timer);
      activeControllers.delete(controller);
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }

  return {
    get quality() {
      return currentQuality;
    },
    setQuality(next) {
      currentQuality = normalize(next);
    },
    specs: localSpecs,
    THREE,
    loadManifest,
    load,
    cancelAll,
    dispose: disposeCharacterAsset,
  };
}

export function getCharacterAttributions() {
  return [
    {
      ticket: 'BK-38',
      asset_id: 'shared-character-porter-v1',
      work_title: '清代台灣挑夫（肩挑竹扁擔與貨簍）',
      author: 'Three-Hundred-Years-of-Bangka Project Contributors (agy / BK-38)',
      license_id: 'SELF-OWNED-PROJECT',
      license_version: 'internal-v1',
      acquisition_cost_twd: 0,
      source_url: 'pipeline/characters/geometry.mjs',
      evidence_level: '推定',
      interactive: false,
      scoring: false,
      historical_note: '史實：人力肩挑運輸；推定：清代苦力短衫斗笠辮髮；示意：站位與 4.0s 微晃動作。',
      b2_clauses: SHARED_B2_CLAUSES,
    },
    {
      ticket: 'BK-38',
      asset_id: 'act1-character-fisherman-v1',
      work_title: '清代淡水河岸漁夫（斗笠持網與魚簍）',
      author: 'Three-Hundred-Years-of-Bangka Project Contributors (agy / BK-38)',
      license_id: 'SELF-OWNED-PROJECT',
      license_version: 'internal-v1',
      acquisition_cost_twd: 0,
      source_url: 'pipeline/characters/geometry.mjs',
      evidence_level: '推定',
      interactive: false,
      scoring: false,
      historical_note: '史實：河岸漁撈聚落（與原住民族並存）；推定：漢人漁夫短打寬簷斗笠；示意：站位與 4.4s 檢網動作。',
      b2_clauses: SHARED_B2_CLAUSES,
    },
    {
      ticket: 'BK-38',
      asset_id: 'act2-character-pilgrim-v1',
      work_title: '清代廟埕香客（長衫瓜皮帽持線香）',
      author: 'Three-Hundred-Years-of-Bangka Project Contributors (agy / BK-38)',
      license_id: 'SELF-OWNED-PROJECT',
      license_version: 'internal-v1',
      acquisition_cost_twd: 0,
      source_url: 'pipeline/characters/geometry.mjs',
      evidence_level: '推定',
      interactive: false,
      scoring: false,
      historical_note: '史實：1738 動工／1740 正殿落成信仰空間；推定：素色長衫瓜皮帽持香；示意：站位與 4.8s 欠身動作。',
      b2_clauses: SHARED_B2_CLAUSES,
    },
    {
      ticket: 'BK-38',
      asset_id: 'act3-character-merchant-v1',
      work_title: '清領剝皮寮商人（長衫馬褂持算盤帳冊）',
      author: 'Three-Hundred-Years-of-Bangka Project Contributors (agy / BK-38)',
      license_id: 'SELF-OWNED-PROJECT',
      license_version: 'internal-v1',
      acquisition_cost_twd: 0,
      source_url: 'pipeline/characters/geometry.mjs',
      evidence_level: '推定',
      interactive: false,
      scoring: false,
      historical_note: '史實：19 世紀剝皮寮茶米商街與算盤記帳；推定：長衫對襟馬褂瓜皮帽；示意：站位與 5.0s 張望動作。',
      b2_clauses: SHARED_B2_CLAUSES,
    },
  ];
}
