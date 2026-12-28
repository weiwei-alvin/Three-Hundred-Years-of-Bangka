/* BK-02: External runtime proxy adapter for Act 1 ferry pier (act1-ferry).
 * Loaded alongside untouched index.html scene body.
 * - Preserves single canonical ID 'act1-ferry' (item, ring, badge, loc, world).
 * - Substitutes an independent invisible raycast proxy mesh during raycasting.
 * - Provides a toggleable built-in alternate pier appearance (legacy <-> proxy-alt).
 * - Supports test occluder injection into both scene rendering and real raycast candidate list.
 */
(function () {
  'use strict';

  var FERRY_ID = 'act1-ferry';
  var BUTTON_ID = 'bk02-toggle';
  var STYLE_ID = 'bk02-style';
  var MODE_LEGACY = 'legacy';
  var MODE_ALT = 'proxy-alt';

  var LABEL_LEGACY = '外觀：舊渡口';
  var LABEL_ALT = '外觀：替身渡口';

  var PROXY_SIZE = { x: 3.05, y: 1.1, z: 12.6 };
  var PROXY_CENTER = { x: 0, y: 0.5, z: -8.3 };
  var ALT_FOOTPRINT = { minX: -1.45, maxX: 1.45, minZ: -14.35, maxZ: -2.05, deckTopY: 0.145 };

  var DEFAULT_OCCLUDER = {
    x: 0,
    y: 2.0,
    z: 2.0,
    w: 6.8,
    h: 4.8,
    d: 0.45,
    color: 0x3b4a52
  };

  var patchedProtos = typeof WeakSet === 'function' ? new WeakSet() : null;
  var threeRef = null;
  var currentScene = null;
  var lastCamera = null;
  var active = false;
  var legacyFerryMesh = null;
  var ferryItem = null;
  var proxyHitMesh = null;
  var altFerryGroup = null;
  var occluderMesh = null;
  var occluderConfig = null;
  var ownedGeometries = [];
  var ownedMaterials = [];

  var state = {
    mode: MODE_LEGACY,
    hooksInstalled: false,
    lastRaycastSubstituted: false,
    lastRaycastHadOccluder: false,
    mountCount: 0,
    toggleCount: 0,
    rebuildCount: 0,
    raycastCount: 0
  };

  function trackGeo(geo) {
    ownedGeometries.push(geo);
    return geo;
  }

  function trackMat(mat) {
    ownedMaterials.push(mat);
    return mat;
  }

  function disposeMeshTree(obj) {
    if (!obj) return;
    if (obj.parent) obj.parent.remove(obj);
    if (typeof obj.traverse === 'function') {
      obj.traverse(function (node) {
        if (node.geometry && typeof node.geometry.dispose === 'function') {
          node.geometry.dispose();
        }
        if (node.material) {
          if (Array.isArray(node.material)) {
            node.material.forEach(function (m) {
              if (m && typeof m.dispose === 'function') m.dispose();
            });
          } else if (typeof node.material.dispose === 'function') {
            node.material.dispose();
          }
        }
      });
    }
  }

  function clearTestOccluder() {
    var had = Boolean(occluderMesh);
    if (occluderMesh) {
      disposeMeshTree(occluderMesh);
      occluderMesh = null;
    }
    occluderConfig = null;
    state.lastRaycastHadOccluder = false;
    return { cleared: true, hadOccluder: had };
  }

  function cleanupMountedScene() {
    clearTestOccluder();
    if (proxyHitMesh && proxyHitMesh.parent) {
      proxyHitMesh.parent.remove(proxyHitMesh);
    }
    if (altFerryGroup && altFerryGroup.parent) {
      altFerryGroup.parent.remove(altFerryGroup);
    }
    for (var i = 0; i < ownedGeometries.length; i++) {
      if (ownedGeometries[i] && typeof ownedGeometries[i].dispose === 'function') {
        ownedGeometries[i].dispose();
      }
    }
    for (var j = 0; j < ownedMaterials.length; j++) {
      if (ownedMaterials[j] && typeof ownedMaterials[j].dispose === 'function') {
        ownedMaterials[j].dispose();
      }
    }
    ownedGeometries = [];
    ownedMaterials = [];
    proxyHitMesh = null;
    altFerryGroup = null;
    legacyFerryMesh = null;
    ferryItem = null;
    active = false;
    state.lastRaycastSubstituted = false;
  }

  function ensureStyles() {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent =
      '#' + BUTTON_ID + '{' +
      'display:inline-flex;align-items:center;justify-content:center;' +
      'min-width:44px;min-height:44px;padding:0 14px;' +
      'font-size:13px;font-weight:600;line-height:1.1;white-space:nowrap;' +
      'color:var(--ivory,#fff8e5);letter-spacing:.3px;' +
      '}' +
      '#' + BUTTON_ID + '[data-mode="' + MODE_ALT + '"]{' +
      'color:#173632;background:var(--gold,#ffda91);' +
      'box-shadow:0 4px 18px rgba(16,36,28,.28),inset 0 0 0 1px rgba(255,248,229,.55);' +
      '}' +
      '@media(hover:hover){#' + BUTTON_ID + '[data-mode="' + MODE_ALT + '"]:hover{filter:brightness(1.06);background:var(--gold,#ffda91)}}' +
      '@media(pointer:coarse),(max-width:720px){#' + BUTTON_ID + '{padding:0 10px;font-size:12px}}';
    document.head.appendChild(style);
  }

  function updateButtonUI(btn) {
    if (!btn) return;
    var isAlt = state.mode === MODE_ALT;
    btn.textContent = isAlt ? LABEL_ALT : LABEL_LEGACY;
    btn.setAttribute('data-mode', state.mode);
    btn.setAttribute('aria-pressed', isAlt ? 'true' : 'false');
    btn.setAttribute('title', isAlt ? '切換回舊渡口外觀' : '切換為替身渡口外觀');
    btn.hidden = !active;
  }

  function ensureButton() {
    if (typeof document === 'undefined') return null;
    ensureStyles();
    var existing = document.getElementById(BUTTON_ID);
    if (existing) {
      updateButtonUI(existing);
      return existing;
    }
    var tools = document.querySelector('.tools');
    if (!tools) return null;

    var btn = document.createElement('button');
    btn.id = BUTTON_ID;
    btn.type = 'button';
    btn.className = 'glass';
    btn.setAttribute('aria-label', '切換渡口外觀 Toggle ferry pier appearance');
    btn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      state.toggleCount += 1;
      setMode(state.mode === MODE_LEGACY ? MODE_ALT : MODE_LEGACY);
    });
    tools.insertBefore(btn, tools.firstChild);
    updateButtonUI(btn);
    return btn;
  }

  function applyModeVisibility() {
    if (!active || !legacyFerryMesh || !altFerryGroup) return;
    var showAlt = state.mode === MODE_ALT;
    // Toggling changes ONLY legacyFerryMesh.visible and altFerryGroup.visible.
    legacyFerryMesh.visible = !showAlt;
    altFerryGroup.visible = showAlt;
  }

  function makeBox(T, mat, w, h, d, x, y, z, name) {
    var geo = trackGeo(new T.BoxGeometry(w, h, d));
    var mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (name) mesh.name = name;
    mesh.userData = { bk02Alt: true };
    return mesh;
  }

  function makeCyl(T, mat, rTop, rBot, h, seg, x, y, z, name) {
    var geo = trackGeo(new T.CylinderGeometry(rTop, rBot, h, seg));
    var mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (name) mesh.name = name;
    mesh.userData = { bk02Alt: true };
    return mesh;
  }

  function buildAltFerryGroup(T) {
    var group = new T.Group();
    group.name = 'bk02-alt-ferry-group';
    group.userData = { bk02Alt: true };

    // Visually distinct palette: pale hinoki/cypress planks, dressed grey-teal stone inlay,
    // dark slate-teal timber curbs, iron-slate mooring bollards with gleaming brass caps,
    // and an end lantern portal frame.
    var cypressA = trackMat(new T.MeshLambertMaterial({ color: 0xc9be9f }));
    var cypressB = trackMat(new T.MeshLambertMaterial({ color: 0xb9ae8f }));
    var cypressTrim = trackMat(new T.MeshLambertMaterial({ color: 0xd9cfa9 }));
    var stoneLight = trackMat(new T.MeshLambertMaterial({ color: 0x8e9998 }));
    var stoneDark = trackMat(new T.MeshLambertMaterial({ color: 0x6f7c7c }));
    var curbTeal = trackMat(new T.MeshLambertMaterial({ color: 0x2c4a49 }));
    var beamDark = trackMat(new T.MeshLambertMaterial({ color: 0x303c3e }));
    var bollardIron = trackMat(new T.MeshLambertMaterial({ color: 0x2b3639 }));
    var brassMat = trackMat(new T.MeshLambertMaterial({ color: 0xe3b14d }));
    var lanternCore = trackMat(new T.MeshBasicMaterial({ color: 0xffd27a }));
    var lanternCap = trackMat(new T.MeshLambertMaterial({ color: 0x273c3c }));

    var zStart = ALT_FOOTPRINT.maxZ; // -2.05
    var zEnd = ALT_FOOTPRINT.minZ;   // -14.35
    var length = zStart - zEnd;      // 12.30
    var zMid = (zStart + zEnd) * 0.5; // -8.20
    var width = ALT_FOOTPRINT.maxX - ALT_FOOTPRINT.minX; // 2.90

    // Under-deck longitudinal beams and cross-ties
    var beamPositionsX = [-1.18, -0.45, 0.45, 1.18];
    for (var bx = 0; bx < beamPositionsX.length; bx++) {
      group.add(makeBox(T, beamDark, 0.2, 0.22, length, beamPositionsX[bx], -0.05, zMid));
    }

    // Shore-end dressed stone threshold apron (exact footprint edge z = -2.05)
    group.add(makeBox(T, stoneDark, width, 0.17, 0.52, 0, 0.055, zStart - 0.26));

    // Transverse cypress & stone dock planks (from z = -2.57 to -14.35)
    var plankCount = 24;
    var plankSpan = length - 0.52;
    var step = plankSpan / plankCount;
    for (var i = 0; i < plankCount; i++) {
      var pz = (zStart - 0.52) - (i + 0.5) * step;
      var plankMat = i % 2 === 0 ? cypressA : cypressB;
      // Full-width cypress plank (slight recessed joint between planks)
      group.add(makeBox(T, plankMat, width, 0.12, step - 0.035, 0, 0.08, pz));
      // Central dressed-stone runner inlay every other plank
      var inlayMat = i % 2 === 0 ? stoneLight : stoneDark;
      group.add(makeBox(T, inlayMat, 0.96, 0.025, step - 0.06, 0, 0.145 - 0.0125, pz));
    }

    // Side timber curbs with brass stud plates (matching x = ±1.45 outer boundary)
    var sides = [-1, 1];
    for (var sIdx = 0; sIdx < sides.length; sIdx++) {
      var s = sides[sIdx];
      group.add(makeBox(T, curbTeal, 0.2, 0.17, length, s * 1.35, 0.22, zMid));
      group.add(makeBox(T, cypressTrim, 0.22, 0.04, length, s * 1.35, 0.32, zMid));

      // Mooring bollards with brass caps along both sides
      var bollardZs = [-2.55, -5.0, -7.45, -9.9, -12.35];
      for (var bi = 0; bi < bollardZs.length; bi++) {
        var bz = bollardZs[bi];
        // Submerged piling extending into water beneath curb
        group.add(makeCyl(T, stoneDark, 0.15, 0.17, 0.85, 10, s * 1.33, -0.35, bz));
        // Flared stone plinth
        group.add(makeCyl(T, stoneLight, 0.14, 0.17, 0.14, 10, s * 1.33, 0.26, bz));
        // Iron-slate mooring bollard shaft
        group.add(makeCyl(T, bollardIron, 0.1, 0.115, 0.38, 12, s * 1.33, 0.51, bz));
        // Flared bollard neck collar
        group.add(makeCyl(T, bollardIron, 0.135, 0.1, 0.06, 12, s * 1.33, 0.72, bz));
        // Gleaming brass cap
        group.add(makeCyl(T, brassMat, 0.12, 0.135, 0.065, 12, s * 1.33, 0.78, bz));
      }
    }

    // Pier-end lantern portal frame at z = -14.12 (exact footprint inside z = -14.35)
    var frameZ = -14.12;
    for (var fi = 0; fi < sides.length; fi++) {
      var fs = sides[fi];
      // Stone post base
      group.add(makeBox(T, stoneLight, 0.34, 0.36, 0.34, fs * 1.29, 0.32, frameZ));
      // Tall teal timber pillar
      group.add(makeBox(T, curbTeal, 0.19, 2.38, 0.19, fs * 1.29, 1.62, frameZ));
      // Brass decorative collar near top
      group.add(makeBox(T, brassMat, 0.23, 0.07, 0.23, fs * 1.29, 2.52, frameZ));
      // Side knee brace toward crossbeam
      var brace = makeBox(T, cypressTrim, 0.42, 0.08, 0.1, fs * 1.12, 2.54, frameZ);
      brace.rotation.z = fs * 0.68;
      group.add(brace);
    }

    // Top crossbeam and overhanging hipped cap
    group.add(makeBox(T, curbTeal, 3.04, 0.2, 0.24, 0, 2.74, frameZ));
    group.add(makeBox(T, cypressTrim, 3.22, 0.09, 0.42, 0, 2.88, frameZ));
    group.add(makeBox(T, stoneDark, 3.06, 0.07, 0.3, 0, 2.95, frameZ));
    // Center ridge brass finial
    group.add(makeCyl(T, brassMat, 0.04, 0.1, 0.22, 8, 0, 3.09, frameZ));

    // Three hanging river beacon lanterns across the portal
    var lanternXs = [-0.72, 0, 0.72];
    for (var li = 0; li < lanternXs.length; li++) {
      var lx = lanternXs[li];
      var drop = li === 1 ? 0.34 : 0.22;
      var ly = 2.64 - drop - 0.16;
      // Suspension rod
      group.add(makeCyl(T, brassMat, 0.018, 0.018, drop, 6, lx, 2.64 - drop * 0.5, frameZ));
      // Lantern cap
      group.add(makeCyl(T, lanternCap, 0.09, 0.16, 0.08, 8, lx, ly + 0.19, frameZ));
      // Glowing lantern body
      group.add(makeCyl(T, lanternCore, 0.13, 0.11, 0.28, 10, lx, ly, frameZ));
      // Brass base ring
      group.add(makeCyl(T, brassMat, 0.11, 0.08, 0.06, 8, lx, ly - 0.16, frameZ));
    }

    // End timber bumper cap along z = -14.35
    group.add(makeBox(T, stoneDark, width, 0.18, 0.18, 0, 0.1, zEnd + 0.09));
    group.add(makeBox(T, brassMat, 2.2, 0.035, 0.04, 0, 0.2, zEnd + 0.08));

    group.visible = false;
    return group;
  }

  function findLegacyFerryMesh(scene) {
    var found = null;
    if (!scene || typeof scene.traverse !== 'function') return null;
    scene.traverse(function (obj) {
      if (found) return;
      if (
        obj &&
        obj.isMesh &&
        obj.userData &&
        obj.userData.item &&
        obj.userData.item.id === FERRY_ID &&
        !obj.userData.bk02Proxy &&
        !obj.userData.bk02Alt &&
        !obj.userData.bk02TestOccluder
      ) {
        found = obj;
      }
    });
    return found;
  }

  function syncScene(T, scene) {
    if (!scene) return;
    if (scene === currentScene) {
      if (active && legacyFerryMesh && altFerryGroup) {
        applyModeVisibility();
      }
      var btnSame = typeof document !== 'undefined' ? document.getElementById(BUTTON_ID) : null;
      if (btnSame && btnSame.hidden === active) {
        updateButtonUI(btnSame);
      } else if (!btnSame) {
        ensureButton();
      }
      return;
    }

    var hadScene = currentScene !== null;
    cleanupMountedScene();
    currentScene = scene;
    if (hadScene) {
      state.rebuildCount += 1;
    }

    var candidate = findLegacyFerryMesh(scene);
    if (!candidate) {
      active = false;
      ensureButton();
      return;
    }

    legacyFerryMesh = candidate;
    ferryItem = candidate.userData.item;

    // Create independent invisible raycast proxy mesh sharing canonical ferryItem.
    // Verified in Three.js r160: Raycaster.intersectObjects([proxyHitMesh], false)
    // hits even when visible === false, while WebGLRenderer skips drawing it.
    var proxyGeo = trackGeo(new T.BoxGeometry(PROXY_SIZE.x, PROXY_SIZE.y, PROXY_SIZE.z));
    var proxyMat = trackMat(new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    proxyHitMesh = new T.Mesh(proxyGeo, proxyMat);
    proxyHitMesh.name = 'bk02-ferry-proxy-hit';
    proxyHitMesh.position.set(PROXY_CENTER.x, PROXY_CENTER.y, PROXY_CENTER.z);
    proxyHitMesh.visible = false;
    proxyHitMesh.userData = { item: ferryItem, bk02Proxy: true };
    scene.add(proxyHitMesh);
    proxyHitMesh.updateMatrixWorld(true);

    // Build visually distinct alternate ferry pier appearance (initially hidden).
    altFerryGroup = buildAltFerryGroup(T);
    scene.add(altFerryGroup);
    altFerryGroup.updateMatrixWorld(true);

    active = true;
    state.mountCount += 1;
    applyModeVisibility();
    ensureButton();
  }

  function wrapRenderFn(T, origRender) {
    return function bk02WrappedRender(scene, camera) {
      if (camera) lastCamera = camera;
      try {
        syncScene(T, scene);
      } catch (err) {
        if (typeof console !== 'undefined' && console.error) {
          console.error('[BK-02] syncScene failed:', err);
        }
      }
      return origRender.call(this, scene, camera);
    };
  }

  function installThreeHooks(T) {
    if (!T || !T.WebGLRenderer || !T.Raycaster) return false;
    threeRef = T;
    var OrigRenderer = T.WebGLRenderer;
    var rendererProto = OrigRenderer.prototype;
    var raycasterProto = T.Raycaster.prototype;

    if (patchedProtos && patchedProtos.has(raycasterProto)) {
      return true;
    }

    // Three.js r160 assigns this.render as an own instance method inside the
    // WebGLRenderer constructor (WebGLRenderer.prototype.render is undefined).
    // Wrap the constructor so every instance's render() is intercepted cleanly,
    // and also wrap prototype.render if present in another build.
    if (typeof rendererProto.render === 'function') {
      rendererProto.render = wrapRenderFn(T, rendererProto.render);
    }

    function WrappedWebGLRenderer() {
      var args = Array.prototype.slice.call(arguments);
      var instance = new (Function.prototype.bind.apply(OrigRenderer, [null].concat(args)))();
      if (instance && typeof instance.render === 'function' && !instance.render.__bk02Wrapped) {
        var wrapped = wrapRenderFn(T, instance.render);
        wrapped.__bk02Wrapped = true;
        instance.render = wrapped;
      }
      return instance;
    }
    WrappedWebGLRenderer.prototype = rendererProto;
    try {
      Object.setPrototypeOf(WrappedWebGLRenderer, OrigRenderer);
    } catch (_err) {
      // Fallback copy static keys if setPrototypeOf is disallowed
      Object.keys(OrigRenderer).forEach(function (k) {
        WrappedWebGLRenderer[k] = OrigRenderer[k];
      });
    }
    T.WebGLRenderer = WrappedWebGLRenderer;

    var origIntersectObjects = raycasterProto.intersectObjects;
    raycasterProto.intersectObjects = function bk02WrappedIntersectObjects(objects, recursive, optionalTarget) {
      if (
        active &&
        legacyFerryMesh &&
        proxyHitMesh &&
        Array.isArray(objects) &&
        objects.indexOf(legacyFerryMesh) !== -1
      ) {
        state.raycastCount += 1;
        var substituted = objects.map(function (obj) {
          return obj === legacyFerryMesh ? proxyHitMesh : obj;
        });
        state.lastRaycastSubstituted = true;
        proxyHitMesh.updateMatrixWorld(true);
        if (occluderMesh) {
          occluderMesh.updateMatrixWorld(true);
          substituted.push(occluderMesh);
          state.lastRaycastHadOccluder = true;
        } else {
          state.lastRaycastHadOccluder = false;
        }
        return origIntersectObjects.call(this, substituted, recursive, optionalTarget);
      }
      return origIntersectObjects.call(this, objects, recursive, optionalTarget);
    };

    if (patchedProtos) {
      patchedProtos.add(raycasterProto);
    }
    state.hooksInstalled = true;
    return true;
  }

  function vecToObj(v) {
    if (!v) return null;
    return { x: Number(v.x.toFixed(4)), y: Number(v.y.toFixed(4)), z: Number(v.z.toFixed(4)) };
  }

  function getState() {
    var btn = typeof document !== 'undefined' ? document.getElementById(BUTTON_ID) : null;
    var rect = null;
    var btnVisible = false;
    if (btn && !btn.hidden) {
      var r = btn.getBoundingClientRect();
      rect = {
        x: Math.round(r.x * 100) / 100,
        y: Math.round(r.y * 100) / 100,
        width: Math.round(r.width * 100) / 100,
        height: Math.round(r.height * 100) / 100
      };
      btnVisible = r.width > 0 && r.height > 0;
    }
    return {
      active: active,
      mode: state.mode,
      id: active && ferryItem ? ferryItem.id : null,
      hasLegacyMesh: Boolean(legacyFerryMesh),
      hasProxyHitMesh: Boolean(proxyHitMesh),
      hasAltFerryGroup: Boolean(altFerryGroup),
      legacyVisible: legacyFerryMesh ? Boolean(legacyFerryMesh.visible) : null,
      altVisible: altFerryGroup ? Boolean(altFerryGroup.visible) : null,
      proxyVisible: proxyHitMesh ? Boolean(proxyHitMesh.visible) : null,
      hasOccluder: Boolean(occluderMesh),
      occluderConfig: occluderConfig ? Object.assign({}, occluderConfig) : null,
      hooksInstalled: state.hooksInstalled,
      lastRaycastSubstituted: state.lastRaycastSubstituted,
      lastRaycastHadOccluder: state.lastRaycastHadOccluder,
      mountCount: state.mountCount,
      toggleCount: state.toggleCount,
      rebuildCount: state.rebuildCount,
      raycastCount: state.raycastCount,
      buttonExists: Boolean(btn),
      buttonVisible: btnVisible,
      buttonRect: rect
    };
  }

  function setMode(mode) {
    if (mode !== MODE_LEGACY && mode !== MODE_ALT) {
      throw new Error('[BK-02] Invalid mode: ' + String(mode));
    }
    state.mode = mode;
    applyModeVisibility();
    updateButtonUI(typeof document !== 'undefined' ? document.getElementById(BUTTON_ID) : null);
    return getState();
  }

  function getCanonicalBinding() {
    if (!active || !ferryItem || !legacyFerryMesh || !proxyHitMesh) return null;
    if (currentScene && typeof currentScene.updateMatrixWorld === 'function') {
      currentScene.updateMatrixWorld(true);
    }
    return {
      id: ferryItem.id,
      loc: vecToObj(ferryItem.loc),
      world: vecToObj(ferryItem.world),
      radius: ferryItem.r,
      ringPos: ferryItem.ring ? vecToObj(ferryItem.ring.position) : null,
      ringVisible: ferryItem.ring ? Boolean(ferryItem.ring.visible) : null,
      badgePos: ferryItem.badge ? vecToObj(ferryItem.badge.position) : null,
      badgeVisible: ferryItem.badge ? Boolean(ferryItem.badge.visible) : null,
      proxyCenter: vecToObj(proxyHitMesh.position),
      proxySize: Object.assign({}, PROXY_SIZE),
      proxyItemMatchesCanonical: proxyHitMesh.userData.item === ferryItem,
      legacyItemMatchesCanonical: legacyFerryMesh.userData.item === ferryItem,
      altFootprint: Object.assign({}, ALT_FOOTPRINT)
    };
  }

  function mountTestOccluder(boxConfig) {
    if (!active || !currentScene || !threeRef) {
      throw new Error('[BK-02] Cannot mount test occluder when Act 1 ferry scene is inactive');
    }
    clearTestOccluder();
    var cfg = Object.assign({}, DEFAULT_OCCLUDER, boxConfig || {});
    var geo = new threeRef.BoxGeometry(cfg.w, cfg.h, cfg.d);
    var mat = new threeRef.MeshLambertMaterial({ color: cfg.color });
    var mesh = new threeRef.Mesh(geo, mat);
    mesh.name = 'bk02-test-occluder';
    mesh.position.set(cfg.x, cfg.y, cfg.z);
    mesh.userData = { bk02TestOccluder: true, item: null };
    currentScene.add(mesh);
    mesh.updateMatrixWorld(true);
    occluderMesh = mesh;
    occluderConfig = cfg;
    return {
      mounted: true,
      config: Object.assign({}, cfg),
      position: vecToObj(mesh.position)
    };
  }

  function getCameraState() {
    if (!lastCamera) return null;
    lastCamera.updateMatrixWorld();
    return {
      position: vecToObj(lastCamera.position),
      rotation: {
        x: Number(lastCamera.rotation.x.toFixed(4)),
        y: Number(lastCamera.rotation.y.toFixed(4)),
        z: Number(lastCamera.rotation.z.toFixed(4))
      },
      fov: Number(lastCamera.fov.toFixed(2)),
      aspect: Number(lastCamera.aspect.toFixed(4))
    };
  }

  function projectToScreen(x, y, z) {
    if (!lastCamera || !threeRef || typeof document === 'undefined') return null;
    var viewEl = document.getElementById('view');
    if (!viewEl) return null;
    var rect = viewEl.getBoundingClientRect();
    lastCamera.updateMatrixWorld();
    if (typeof lastCamera.updateProjectionMatrix === 'function') {
      lastCamera.updateProjectionMatrix();
    }
    var v = new threeRef.Vector3(x, y, z);
    v.project(lastCamera);
    return {
      x: Number((rect.left + (v.x * 0.5 + 0.5) * rect.width).toFixed(2)),
      y: Number((rect.top + (-v.y * 0.5 + 0.5) * rect.height).toFixed(2)),
      ndcZ: Number(v.z.toFixed(4)),
      inView: v.z >= -1 && v.z <= 1 && v.x >= -1 && v.x <= 1 && v.y >= -1 && v.y <= 1
    };
  }

  // Expose public adapter API
  window.__bk02Proxy = {
    getState: getState,
    setMode: setMode,
    getCanonicalBinding: getCanonicalBinding,
    getCameraState: getCameraState,
    projectToScreen: projectToScreen,
    mountTestOccluder: mountTestOccluder,
    clearTestOccluder: clearTestOccluder
  };

  // Install hook before start(THREE) executes.
  if (typeof window.start === 'function') {
    var origStart = window.start;
    window.start = function bk02WrappedStart(T) {
      installThreeHooks(T);
      return origStart.apply(this, arguments);
    };
  }

  if (window.THREE) {
    installThreeHooks(window.THREE);
  } else {
    try {
      var desc = Object.getOwnPropertyDescriptor(window, 'THREE');
      if (!desc || desc.configurable) {
        var heldThree;
        Object.defineProperty(window, 'THREE', {
          configurable: true,
          enumerable: true,
          get: function () {
            return heldThree;
          },
          set: function (val) {
            heldThree = val;
            if (val) installThreeHooks(val);
          }
        });
      }
    } catch (_err) {
      // window.start wrapper above remains primary guarantee.
    }
  }
})();
