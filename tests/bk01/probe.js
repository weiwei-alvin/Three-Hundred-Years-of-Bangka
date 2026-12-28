/* Read-only diagnostic hook for BK-01 baseline verification.
 * Injected via page.addInitScript BEFORE index.html executes.
 * Never mutates gameplay state, scoring, or found sets.
 */
(function () {
  'use strict';

  const state = {
    THREE: null,
    renderer: null,
    scene: null,
    camera: null,
    lastInfo: { calls: 0, triangles: 0, geometries: 0, textures: 0 },
    renderCount: 0,
    frameTimes: [],
    lastRenderTs: 0,
    recordingFrames: false,
    savedTreePos: new Map(), // mesh -> Vector3 clone
    nearApplied: false,
    act2StartTs: null,
    wrapped: false,
    lastAct: null,
  };

  function wrapRendererInstance(instance) {
    if (!instance || instance.__bk01Wrapped || typeof instance.render !== 'function') return instance;
    instance.__bk01Wrapped = true;
    const origRender = instance.render.bind(instance);

    instance.render = function bk01ObservedRender(scene, camera) {
      const now = performance.now();
      const result = origRender(scene, camera);

      // Ignore our own offscreen mask passes (which temporarily set a renderTarget).
      if (this.getRenderTarget && this.getRenderTarget() !== null) {
        return result;
      }

      state.renderer = this;
      state.scene = scene;
      state.camera = camera;
      state.renderCount += 1;

      if (this.info) {
        state.lastInfo = {
          calls: this.info.render?.calls ?? 0,
          triangles: this.info.render?.triangles ?? 0,
          geometries: this.info.memory?.geometries ?? 0,
          textures: this.info.memory?.textures ?? 0,
        };
      }

      if (state.recordingFrames && state.lastRenderTs > 0) {
        const dt = now - state.lastRenderTs;
        if (dt > 0 && dt < 5000) {
          state.frameTimes.push(dt);
        }
      }
      state.lastRenderTs = now;

      const curAct = detectAct(scene);
      if (curAct !== state.lastAct) {
        state.lastAct = curAct;
        if (curAct === 2) {
          state.act2StartTs = now;
        }
      }

      return result;
    };
    return instance;
  }

  function wrapRendererCtor(WebGLRenderer) {
    if (!WebGLRenderer || state.wrapped) return WebGLRenderer;
    state.wrapped = true;
    // Three.js r160 defines `this.render` as an instance method inside WebGLRenderer ctor,
    // not on WebGLRenderer.prototype. Wrap via Proxy so every constructed renderer is observed.
    return new Proxy(WebGLRenderer, {
      construct(target, args, newTarget) {
        const inst = Reflect.construct(target, args, newTarget);
        return wrapRendererInstance(inst);
      },
      apply(target, thisArg, args) {
        const inst = Reflect.apply(target, thisArg, args);
        return wrapRendererInstance(inst);
      },
    });
  }

  function wrapThree(T) {
    if (!T || typeof T !== 'object') return;
    state.THREE = T;
    if (T.WebGLRenderer) {
      T.WebGLRenderer = wrapRendererCtor(T.WebGLRenderer);
      return;
    }
    // UMD three.min.js assigns window.THREE = {} first, then populates exports.WebGLRenderer.
    let _rendererClass;
    try {
      Object.defineProperty(T, 'WebGLRenderer', {
        configurable: true,
        enumerable: true,
        get() {
          return _rendererClass;
        },
        set(cls) {
          _rendererClass = wrapRendererCtor(cls);
        },
      });
    } catch {
      // Ignore if non-configurable.
    }
  }

  let _threeVal;
  try {
    Object.defineProperty(window, 'THREE', {
      configurable: true,
      enumerable: true,
      get() {
        return _threeVal;
      },
      set(val) {
        _threeVal = val;
        wrapThree(val);
      },
    });
  } catch (err) {
    // Fallback if THREE was somehow already defined non-configurably
    if (window.THREE) wrapThree(window.THREE);
  }

  function collectItems(scene) {
    if (!scene) return [];
    const seen = new Map();
    scene.traverse((o) => {
      const it = o.userData && o.userData.item;
      if (it && typeof it.id === 'string' && !seen.has(it.id)) {
        seen.set(it.id, it);
      }
    });
    return Array.from(seen.values());
  }

  function detectAct(scene) {
    const items = collectItems(scene);
    for (const it of items) {
      const m = /^act(\d+)-/.exec(it.id);
      if (m) return Number(m[1]);
    }
    const epochEl = document.querySelector('#epoch');
    const txt = epochEl ? epochEl.textContent || '' : '';
    const m = /Act\s+(\d+)/i.exec(txt);
    return m ? Number(m[1]) : null;
  }

  function getViewRect() {
    const view = document.querySelector('#view');
    const rect = view ? view.getBoundingClientRect() : null;
    if (rect && rect.width > 0 && rect.height > 0) return rect;
    return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  }

  function projectToScreen(vec3, camera, rect) {
    const T = state.THREE;
    if (!T || !camera || !vec3) return null;
    const p = vec3.clone().project(camera);
    const inFront = p.z >= -1 && p.z <= 1;
    const x = rect.left + ((p.x + 1) * 0.5) * rect.width;
    const y = rect.top + ((1 - p.y) * 0.5) * rect.height;
    const inViewport =
      inFront &&
      x >= rect.left &&
      x <= rect.left + rect.width &&
      y >= rect.top &&
      y <= rect.top + rect.height;
    return {
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      ndcX: Number(p.x.toFixed(4)),
      ndcY: Number(p.y.toFixed(4)),
      ndcZ: Number(p.z.toFixed(4)),
      inFront,
      inViewport,
    };
  }

  function getTelemetry() {
    const scene = state.scene;
    const camera = state.camera;
    const rect = getViewRect();
    const isSoftware = !state.renderer;
    const itemsRaw = collectItems(scene);
    const act = detectAct(scene);

    const items = itemsRaw.map((it) => {
      const worldVec =
        it.world && typeof it.world.toArray === 'function'
          ? it.world
          : it.loc && it.g && state.THREE
            ? it.loc.clone().applyMatrix4(it.g.matrixWorld)
            : null;
      const badgePos =
        it.badge && it.badge.position
          ? it.badge.position
          : worldVec;
      const badgeScreen = badgePos ? projectToScreen(badgePos, camera, rect) : null;
      const visible = Boolean(it.badge ? it.badge.visible : it.ring ? it.ring.visible : true);
      const found = !visible;
      return {
        id: it.id,
        world: worldVec
          ? [Number(worldVec.x.toFixed(3)), Number(worldVec.y.toFixed(3)), Number(worldVec.z.toFixed(3))]
          : null,
        badgeWorld: badgePos
          ? [Number(badgePos.x.toFixed(3)), Number(badgePos.y.toFixed(3)), Number(badgePos.z.toFixed(3))]
          : null,
        badgeScreen,
        distance:
          camera && badgePos ? Number(camera.position.distanceTo(badgePos).toFixed(3)) : null,
        found,
        visible,
      };
    });

    items.sort((a, b) => a.id.localeCompare(b.id));

    return {
      calls: state.lastInfo.calls,
      triangles: state.lastInfo.triangles,
      geometries: state.lastInfo.geometries,
      textures: state.lastInfo.textures,
      act,
      cameraPos: camera
        ? [
            Number(camera.position.x.toFixed(4)),
            Number(camera.position.y.toFixed(4)),
            Number(camera.position.z.toFixed(4)),
          ]
        : null,
      cameraRot: camera
        ? [
            Number(camera.rotation.x.toFixed(4)),
            Number(camera.rotation.y.toFixed(4)),
            Number(camera.rotation.z.toFixed(4)),
          ]
        : null,
      cameraFov: camera ? Number(camera.fov.toFixed(3)) : null,
      cameraAspect: camera ? Number(camera.aspect.toFixed(4)) : null,
      viewport: { width: Math.round(rect.width), height: Math.round(rect.height) },
      software: isSoftware,
      renderCount: state.renderCount,
      items,
    };
  }

  function findBanyanMeshes(scene) {
    const meshes = [];
    if (!scene) return meshes;
    scene.traverse((o) => {
      if (o.isMesh && o.userData && o.userData.item && o.userData.item.id === 'act1-banyan') {
        meshes.push(o);
      }
    });
    return meshes;
  }

  function applyNearCanopy(enable) {
    const T = state.THREE;
    const scene = state.scene;
    const camera = state.camera;
    if (!T || !scene || !camera) return false;
    const meshes = findBanyanMeshes(scene);
    if (!meshes.length) return false;

    if (enable) {
      if (state.nearApplied) return true;
      state.savedTreePos.clear();
      const bbox = new T.Box3();
      for (const m of meshes) {
        state.savedTreePos.set(m, m.position.clone());
        m.updateWorldMatrix(true, false);
        bbox.expandByObject(m);
      }
      const center = bbox.getCenter(new T.Vector3());
      const forward = new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      // Place canopy center directly in front of camera (~6.5m) so the foliage clearly looms
      // across the frame and decisively exceeds A4 thresholds without clipping inside a single face.
      const target = camera.position.clone().addScaledVector(forward, 6.5);
      const deltaWorld = target.sub(center);
      for (const m of meshes) {
        m.position.add(deltaWorld);
        m.updateMatrixWorld(true);
      }
      state.nearApplied = true;
      return true;
    }

    if (!state.nearApplied) return true;
    for (const [m, pos] of state.savedTreePos.entries()) {
      m.position.copy(pos);
      m.updateMatrixWorld(true);
    }
    state.savedTreePos.clear();
    state.nearApplied = false;
    return true;
  }

  function renderSilhouetteMask(meshes) {
    const T = state.THREE;
    const renderer = state.renderer;
    const scene = state.scene;
    const camera = state.camera;
    if (!T || !renderer || !scene || !camera) {
      throw new Error('WebGL renderer/scene/camera not initialized for mask measurement');
    }

    const rect = getViewRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));

    const rt = new T.WebGLRenderTarget(w, h, {
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
      format: T.RGBAFormat,
      type: T.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });

    const whiteMat = new T.MeshBasicMaterial({
      color: 0xffffff,
      side: T.DoubleSide,
      fog: false,
      depthWrite: true,
      depthTest: true,
    });
    const blackMat = new T.MeshBasicMaterial({
      color: 0x000000,
      side: T.DoubleSide,
      fog: false,
      depthWrite: true,
      depthTest: true,
    });

    const treeSet = new Set(meshes);
    const savedMats = [];
    const savedVis = [];
    const savedFog = scene.fog;
    const savedBg = scene.background;
    const savedClearColor = new T.Color();
    renderer.getClearColor(savedClearColor);
    const savedClearAlpha = renderer.getClearAlpha();
    const savedRT = renderer.getRenderTarget();
    const savedToneMapping = renderer.toneMapping;
    const savedAutoClear = renderer.autoClear;

    try {
      scene.traverse((o) => {
        if (o.isMesh) {
          // Hide sky sphere and non-occluding ground shadows/water overlays as needed,
          // keep opaque occluders black so occluded tree parts don't count as visible.
          const isSky = o.geometry && o.material && o.material.side === T.BackSide;
          const isOverlay =
            o.material && o.material.transparent && o.material.depthWrite === false;
          if (isSky || isOverlay) {
            savedVis.push([o, o.visible]);
            o.visible = false;
            return;
          }
          savedMats.push([o, o.material]);
          o.material = treeSet.has(o) ? whiteMat : blackMat;
        } else if (o.isSprite || o.isPoints || o.isLine) {
          savedVis.push([o, o.visible]);
          o.visible = false;
        }
      });

      scene.fog = null;
      scene.background = new T.Color(0x000000);
      renderer.toneMapping = T.NoToneMapping;
      renderer.autoClear = true;
      renderer.setClearColor(0x000000, 1);
      renderer.setRenderTarget(rt);
      renderer.clear(true, true, false);
      renderer.render(scene, camera);

      const pixels = new Uint8Array(w * h * 4);
      renderer.readRenderTargetPixels(rt, 0, 0, w, h, pixels);

      const x0 = Math.floor(w * 0.3);
      const x1 = Math.ceil(w * 0.7);
      const y0 = Math.floor(h * 0.3);
      const y1 = Math.ceil(h * 0.7);

      let totalWhite = 0;
      let centerWhite = 0;
      let centerTotal = 0;

      // Flip Y into an upright RGBA buffer for PNG export
      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = w;
      maskCanvas.height = h;
      const ctx = maskCanvas.getContext('2d');
      const imgData = ctx.createImageData(w, h);
      const out = imgData.data;

      for (let y = 0; y < h; y++) {
        // y is top-down in upright coordinates; gl row is bottom-up
        const glRow = h - 1 - y;
        const inCenterY = y >= y0 && y < y1;
        for (let x = 0; x < w; x++) {
          const srcIdx = (glRow * w + x) * 4;
          const dstIdx = (y * w + x) * 4;
          const isTree = pixels[srcIdx] > 127;
          const v = isTree ? 255 : 0;
          out[dstIdx] = v;
          out[dstIdx + 1] = v;
          out[dstIdx + 2] = v;
          out[dstIdx + 3] = 255;

          if (isTree) totalWhite += 1;
          if (inCenterY && x >= x0 && x < x1) {
            centerTotal += 1;
            if (isTree) centerWhite += 1;
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);

      // Draw subtle center 40% reference box on a separate overlay? No, keep mask pure for reproducibility.
      const totalPixels = w * h;
      const fullFrameRatio = totalWhite / totalPixels;
      const center40Ratio = centerTotal > 0 ? centerWhite / centerTotal : 0;
      const passA4 = fullFrameRatio <= 0.3 && center40Ratio <= 0.1;

      return {
        width: w,
        height: h,
        totalWhite,
        totalPixels,
        centerWhite,
        centerTotal,
        fullFrameRatio: Number(fullFrameRatio.toFixed(6)),
        center40Ratio: Number(center40Ratio.toFixed(6)),
        thresholdFullFrame: 0.3,
        thresholdCenter40: 0.1,
        passA4,
        maskPngDataUrl: maskCanvas.toDataURL('image/png'),
      };
    } finally {
      for (const [o, m] of savedMats) o.material = m;
      for (const [o, v] of savedVis) o.visible = v;
      scene.fog = savedFog;
      scene.background = savedBg;
      renderer.toneMapping = savedToneMapping;
      renderer.autoClear = savedAutoClear;
      renderer.setClearColor(savedClearColor, savedClearAlpha);
      renderer.setRenderTarget(savedRT);
      rt.dispose();
      whiteMat.dispose();
      blackMat.dispose();
    }
  }

  function measureTreeMask(nearCounterexample = false) {
    const scene = state.scene;
    const meshes = findBanyanMeshes(scene);
    if (!meshes.length) {
      throw new Error('Could not find act1-banyan mesh(es) in active scene');
    }
    const wasApplied = state.nearApplied;
    if (nearCounterexample && !wasApplied) {
      applyNearCanopy(true);
    }
    try {
      const res = renderSilhouetteMask(meshes);
      return {
        ...res,
        nearCounterexample: Boolean(nearCounterexample || wasApplied),
        banyanMeshCount: meshes.length,
      };
    } finally {
      if (nearCounterexample && !wasApplied) {
        applyNearCanopy(false);
      }
    }
  }

  function readCanvasSamples(extraPoints = []) {
    const renderer = state.renderer;
    if (!renderer || !renderer.getContext) return null;
    const gl = renderer.getContext();
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    if (!w || !h) return null;

    const pixel = new Uint8Array(4);
    const defaultPts = [
      [0.5, 0.5],
      [0.4, 0.54],
      [0.6, 0.46],
      [0.5, 0.65],
      [0.5, 0.35],
    ];
    const sampleUv = (u, v) => {
      const px = Math.max(0, Math.min(w - 1, Math.floor(w * u)));
      const py = Math.max(0, Math.min(h - 1, Math.floor(h * v)));
      gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return { u: Number(u.toFixed(4)), v: Number(v.toFixed(4)), rgb: [pixel[0], pixel[1], pixel[2]], max: Math.max(pixel[0], pixel[1], pixel[2]) };
    };

    const centerSamples = defaultPts.map(([u, v]) => sampleUv(u, v));
    const extraSamples = extraPoints.map((pt) => sampleUv(pt.u, pt.v));
    const nonBlank = centerSamples.some((s) => s.max > 10);

    // Compute luminance stats across a 16x16 grid
    let brightCount = 0;
    let maxChan = 0;
    let sumLum = 0;
    const gridN = 16;
    for (let gy = 0; gy < gridN; gy++) {
      for (let gx = 0; gx < gridN; gx++) {
        const s = sampleUv((gx + 0.5) / gridN, (gy + 0.5) / gridN);
        const lum = 0.2126 * s.rgb[0] + 0.7152 * s.rgb[1] + 0.0722 * s.rgb[2];
        sumLum += lum;
        if (s.max > maxChan) maxChan = s.max;
        if (s.max > 10) brightCount += 1;
      }
    }

    return {
      drawingBuffer: { width: w, height: h },
      contextLost: gl.isContextLost(),
      indexHtmlDarkFrameCheckPassed: nonBlank,
      centerSamples,
      extraSamples,
      gridStats: {
        samples: gridN * gridN,
        pixelsAbove10: brightCount,
        meanLuminance: Number((sumLum / (gridN * gridN)).toFixed(2)),
        maxChannel: maxChan,
      },
    };
  }

  function measureNightPouchVisibility() {
    const tel = getTelemetry();
    const pouch = tel.items.find((i) => i.id === 'act2-incense-pouch') || null;
    const rect = getViewRect();
    const pouchInViewport = Boolean(pouch && pouch.badgeScreen && pouch.badgeScreen.inViewport);

    // Force a fresh render right before reading pixels (since default preserveDrawingBuffer is false)
    let samples = null;
    if (state.renderer && state.scene && state.camera) {
      state.renderer.render(state.scene, state.camera);
      const extra = [];
      if (pouch && pouch.badgeScreen && pouch.badgeScreen.inViewport) {
        const u = (pouch.badgeScreen.x - rect.left) / rect.width;
        const v = 1 - (pouch.badgeScreen.y - rect.top) / rect.height;
        extra.push({ u, v });
      }
      samples = readCanvasSamples(extra);
    }

    const webglActive = !tel.software && Boolean(samples) && !samples.contextLost;
    const nonBlank = Boolean(samples && samples.indexHtmlDarkFrameCheckPassed);
    const noFalseFallback = webglActive && nonBlank;

    return {
      act: tel.act,
      pouchFoundInScene: Boolean(pouch),
      pouchInViewport,
      pouchScreen: pouch ? pouch.badgeScreen : null,
      pouchDistance: pouch ? pouch.distance : null,
      webglActive,
      softwareFallback: tel.software,
      nonBlank,
      noFalseFallback,
      samples,
      pass: Boolean(pouch && pouchInViewport && webglActive && nonBlank),
    };
  }

  /**
   * Read-only occlusion / HUD hit check for clicking an item at its projected badge position.
   * Does not mutate any game state.
   */
  function inspectClickTarget(id) {
    const T = state.THREE;
    const scene = state.scene;
    const camera = state.camera;
    if (!T || !scene || !camera) return { ok: false, reason: 'no-scene' };

    const items = collectItems(scene);
    const target = items.find((i) => i.id === id);
    if (!target) return { ok: false, reason: 'item-not-found' };

    const rect = getViewRect();
    const badgePos = target.badge ? target.badge.position : target.world;
    const badgeScreen = projectToScreen(badgePos, camera, rect);

    const meshObjects = [];
    scene.traverse((o) => {
      if (o.isMesh && o.userData && 'item' in o.userData) {
        meshObjects.push(o);
      }
    });

    const isHudBlocking = (x, y) => {
      const el = document.elementFromPoint(x, y);
      if (!el) return true;
      return !(el === document.querySelector('#view') || el.tagName === 'CANVAS');
    };

    const ray = new T.Raycaster();
    const checkPoint = (sx, sy) => {
      const ndcX = (2 * (sx - rect.left)) / rect.width - 1;
      const ndcY = 1 - (2 * (sy - rect.top)) / rect.height;
      ray.setFromCamera(new T.Vector2(ndcX, ndcY), camera);
      const hits = ray.intersectObjects(meshObjects, false);
      const firstHit = hits[0] || null;
      const near = firstHit ? firstHit.distance : Infinity;
      const hitItemId = firstHit?.object?.userData?.item?.id || null;
      const hudBlocked = isHudBlocking(sx, sy);
      return { x: sx, y: sy, hitItemId, near: Number.isFinite(near) ? Number(near.toFixed(3)) : null, hudBlocked };
    };

    let badgeCheck = null;
    if (badgeScreen && badgeScreen.inViewport) {
      const dist = camera.position.distanceTo(badgePos);
      const c = checkPoint(badgeScreen.x, badgeScreen.y);
      const nearVal = c.near === null ? Infinity : c.near;
      const badgeClear = dist < nearVal + 0.4 || c.hitItemId === id;
      badgeCheck = {
        ...c,
        distance: Number(dist.toFixed(3)),
        badgeClear,
        safeClick: badgeClear && !c.hudBlocked,
      };
    }

    // Fallback: check a safe ray hit on the item's own mesh parts
    let partClick = null;
    if ((!badgeCheck || !badgeCheck.safeClick) && Array.isArray(target.parts) && target.parts.length) {
      const bbox = new T.Box3();
      for (const p of target.parts) {
        p.updateWorldMatrix(true, false);
        bbox.expandByObject(p);
      }
      const center = bbox.getCenter(new T.Vector3());
      const candidates = [
        center,
        target.world,
        new T.Vector3(center.x, bbox.max.y * 0.7 + bbox.min.y * 0.3, center.z),
        new T.Vector3(center.x, bbox.max.y * 0.3 + bbox.min.y * 0.7, center.z),
      ].filter(Boolean);

      for (const pt of candidates) {
        const sc = projectToScreen(pt, camera, rect);
        if (!sc || !sc.inViewport) continue;
        const c = checkPoint(sc.x, sc.y);
        if (!c.hudBlocked && c.hitItemId === id) {
          partClick = { ...c, safeClick: true };
          break;
        }
      }
    }

    return {
      ok: Boolean((badgeCheck && badgeCheck.safeClick) || (partClick && partClick.safeClick)),
      id,
      badgeScreen,
      badgeCheck,
      partClick,
      recommended: badgeCheck && badgeCheck.safeClick ? badgeCheck : partClick || badgeCheck,
    };
  }

  function startFrameRecording() {
    state.frameTimes = [];
    state.lastRenderTs = performance.now();
    state.recordingFrames = true;
  }

  function stopFrameRecording() {
    state.recordingFrames = false;
    const samples = state.frameTimes.slice();
    state.frameTimes = [];
    if (!samples.length) {
      return { sampleCount: 0, medianFps: null, p95FrameMs: null, meanFrameMs: null, maxFrameMs: null };
    }
    const sorted = samples.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const medianMs = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    const meanMs = samples.reduce((a, b) => a + b, 0) / samples.length;
    return {
      sampleCount: samples.length,
      medianFps: Number((1000 / Math.max(0.001, medianMs)).toFixed(2)),
      medianFrameMs: Number(medianMs.toFixed(2)),
      p95FrameMs: Number(sorted[p95Idx].toFixed(2)),
      meanFrameMs: Number(meanMs.toFixed(2)),
      maxFrameMs: Number(sorted[sorted.length - 1].toFixed(2)),
      simulated: true,
    };
  }

  function getNightValue() {
    if (!state.scene) return null;
    let val = null;
    state.scene.traverse((o) => {
      if (o.isMesh && o.material && o.material.uniforms && o.material.uniforms.night) {
        val = o.material.uniforms.night.value;
      }
    });
    return val;
  }

  window.__bk01Probe = {
    getTelemetry,
    measureTreeMask,
    setNearCanopy: applyNearCanopy,
    measureNightPouchVisibility,
    inspectClickTarget,
    startFrameRecording,
    stopFrameRecording,
    getNightValue,
    getAct2ElapsedMs: () => (state.act2StartTs ? performance.now() - state.act2StartTs : 0),
    getRenderCount: () => state.renderCount,
    isWrapped: () => state.wrapped,
  };
})();
