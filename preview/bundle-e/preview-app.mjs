import {
  SHELTER_SPECS,
  BACKGROUND_SHELTERS,
  createBundleELoader as createSheltersLoader,
  isPointBlockedByBoxes,
  disposeBundleEAsset,
  getBundleEAttributions,
  localToWorldXZ,
  DEFAULT_PLAYER_RADIUS,
} from '../../src/bundle-e/shelters-module.mjs';
import {
  GEAR_SPECS,
  BK03_CLAY_POT_LOCK,
  createBundleELoader as createGearLoader,
  pickGearHit,
  GEAR_PICK_TOLERANCE,
} from '../../src/bundle-e/gear-module.mjs';

const THREE = window.THREE;
const GLTFLoaderCtor = window.FerryGLTF?.GLTFLoader;

/**
 * Verbatim Act 1 Bundle E vocabulary cards from `index.html` `DATA.cards`.
 */
export const BUNDLE_E_CARDS = Object.freeze({
  'act1-thatched-hut': Object.freeze({
    act: 1,
    id: 'act1-thatched-hut',
    en: 'thatched hut',
    pos: 'n.',
    ja: '茅葺き小屋（かやぶきごや）',
    zh: '茅草屋',
    def_en: 'A small house with a roof made of dried grass.',
    def_zh: '用乾草蓋屋頂的小屋。',
    note: 'Ketagalan indigenous families lived here before the town grew.',
  }),
  'act1-straw-shed': Object.freeze({
    act: 1,
    id: 'act1-straw-shed',
    en: 'straw shed',
    pos: 'n.',
    ja: '藁小屋（わらごや）',
    zh: '草寮',
    def_en: 'A simple shelter made of straw and bamboo.',
    def_zh: '用稻草和竹子搭的簡易住所。',
    note: 'Early Han immigrants lived in sheds like this.',
  }),
  'act1-fishing-net': Object.freeze({
    act: 1,
    id: 'act1-fishing-net',
    en: 'fishing net',
    pos: 'n.',
    ja: '漁網（ぎょもう）',
    zh: '漁網',
    def_en: 'A net used to catch fish.',
    def_zh: '捕魚用的網。',
    note: 'The river fed the first settlement.',
  }),
  'act1-clay-pot': Object.freeze({
    act: 1,
    id: 'act1-clay-pot',
    en: 'clay pot',
    pos: 'n.',
    ja: '土器（どき）',
    zh: '陶罐',
    def_en: 'A container made of baked clay.',
    def_zh: '陶土燒製的容器。',
    note: 'Used for water, rice, and trade goods.',
  }),
  'act1-carrying-pole': Object.freeze({
    act: 1,
    id: 'act1-carrying-pole',
    en: 'carrying pole',
    pos: 'n.',
    ja: '天秤棒（てんびんぼう）',
    zh: '扁擔',
    def_en: 'A pole carried on the shoulder with loads at both ends.',
    def_zh: '挑在肩上、兩端掛重物的長桿。',
    note: 'Everything moved on shoulders before carts and cars.',
  }),
});

/**
 * Exact Act 1 opening camera definition from `index.html` line 416.
 * Pose format: [x, y, z, yaw, pitch] where river is toward -Z.
 */
const ACT1_OPENING = Object.freeze({
  span: 56,
  wide: [0, 2.15, 10.1, 0, -0.053],
  portrait: [1.55, 3.33, 15.5, 0.018, -0.05],
});

const SHELTER_IDS = ['act1-thatched-hut', 'act1-straw-shed'];
const GEAR_IDS = ['act1-fishing-net', 'act1-clay-pot', 'act1-carrying-pole'];
const ALL_IDS = [...SHELTER_IDS, ...GEAR_IDS];

const params = new URLSearchParams(window.location.search);
const rawMode = (params.get('mode') || 'high').toLowerCase();
const mode = rawMode === 'low' ? 'low' : rawMode === 'simple' ? 'simple' : 'high';
const rawFocus = (params.get('focus') || 'all').toLowerCase();
const focus = rawFocus === 'bk11' ? 'bk11' : rawFocus === 'bk12' ? 'bk12' : 'all';

const activeCardIds =
  focus === 'bk11' ? SHELTER_IDS : focus === 'bk12' ? GEAR_IDS : ALL_IDS;
const activeCardSet = new Set(activeCardIds);

// DOM references
const viewport = document.getElementById('viewport');
const modeTagEl = document.getElementById('mode-tag');
const scoreEl = document.getElementById('score');
const hoverLabelEl = document.getElementById('hover-label');
const statusBannerEl = document.getElementById('status-banner');

const btnJournal = document.getElementById('btn-journal');
const btnAttribution = document.getElementById('btn-attribution');
const btnOpening = document.getElementById('btn-opening');

const cardModal = document.getElementById('card-modal');
const cardClose = document.getElementById('card-close');
const cardEyebrow = document.getElementById('card-eyebrow');
const cardTitle = document.getElementById('card-title');
const cardJa = document.getElementById('card-ja');
const cardZh = document.getElementById('card-zh');
const cardDefEn = document.getElementById('card-def-en');
const cardDefZh = document.getElementById('card-def-zh');
const cardNote = document.getElementById('card-note');
const cardContinue = document.getElementById('card-continue');
const cardReviewBtn = document.getElementById('card-review-btn');

const journalModal = document.getElementById('journal-modal');
const journalClose = document.getElementById('journal-close');
const journalSummary = document.getElementById('journal-summary');
const journalList = document.getElementById('journal-list');

const attributionModal = document.getElementById('attribution-modal');
const attrClose = document.getElementById('attr-close');
const attributionList = document.getElementById('attribution-list');

modeTagEl.textContent = `mode=${mode} · focus=${focus}`;

// Deterministic seeded PRNG for procedural simple fallbacks & textures
function createRng(seedInit = 89) {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Geometry helpers matching index.html bank() procedural builders
function makeProceduralBuilders(rng) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const range = (a, b) => a + (b - a) * rng();

  const matCache = new Map();
  function lambert(hex, extra = {}) {
    const key = `${hex}|${JSON.stringify(extra)}`;
    if (!matCache.has(key)) {
      matCache.set(key, new THREE.MeshLambertMaterial({ color: hex, ...extra }));
    }
    return matCache.get(key);
  }

  function addBox(parent, color, x, y, z, w, h, d) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function addCyl(parent, color, x, y, z, rt, h, rb = rt, seg = 12) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(rt, rb, h, seg),
      lambert(color),
    );
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function addRod(parent, color, a, b, r1, r2 = r1, seg = 7) {
    const va = new THREE.Vector3(a[0], a[1], a[2]);
    const vb = new THREE.Vector3(b[0], b[1], b[2]);
    const dir = vb.clone().sub(va);
    const len = dir.length();
    if (len < 1e-5) return null;
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(r2, r1, len, seg),
      lambert(color),
    );
    mesh.position.copy(va).add(vb).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    parent.add(mesh);
    return mesh;
  }

  function addQuad(parent, color, a, b, c, d) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array([
      ...a, ...b, ...c,
      ...a, ...c, ...d,
    ]);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, lambert(color, { side: THREE.DoubleSide }));
    parent.add(mesh);
    return mesh;
  }

  function addTri(parent, color, coords) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(coords), 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, lambert(color, { side: THREE.DoubleSide }));
    parent.add(mesh);
    return mesh;
  }

  return { pick, range, lambert, addBox, addCyl, addRod, addQuad, addTri };
}

/**
 * Procedural `simple` fallback for `hut()` matching `index.html` L780-795.
 */
function buildSimpleHut(isShed, placement, seed = 101) {
  const rng = createRng(seed);
  const { pick, range, addBox, addCyl, addRod, addQuad, addTri } =
    makeProceduralBuilders(rng);
  const g = new THREE.Group();
  g.position.set(...placement.position);
  g.rotation.y = placement.rotY ?? 0;

  const wood = 0x7b4e29;
  const dark = 0x5d3b21;
  const oak = 0x996537;

  for (const s of [-1, 1]) {
    if (!isShed) {
      addBox(g, 0x986035, s * 2.56, 1.35, 0, 0.15, 2.7, 4.1);
      addBox(g, 0xb48749, s * 1.62, 1.28, 2, 1.95, 2.56, 0.14);
      for (let i = 0; i < 10; i++) {
        addBox(
          g,
          pick([oak, 0xaf8547]),
          s * (0.74 + i * 0.196),
          1.24,
          2.09,
          0.088,
          2.51,
          0.07,
        );
      }
    }
    for (const xx of [-2.6, 0, 2.6]) {
      if (isShed && xx === 0 && s === 1) continue;
      addCyl(g, wood, xx, 1.35, 2 * s, 0.1, 2.7);
    }
    for (let k = 0; k < 4; k++) {
      const f = k * 0.25;
      const h = 4.55 - 2 * f;
      const zz = 2.78 * f;
      addQuad(
        g,
        pick([0xc39143, 0xd09b46, 0xb98136]),
        [-3.15, h, zz * s],
        [3.15, h, zz * s],
        [3.2, h - 0.72, (zz + 0.92) * s],
        [-3.2, h - 0.72, (zz + 0.92) * s],
      );
      const count = 24;
      for (let i = 0; i < count; i++) {
        const u = (i * 6.4) / count - 3.16;
        addTri(
          g,
          pick([0xc99543, 0xe1ba58, 0x9c6b35, 0xf7cc70]),
          [
            u - 0.072, h + 0.04, zz * s,
            u + 0.071, h + 0.04, zz * s,
            u + range(-0.09, 0.09), h - range(0.69, 0.91), (zz + 0.99) * s,
          ],
        );
      }
    }
    addTri(g, 0x90512c, [
      s * 2.63, 2.6, -2.45,
      s * 2.63, 2.6, 2.45,
      s * 2.63, 4.5, 0,
    ]);
  }
  // Back wall / back screen
  addBox(g, dark, 0, 1.3, -2, 5.3, 2.6, 0.15);
  addRod(g, 0x8b592b, [-3.34, 4.58, 0], [3.34, 4.58, 0], 0.115);
  addBox(g, wood, 0, 2.46, 2.15, 5.9, 0.18, 0.2);

  if (isShed) {
    // Side workbench for simple shed fallback
    addBox(g, oak, 2.12, 0.78, -0.18, 0.54, 0.08, 1.9);
    for (const lz of [-0.95, 0.6]) {
      for (const lx of [1.92, 2.32]) {
        addCyl(g, dark, lx, 0.38, lz, 0.045, 0.76);
      }
    }
  }
  return g;
}

/**
 * Procedural `simple` fallback for `fishing-net` matching `index.html` L809-814.
 * Uses discrete rods so open holes stay truly open even in simple mode!
 */
function buildSimpleFishingNet(placement) {
  const rng = createRng(202);
  const { addRod } = makeProceduralBuilders(rng);
  const g = new THREE.Group();
  g.position.set(...placement.position);
  g.rotation.y = placement.rotY ?? 0;

  const wood = 0x7b4e29;
  const dark = 0x5d3b21;
  for (const s of [-1, 1]) {
    addRod(g, wood, [s * 1.32, 0, 0], [s * 1.41, 2.49, 0], 0.071);
  }
  const p = (i, j) => [
    (i - 6) * 0.226,
    2.19 - j * 0.172 - 0.43 * Math.sin((i * Math.PI) / 12),
    0.14 * Math.sin(j * 0.5),
  ];
  for (let i = 0; i <= 12; i++) {
    for (let j = 0; j <= 8; j++) {
      if (i < 12) addRod(g, dark, p(i, j), p(i + 1, j), j ? 0.013 : 0.034, 0.015, 4);
      if (j < 8) addRod(g, dark, p(i, j), p(i, j + 1), 0.012, 0.012, 4);
    }
  }
  return g;
}

/**
 * Procedural `simple` fallback for `clay-pot` matching `index.html` L776-779 & L842.
 */
function buildSimpleClayPot(placement) {
  const rng = createRng(303);
  const { addCyl } = makeProceduralBuilders(rng);
  const g = new THREE.Group();
  g.position.set(...placement.position);
  g.rotation.y = placement.rotY ?? 0;

  const pots = [
    [0.01, -0.2, 1.14, 0x994323],
    [-0.77, 0.22, 0.69, 0xae5432],
    [-0.79, -0.66, 0.93, 0x80432c],
  ];
  for (const [lx, lz, scale, col] of pots) {
    const v = new THREE.Group();
    v.position.set(lx, 0, lz);
    v.scale.setScalar(scale);
    addCyl(v, col, 0, 0.31, 0, 0.48, 0.62, 0.27, 14);
    addCyl(v, col, 0, 0.737, 0, 0.26, 0.24, 0.48, 14);
    addCyl(v, 0x74301d, 0, 0.91, 0, 0.24, 0.12, 0.225, 14);
    addCyl(v, col, 0, 0.986, 0, 0.29, 0.08, 0.29, 14);
    addCyl(v, 0x311e17, 0, 1.03, 0, 0.21, 0.01, 0.21, 14);
    for (const a of [0.53, 0.61]) {
      addCyl(v, 0xd1955e, 0, a, 0, 0.488, 0.028, 0.485, 14);
    }
    g.add(v);
  }
  return g;
}

/**
 * Procedural `simple` fallback for `carrying-pole` matching `index.html` L843-847.
 */
function buildSimpleCarryingPole(placement) {
  const rng = createRng(404);
  const { addCyl, addRod } = makeProceduralBuilders(rng);
  const g = new THREE.Group();
  g.position.set(...placement.position);
  g.rotation.y = placement.rotY ?? 0;

  const oak = 0x996537;
  const wood = 0x7b4e29;
  addRod(g, oak, [-1.59, 1.17, 0], [1.59, 1.17, 0], 0.05);
  for (const s of [-1, 1]) {
    addCyl(g, 0xc3883a, s * 1.15, 0.31, 0, 0.42, 0.62, 0.29, 14);
    for (const y of [0.19, 0.42, 0.61]) {
      addCyl(g, wood, s * 1.15, y, 0, 0.315 + 0.2 * y, 0.045, 0.315 + 0.2 * y, 14);
    }
    for (const q of [-1, 1]) {
      addRod(g, wood, [s * 1.15, 1.2, 0], [s * 1.15 + q * 0.4, 0.62, 0], 0.024);
    }
  }
  return g;
}

function makeCanvasTexture(width, height, drawFn) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture() {
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(35, 22, 10, 0.34)');
    grad.addColorStop(0.55, 'rgba(35, 22, 10, 0.16)');
    grad.addColorStop(1, 'rgba(35, 22, 10, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
}

function createBadgeTexture() {
  return makeCanvasTexture(128, 128, (ctx) => {
    ctx.shadowColor = '#ffcb63';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#69441ab8';
    ctx.strokeStyle = '#fff5be';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(64, 64, 39, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.translate(64, 64);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#fff7c6';
    ctx.fillRect(-13, -13, 26, 26);
  });
}

function buildReferenceEnvironment(scene, pickableObjects) {
  const envGroup = new THREE.Group();
  envGroup.name = 'act1-reference-environment';
  scene.add(envGroup);

  const rng = createRng(88);
  const { pick, range, addBox, addCyl, addRod, addQuad, addTri } =
    makeProceduralBuilders(rng);

  // Warm daylight sky gradient dome (ignorePick: true)
  const skyGeo = new THREE.SphereGeometry(140, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x87b4c2) },
      midColor: { value: new THREE.Color(0xdfecd9) },
      horizonColor: { value: new THREE.Color(0xffeed0) },
    },
    vertexShader:
      'varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 vPos;
      uniform vec3 topColor, midColor, horizonColor;
      void main() {
        vec3 d = normalize(vPos);
        float y = max(0.0, d.y);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.25, y));
        col = mix(col, topColor, smoothstep(0.08, 0.58, y));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.name = 'sky-dome';
  skyMesh.userData = { ignorePick: true, interactive: false, item: null };
  envGroup.add(skyMesh);

  // Riverbank ground plane (y = 0, z in [-2.58, 36.42])
  const groundTex = makeCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#c49e66';
    ctx.fillRect(0, 0, w, h);
    const gRng = createRng(11);
    for (let i = 0; i < 650; i++) {
      const x = gRng() * w;
      const y = gRng() * h;
      ctx.fillStyle = ['#75512218', '#fad98126', '#ffedaa24', '#5a672329'][
        Math.floor(gRng() * 4)
      ];
      ctx.beginPath();
      ctx.ellipse(x, y, 4 + gRng() * 22, 2 + gRng() * 10, (gRng() - 0.5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // North shoreline lip at top edge (z ≈ -2.58)
    for (let x = 0; x < w; x++) {
      const lip = 8 + 2.5 * Math.sin(x * 0.14);
      ctx.fillStyle = '#6b5a46';
      ctx.fillRect(x, 0, 1, lip);
      ctx.fillStyle = '#826743';
      ctx.fillRect(x, lip - 1, 1, 7);
      if (Math.abs(x - w / 2) > 12) {
        ctx.fillStyle = '#75733399';
        ctx.fillRect(x, lip + 5, 1, 12 + 4 * Math.cos(x * 0.09));
      }
    }
  });
  const groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 39),
    new THREE.MeshLambertMaterial({ map: groundTex }),
  );
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.set(0, 0, 16.92); // spans z from -2.58 to +36.42
  groundMesh.name = 'ref-ground';
  groundMesh.userData = { interactive: false, item: null, role: 'ground' };
  envGroup.add(groundMesh);
  pickableObjects.push(groundMesh);

  // River water plane (y = -0.17, z < -2.58)
  const waterTex = makeCanvasTexture(512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, '#205f62');
    grad.addColorStop(0.45, '#46827c');
    grad.addColorStop(0.85, '#9bb6a4');
    grad.addColorStop(1, '#e7d8b5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.18)';
    ctx.lineWidth = 1.5;
    for (let y = 12; y < h; y += 14) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const wy = y + Math.sin(x * 0.05 + y * 0.1) * 2;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  });
  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(144, 72),
    new THREE.MeshLambertMaterial({ map: waterTex }),
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, -0.17, -38.58); // spans z from -74.58 to -2.58
  waterMesh.name = 'ref-river-water';
  waterMesh.userData = { interactive: false, item: null, role: 'water' };
  envGroup.add(waterMesh);
  pickableObjects.push(waterMesh);

  // Distant Guanyin ridge silhouette across the Tamsui
  const ridgeCoords = [];
  for (let i = 0; i < 60; i++) {
    const a0 = -Math.PI * 0.45 + (i / 60) * Math.PI * 0.9;
    const a1 = -Math.PI * 0.45 + ((i + 1) / 60) * Math.PI * 0.9;
    const hAt = (a) =>
      3.5 +
      11.5 * Math.exp(-Math.pow((a + 0.31) / 0.24, 2)) +
      4.0 * Math.exp(-Math.pow((a + 0.12) / 0.06, 2)) +
      2.2 * Math.sin(a * 6);
    const r = 74;
    const p0 = [r * Math.sin(a0), hAt(a0), -r * Math.cos(a0)];
    const p1 = [r * Math.sin(a1), hAt(a1), -r * Math.cos(a1)];
    ridgeCoords.push(...p0, ...p1, p1[0], -2, p1[2], ...p0, p1[0], -2, p1[2], p0[0], -2, p0[2]);
  }
  const ridge = addTri(envGroup, 0x588181, ridgeCoords);
  ridge.name = 'ref-distant-ridge';
  ridge.userData = { ignorePick: true, interactive: false, item: null };

  // Pier deck silhouette: x in [-1.4, 1.4], z in [-14.3, -2.58]
  const pierGroup = new THREE.Group();
  pierGroup.name = 'ref-pier';
  const plankCount = 24;
  for (let i = 0; i < plankCount; i++) {
    const z = -2.75 - i * 0.49;
    const plank = addBox(
      pierGroup,
      pick([0x945932, 0xc58e52, 0xad7340, 0xa76734]),
      0,
      0.075,
      z,
      2.8,
      0.13,
      0.45,
    );
    plank.rotation.y = range(-0.015, 0.015);
  }
  for (const s of [-1, 1]) {
    addBox(pierGroup, 0x5d3b21, s * 1.0, -0.01, -8.44, 0.22, 0.2, 11.72);
    for (let i = 0; i < 5; i++) {
      const z = -2.7 - i * 2.85;
      addCyl(pierGroup, 0x7b4e29, s * 1.35, 0.27, z, 0.135, 1.38, 0.16, 10);
      addCyl(pierGroup, 0xc49a59, s * 1.35, 0.78, z, 0.16, 0.12, 0.16, 10);
      if (i < 4) {
        addRod(pierGroup, 0xba884c, [s * 1.35, 0.72, z], [s * 1.35, 0.72, z - 2.85], 0.03, 0.03, 5);
      }
    }
  }
  pierGroup.traverse((n) => {
    n.userData = { interactive: false, item: null, role: 'pier' };
    if (n.isMesh) pickableObjects.push(n);
  });
  envGroup.add(pierGroup);

  // Banyan tree silhouette at [-6.8, 0, 1.1]
  const banyanGroup = new THREE.Group();
  banyanGroup.name = 'ref-banyan';
  banyanGroup.position.set(-6.8, 0, 1.1);
  addCyl(banyanGroup, 0x674830, 0, 1.5, 0, 0.42, 3.0, 0.68, 10);
  const branches = [
    [0, 2.5, 0, -2.0, 4.1, 0.9, 0.24],
    [0, 2.6, 0, 2.1, 4.2, -0.7, 0.22],
    [0, 2.7, 0, -0.4, 4.5, -1.7, 0.2],
    [0, 2.5, 0, 1.2, 4.0, 1.6, 0.2],
  ];
  for (const [x1, y1, z1, x2, y2, z2, r] of branches) {
    addRod(banyanGroup, 0x6c4c33, [x1, y1, z1], [x2, y2, z2], r, r * 0.6, 7);
    addRod(banyanGroup, 0x7c5a3e, [x2 * 0.75, y2 - 0.4, z2 * 0.75], [x2 * 0.75, 0, z2 * 0.75], 0.035, 0.025, 5);
  }
  const canopyOffsets = [
    [0, 4.7, 0, 2.7, 1.4, 2.4, 0x456b30],
    [-1.9, 4.3, 0.8, 1.8, 1.1, 1.7, 0x527a34],
    [2.0, 4.4, -0.6, 1.9, 1.15, 1.7, 0x4a712f],
    [-0.5, 4.6, -1.5, 1.7, 1.05, 1.6, 0x3f622a],
    [1.1, 4.2, 1.4, 1.6, 1.0, 1.6, 0x5d8538],
  ];
  for (const [cx, cy, cz, sx, sy, sz, col] of canopyOffsets) {
    const m = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshLambertMaterial({ color: col }),
    );
    m.position.set(cx, cy, cz);
    m.scale.set(sx, sy, sz);
    banyanGroup.add(m);
  }
  banyanGroup.traverse((n) => {
    n.userData = { interactive: false, item: null, role: 'banyan' };
    if (n.isMesh) pickableObjects.push(n);
  });
  envGroup.add(banyanGroup);

  // Distant sailboat silhouette at [9.9, -0.14, -16.2] (rotY = -0.2, scale = 1.02)
  const boatGroup = new THREE.Group();
  boatGroup.name = 'ref-sailboat';
  boatGroup.position.set(9.9, -0.14, -16.2);
  boatGroup.rotation.y = -0.2;
  boatGroup.scale.setScalar(1.02);
  addBox(boatGroup, 0x602d1d, 0, 0.55, 0, 8.2, 0.9, 2.05);
  addBox(boatGroup, 0x5d3b21, -2.85, 1.45, 0, 2.1, 1.05, 1.76);
  addBox(boatGroup, 0x9c6132, -2.85, 2.02, 0, 2.4, 0.18, 2.14);
  for (const [mx, my, w, h] of [
    [-0.32, 2.0, 4.45, 8.35],
    [3.23, 1.6, 2.95, 5.14],
    [-3.72, 2.4, 1.78, 3.95],
  ]) {
    addRod(boatGroup, 0x5d3b21, [mx, 0.7, 0], [mx, my + h + 0.6, 0], 0.095, 0.055, 6);
    addQuad(
      boatGroup,
      0xc95225,
      [mx - w * 0.65, my, 0.08],
      [mx + w * 0.3, my + h * 0.12, 0.24],
      [mx + w * 0.35, my + h * 0.85, 0.24],
      [mx - w * 0.4, my + h, 0.08],
    );
    for (let b = 1; b <= 5; b++) {
      const f = b / 6;
      addRod(
        boatGroup,
        0x683320,
        [mx - w * (0.65 - 0.25 * f), my + h * f, 0.12],
        [mx + w * 0.33, my + h * (0.12 + 0.73 * f), 0.26],
        0.036,
        0.036,
        5,
      );
    }
    addTri(boatGroup, 0xb83726, [
      mx, my + h + 0.62, 0,
      mx - 1.35, my + h + 0.36, 0,
      mx, my + h + 0.15, 0,
    ]);
  }
  boatGroup.traverse((n) => {
    n.userData = { interactive: false, item: null, role: 'sailboat' };
    if (n.isMesh) pickableObjects.push(n);
  });
  envGroup.add(boatGroup);

  return envGroup;
}

function countSubtreeStats(root) {
  let triangles = 0;
  const materials = new Set();
  const meshes = [];
  if (!root) return { triangles: 0, materials: 0, meshCount: 0 };
  root.traverse((node) => {
    if (!node.isMesh) return;
    meshes.push(node);
    const geo = node.geometry;
    if (geo) {
      if (geo.index) triangles += Math.floor(geo.index.count / 3);
      else if (geo.attributes?.position) {
        triangles += Math.floor(geo.attributes.position.count / 3);
      }
    }
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    for (const m of mats) {
      if (m) materials.add(m);
    }
  });
  return { triangles, materials: materials.size, meshCount: meshes.length };
}

function tagTree(root, { item, interactive, cardId, role }) {
  if (!root) return;
  root.traverse((node) => {
    node.userData = node.userData || {};
    node.userData.item = interactive ? item : null;
    node.userData.interactive = Boolean(interactive);
    node.userData.cardId = interactive ? cardId : null;
    if (role) node.userData.role = role;
  });
}

// Application state
const state = {
  ready: false,
  disposed: false,
  mode,
  focus,
  found: new Set(),
  activeCardId: null,
  activeCardReview: false,
  reviewingHighlightId: null,
  items: new Map(), // cardId -> item record
  bgInstances: new Map(), // bg.id -> record
  allCollisionBoxes: [],
  collisionByTarget: new Map(), // targetId -> WorldCollisionBox[]
  pickableObjects: [],
  loadedRoots: [],
  assetReports: {},
  sheltersManifest: null,
  gearManifest: null,
};

// Setup Three.js renderer, scene, camera, lights
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  powerPreference: 'default',
  preserveDrawingBuffer: true,
});
renderer.setClearColor(0xc4dbd1, 1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xffefd1, 0.008);

const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 240);
camera.rotation.order = 'YXZ';

// Warm daylight matching index.html L598 plus soft front fill so details stay legible
const hemiLight = new THREE.HemisphereLight(0xfff6dc, 0xe5b58e, 1.78);
const sunLight = new THREE.DirectionalLight(0xffdf9f, 2.12);
sunLight.position.set(8, 10, -7);
const fillLight = new THREE.DirectionalLight(0xfff2dc, 0.62);
fillLight.position.set(-5, 7, 10);
scene.add(hemiLight, sunLight, fillLight);

// Reference Act 1 environment
buildReferenceEnvironment(scene, state.pickableObjects);

// Shared textures & geometries for markers and ground contact discs
const contactShadowTex = createContactShadowTexture();
const badgeTex = createBadgeTexture();
const sharedRingGeo = new THREE.RingGeometry(0.941, 1, 48);

function addContactDisc(x, z, rx, rz) {
  const mat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.012, z);
  mesh.userData = { ignorePick: true, interactive: false, item: null };
  scene.add(mesh);
  return mesh;
}

// Camera pose state
let yaw = ACT1_OPENING.wide[3];
let pitch = ACT1_OPENING.wide[4];
let width = window.innerWidth || 1280;
let height = window.innerHeight || 720;

function fitRendererSize() {
  const rect = viewport.getBoundingClientRect();
  width = Math.max(1, Math.round(rect.width || window.innerWidth || 1280));
  height = Math.max(1, Math.round(rect.height || window.innerHeight || 720));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function setAct1Opening(kind = 'auto') {
  fitRendererSize();
  const aspect = width / Math.max(1, height);
  let pose;
  let fov;
  if (kind === 'wide') {
    pose = ACT1_OPENING.wide;
    const fit = (2 * Math.atan(Math.tan((ACT1_OPENING.span * Math.PI) / 360) / aspect) * 180) / Math.PI;
    fov = clamp(Math.max(58, fit), 58, 110);
  } else if (kind === 'portrait') {
    pose = ACT1_OPENING.portrait;
    const fit = (2 * Math.atan(Math.tan((ACT1_OPENING.span * Math.PI) / 360) / aspect) * 180) / Math.PI;
    fov = clamp(Math.max(80, fit), 58, 110);
  } else {
    const k = clamp((1.12 - aspect) / 0.48, 0, 1);
    const pm = k * k * (3 - 2 * k);
    const blend = (a, b) => a + (b - a) * pm;
    pose = [
      blend(ACT1_OPENING.wide[0], ACT1_OPENING.portrait[0]),
      blend(ACT1_OPENING.wide[1], ACT1_OPENING.portrait[1]),
      blend(ACT1_OPENING.wide[2], ACT1_OPENING.portrait[2]),
      blend(ACT1_OPENING.wide[3], ACT1_OPENING.portrait[3]),
      blend(ACT1_OPENING.wide[4], ACT1_OPENING.portrait[4]),
    ];
    const fit = (2 * Math.atan(Math.tan((ACT1_OPENING.span * Math.PI) / 360) / aspect) * 180) / Math.PI;
    fov = clamp(Math.max(blend(58, 80), fit), 58, 110);
  }
  camera.fov = fov;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  camera.position.set(pose[0], pose[1], pose[2]);
  yaw = pose[3];
  pitch = pose[4];
  camera.rotation.set(pitch, yaw, 0);
  camera.updateMatrixWorld(true);
  updateMarkers(0);
  renderOnce();
}

function setCamera({ pos, lookAt, yaw: customYaw, pitch: customPitch, fov } = {}) {
  fitRendererSize();
  if (typeof fov === 'number' && Number.isFinite(fov)) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  if (Array.isArray(pos) && pos.length === 3) {
    camera.position.set(pos[0], pos[1], pos[2]);
  }
  if (Array.isArray(lookAt) && lookAt.length === 3) {
    const target = new THREE.Vector3(lookAt[0], lookAt[1], lookAt[2]);
    const dir = target.clone().sub(camera.position);
    const horiz = Math.hypot(dir.x, dir.z);
    yaw = Math.atan2(-dir.x, -dir.z);
    pitch = clamp(Math.atan2(dir.y, Math.max(1e-5, horiz)), -1.45, 1.45);
    camera.rotation.set(pitch, yaw, 0);
  } else {
    if (typeof customYaw === 'number') yaw = customYaw;
    if (typeof customPitch === 'number') pitch = clamp(customPitch, -1.45, 1.45);
    camera.rotation.set(pitch, yaw, 0);
  }
  camera.updateMatrixWorld(true);
  updateMarkers(0);
  renderOnce();
}

// Marker update matching index.html L1131-1150
let elapsed = 0;
let hoveredItem = null;

function refreshMarkerVisibility() {
  for (const item of state.items.values()) {
    if (!item.ring || !item.badge) continue;
    const isDiscovered = state.found.has(item.id);
    const isReviewHighlight = state.reviewingHighlightId === item.id;
    const show = item.interactive && (!isDiscovered || isReviewHighlight);
    item.ring.visible = show;
    item.badge.visible = show;
  }
}

function updateMarkers(t) {
  for (const item of state.items.values()) {
    if (!item.ring || !item.badge) continue;
    if (!item.ring.visible && !item.badge.visible) continue;
    const dist = camera.position.distanceTo(item.worldMarker);
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.65);
    const hi = hoveredItem === item || state.reviewingHighlightId === item.id;

    item.ring.position.copy(item.worldMarker);
    item.ring.scale.setScalar(item.ringRadius * (1 + 0.085 * pulse));
    item.ring.material.opacity = hi ? 1 : 0.62 + 0.3 * pulse;

    const bump =
      typeof item.badgeBump === 'number'
        ? item.badgeBump
        : 0.44 + Math.min(0.53, dist * 0.027);
    item.badge.position.copy(item.worldMarker);
    item.badge.position.y += bump + 0.045 * Math.sin(t * 2.65);
    const scaleVal = clamp(
      (2 * dist * Math.tan((camera.fov * Math.PI) / 360) * (hi ? 58 : 40)) /
        Math.max(1, height),
      0.18,
      2.7,
    );
    item.badge.scale.setScalar(scaleVal);
    item.badge.material.opacity = hi ? 1 : 0.92 + 0.08 * pulse;
  }
}

function updateHud() {
  const count = [...state.found].filter((id) => activeCardSet.has(id)).length;
  scoreEl.textContent = `${count}/${activeCardIds.length} found`;
  refreshMarkerVisibility();
}

function isAnyModalOpen() {
  return !cardModal.hidden || !journalModal.hidden || !attributionModal.hidden;
}

function closeAllModals() {
  cardModal.hidden = true;
  journalModal.hidden = true;
  attributionModal.hidden = true;
  state.activeCardId = null;
  state.activeCardReview = false;
  state.reviewingHighlightId = null;
  refreshMarkerVisibility();
  renderOnce();
}

function openCard(id, review = false) {
  const card = BUNDLE_E_CARDS[id];
  if (!card) return;
  const alreadyFound = state.found.has(id);
  const isReviewMode = Boolean(review || alreadyFound);
  if (!review) {
    state.found.add(id);
  }
  state.activeCardId = id;
  state.activeCardReview = isReviewMode;
  state.reviewingHighlightId = isReviewMode ? id : null;
  updateHud();
  updateMarkers(elapsed);
  renderOnce();

  const count = [...state.found].filter((k) => activeCardSet.has(k)).length;
  const rep = state.assetReports[id];
  const tierLabel = rep ? `${rep.status} / ${rep.lod}` : mode;

  cardEyebrow.textContent = `${isReviewMode ? 'Field notes (Review)' : 'Discovered'} · Act 1 · ${count}/${activeCardIds.length} · ${tierLabel}`;
  cardTitle.innerHTML = `${card.en} <em>${card.pos}</em>`;
  cardJa.textContent = card.ja;
  cardZh.textContent = card.zh;
  cardDefEn.textContent = card.def_en;
  cardDefZh.textContent = card.def_zh;
  cardNote.textContent = `${card.note}（18 世紀初淡水河岸教學推定）`;
  cardContinue.textContent = isReviewMode ? 'Back to journal' : 'Keep exploring';

  journalModal.hidden = true;
  attributionModal.hidden = true;
  cardModal.hidden = false;
}

function openJournal() {
  const count = [...state.found].filter((k) => activeCardSet.has(k)).length;
  journalSummary.textContent = `Act 1 Riverbank · ${count}/${activeCardIds.length} discovered. Clicking a discovered card reviews it without incrementing score.`;
  journalList.innerHTML = '';

  activeCardIds.forEach((id, idx) => {
    const card = BUNDLE_E_CARDS[id];
    const discovered = state.found.has(id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'journal-row';
    btn.dataset.cardId = id;
    btn.disabled = !discovered;
    btn.innerHTML = `<span><strong>0${idx + 1}</strong> · ${
      discovered ? `${card.en} · ${card.zh}` : 'Undiscovered · 尚未發現'
    }</span><span>${discovered ? 'Review 複習' : 'Locked'}</span>`;
    btn.addEventListener('click', () => {
      if (state.found.has(id)) {
        openCard(id, true);
      }
    });
    journalList.appendChild(btn);
  });

  cardModal.hidden = true;
  attributionModal.hidden = true;
  journalModal.hidden = false;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function openAttribution() {
  const attrs = getBundleEAttributions();
  attributionList.innerHTML = '';

  for (const attr of attrs) {
    const card = document.createElement('div');
    card.className = 'attr-card';
    card.dataset.assetId = attr.asset_id;

    // Enrich with runtime manifest metadata where present
    const manifestEntry =
      (attr.vocab_id === 'act1-thatched-hut' &&
        state.sheltersManifest?.variants?.['thatched-hut']) ||
      (attr.vocab_id === 'act1-straw-shed' &&
        state.sheltersManifest?.variants?.['straw-shed']) ||
      (attr.vocab_id === 'act1-fishing-net' &&
        state.gearManifest?.assets?.['fishing-net']) ||
      (attr.vocab_id === 'act1-clay-pot' &&
        state.gearManifest?.assets?.['clay-pot']) ||
      (attr.vocab_id === 'act1-carrying-pole' &&
        state.gearManifest?.assets?.['carrying-pole']) ||
      null;

    const sha =
      attr.delivery?.sha256 ||
      manifestEntry?.high?.sha256 ||
      manifestEntry?.sha256 ||
      'runtime-verified';
    const version = attr.source_version || '1.0.0-bundle-e';
    const evidence = attr.historical?.evidence_level || '推定';
    const noteZh = attr.historical?.card_short_note_zh || '';

    card.innerHTML = `
      <h3>${escapeHtml(attr.work_title)} — ${escapeHtml(attr.vocab_en)} (${escapeHtml(attr.vocab_zh)})</h3>
      <div class="attr-meta"><strong>Ticket:</strong> ${escapeHtml(attr.ticket)} · <strong>Asset ID:</strong> <code>${escapeHtml(attr.asset_id)}</code> · <strong>Version:</strong> <code>${escapeHtml(version)}</code></div>
      <div class="attr-meta"><strong>Author:</strong> ${escapeHtml(attr.author)}</div>
      <div class="attr-meta"><strong>Source:</strong> <code>${escapeHtml(attr.source_url)}</code> · <strong>Delivery:</strong> <code>${escapeHtml(attr.delivery?.path || attr.delivery?.high_path || '')}</code></div>
      <div class="attr-meta"><strong>License:</strong> <code>${escapeHtml(attr.license_id)}</code> / <code>${escapeHtml(attr.license_version)}</code> · <strong>Cost:</strong> NT$${escapeHtml(attr.acquisition_cost_twd)} · <strong>Evidence:</strong> <code>${escapeHtml(evidence)}</code></div>
      <div class="attr-meta"><strong>SHA-256:</strong> <code>${escapeHtml(sha)}</code></div>
      <div class="attr-meta"><strong>Historical Note (${escapeHtml(evidence)}):</strong> ${escapeHtml(noteZh)}</div>
      <div class="attr-meta"><strong>Notice:</strong> ${escapeHtml(attr.retained_notice)}</div>
    `;
    attributionList.appendChild(card);
  }

  cardModal.hidden = true;
  journalModal.hidden = true;
  attributionModal.hidden = false;
}

// Raycasting using exact pickGearHit contract from src/bundle-e/gear-module.mjs
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function identifyWithDiagnostics(clientX, clientY, touch = false) {
  const rect = viewport.getBoundingClientRect();
  if (!rect.width || !rect.height) {
    return { item: null, diagnostics: { reason: 'empty-viewport' } };
  }
  const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
  const ny = 1 - ((clientY - rect.top) / rect.height) * 2;
  ndc.set(nx, ny);
  raycaster.setFromCamera(ndc, camera);

  const intersections = raycaster.intersectObjects(state.pickableObjects, false);
  const firstHit = intersections[0] ?? null;

  // Closest visible badge within screen tolerance
  const maxPx = touch ? GEAR_PICK_TOLERANCE.badgeTouchPx : GEAR_PICK_TOLERANCE.badgeMousePx;
  let badgeHit = null;
  let bestPx = Infinity;
  for (const it of state.items.values()) {
    if (!it.interactive || !it.badge || !it.badge.visible) continue;
    const projected = it.badge.position.clone().project(camera);
    if (Math.abs(projected.z) > 1) continue;
    const distPx = Math.hypot(
      (projected.x - nx) * rect.width * 0.5,
      (projected.y - ny) * rect.height * 0.5,
    );
    if (distPx < maxPx && distPx < bestPx) {
      bestPx = distPx;
      badgeHit = {
        item: it,
        distance: camera.position.distanceTo(it.badge.position),
        screenDistPx: distPx,
        touch,
        interactive: true,
      };
    }
  }

  // Closest visible ground ring intersection
  const visibleRings = [];
  for (const it of state.items.values()) {
    if (it.interactive && it.ring && it.ring.visible) {
      visibleRings.push(it.ring);
    }
  }
  const ringHits = visibleRings.length > 0 ? raycaster.intersectObjects(visibleRings, false) : [];
  let ringHit = null;
  if (ringHits.length > 0) {
    const matched = [...state.items.values()].find((it) => it.ring === ringHits[0].object);
    if (matched) {
      ringHit = {
        item: matched,
        distance: ringHits[0].distance,
        interactive: true,
      };
    }
  }

  const picked = pickGearHit(intersections, badgeHit, ringHit);

  return {
    item: picked,
    diagnostics: {
      clientX,
      clientY,
      touch,
      hitId: picked?.id ?? null,
      firstObjectName: firstHit?.object?.name ?? null,
      firstObjectCardId: firstHit?.object?.userData?.cardId ?? null,
      firstObjectRole: firstHit?.object?.userData?.role ?? null,
      firstObjectInteractive: firstHit?.object?.userData?.interactive ?? null,
      firstDistance: firstHit ? Number(firstHit.distance.toFixed(4)) : null,
      badgeHitId: badgeHit?.item?.id ?? null,
      badgeScreenDistPx: badgeHit ? Number(badgeHit.screenDistPx.toFixed(2)) : null,
      ringHitId: ringHit?.item?.id ?? null,
    },
  };
}

// Wire UI button events
cardClose.addEventListener('click', closeAllModals);
cardContinue.addEventListener('click', () => {
  if (state.activeCardReview) openJournal();
  else closeAllModals();
});
cardReviewBtn.addEventListener('click', () => {
  if (state.activeCardId) {
    openCard(state.activeCardId, true);
  }
});
cardModal.addEventListener('click', (e) => {
  if (e.target === cardModal) closeAllModals();
});

journalClose.addEventListener('click', closeAllModals);
journalModal.addEventListener('click', (e) => {
  if (e.target === journalModal) closeAllModals();
});

attrClose.addEventListener('click', closeAllModals);
attributionModal.addEventListener('click', (e) => {
  if (e.target === attributionModal) closeAllModals();
});

btnJournal.addEventListener('click', () => openJournal());
btnAttribution.addEventListener('click', () => openAttribution());
btnOpening.addEventListener('click', () => setAct1Opening('auto'));

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && isAnyModalOpen()) {
    closeAllModals();
  }
});

// Pointer / Touch interaction on 3D viewport
let pointerDrag = null;
let lastHoverTs = 0;

viewport.addEventListener('pointerdown', (e) => {
  if (isAnyModalOpen() || state.disposed) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  pointerDrag = {
    id: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    startYaw: yaw,
    startPitch: pitch,
    moved: false,
    pointerType: e.pointerType,
  };
  hoverLabelEl.hidden = true;
});

viewport.addEventListener('pointermove', (e) => {
  if (isAnyModalOpen() || state.disposed) return;
  if (pointerDrag && pointerDrag.id === e.pointerId) {
    const dx = e.clientX - pointerDrag.startX;
    const dy = e.clientY - pointerDrag.startY;
    if (Math.hypot(dx, dy) > 8) {
      pointerDrag.moved = true;
      const k = 2.4 / Math.max(470, height);
      yaw = pointerDrag.startYaw - dx * k;
      pitch = clamp(pointerDrag.startPitch - dy * k, -1.38, 1.28);
      camera.rotation.set(pitch, yaw, 0);
      camera.updateMatrixWorld(true);
    }
    return;
  }
  if (e.pointerType === 'mouse' && performance.now() - lastHoverTs > 50) {
    lastHoverTs = performance.now();
    const { item } = identifyWithDiagnostics(e.clientX, e.clientY, false);
    hoveredItem = item;
    viewport.style.cursor = item ? 'pointer' : 'grab';
    if (item && BUNDLE_E_CARDS[item.id]) {
      const c = BUNDLE_E_CARDS[item.id];
      hoverLabelEl.textContent = state.found.has(c.id)
        ? `${c.en} · ${c.zh}`
        : `◆ Discover · ${c.zh}`;
      hoverLabelEl.style.left = `${clamp(e.clientX, 88, width - 88)}px`;
      hoverLabelEl.style.top = `${Math.max(44, e.clientY - 14)}px`;
      hoverLabelEl.hidden = false;
    } else {
      hoverLabelEl.hidden = true;
    }
  }
});

viewport.addEventListener('pointerup', (e) => {
  if (!pointerDrag || pointerDrag.id !== e.pointerId) return;
  const wasTap = !pointerDrag.moved;
  const isTouch = pointerDrag.pointerType !== 'mouse';
  pointerDrag = null;
  if (wasTap && !isAnyModalOpen() && !state.disposed) {
    const { item } = identifyWithDiagnostics(e.clientX, e.clientY, isTouch);
    if (item && item.interactive && item.id) {
      openCard(item.id, state.found.has(item.id));
    }
  }
});

viewport.addEventListener('pointercancel', () => {
  pointerDrag = null;
});

viewport.addEventListener('pointerleave', () => {
  hoveredItem = null;
  hoverLabelEl.hidden = true;
});

window.addEventListener('resize', () => {
  if (state.disposed) return;
  fitRendererSize();
  updateMarkers(elapsed);
  renderOnce();
});

// Load Bundle E shelters & gear via official ES modules
async function loadBundleEAssets() {
  const sheltersLoader = createSheltersLoader({
    THREE,
    GLTFLoader: GLTFLoaderCtor,
    quality: mode,
    baseUrl: '../../',
  });
  const gearLoader = createGearLoader({
    THREE,
    GLTFLoader: GLTFLoaderCtor,
    quality: mode,
    baseUrl: '../../',
  });

  const [sheltersManRes, gearManRes] = await Promise.all([
    sheltersLoader.loadManifest(),
    gearLoader.loadManifest(),
  ]);
  state.sheltersManifest = sheltersManRes.manifest;
  state.gearManifest = gearManRes.manifest;

  function registerInteractiveItem(cardId, spec, loaded, isInteractive) {
    const itemRecord = {
      id: cardId,
      cardId,
      assetId: spec.assetId,
      interactive: isInteractive,
      placement: spec.placement,
      worldMarker: new THREE.Vector3(...spec.marker.world),
      ringRadius: spec.marker.ringRadius,
      badgeBump: spec.marker.badgeBump,
      root: loaded.root,
      ring: null,
      badge: null,
    };

    tagTree(loaded.root, {
      item: itemRecord,
      interactive: isInteractive,
      cardId: isInteractive ? cardId : null,
      role: cardId,
    });

    loaded.root.traverse((node) => {
      if (node.isMesh) {
        state.pickableObjects.push(node);
      }
    });

    scene.add(loaded.root);
    state.loadedRoots.push(loaded.root);

    if (isInteractive) {
      const ring = new THREE.Mesh(
        sharedRingGeo,
        new THREE.MeshBasicMaterial({
          side: THREE.DoubleSide,
          color: 0xffe286,
          transparent: true,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.userData = { ignorePick: true, item: itemRecord };

      const badge = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: badgeTex,
          depthWrite: false,
          transparent: true,
          fog: false,
        }),
      );
      badge.userData = { ignorePick: true, item: itemRecord };

      scene.add(ring, badge);
      itemRecord.ring = ring;
      itemRecord.badge = badge;
    }

    state.items.set(cardId, itemRecord);

    if (Array.isArray(loaded.collisionBoxes) && loaded.collisionBoxes.length > 0) {
      state.collisionByTarget.set(cardId, loaded.collisionBoxes);
      state.allCollisionBoxes.push(...loaded.collisionBoxes);
    }

    const stats = countSubtreeStats(loaded.root);
    state.assetReports[cardId] = {
      status: loaded.status,
      lod: loaded.lod,
      assetId: loaded.assetId,
      interactive: isInteractive,
      triangles: stats.triangles,
      materials: stats.materials,
      meshCount: stats.meshCount,
      collisionBoxes: loaded.collisionBoxes?.length ?? 0,
    };
  }

  // 1. Load 2 interactive shelters (BK-11)
  for (const id of SHELTER_IDS) {
    const spec = sheltersLoader.specs[id];
    const isShed = id === 'act1-straw-shed';
    const isInteractive = activeCardSet.has(id);
    const loaded = await sheltersLoader.load(id, {
      quality: mode,
      itemRef: { id },
    });
    if (!loaded.root) {
      loaded.root = buildSimpleHut(isShed, spec.placement, isShed ? 120 : 110);
      loaded.root.name = `simple-${id}`;
    }
    registerInteractiveItem(id, spec, loaded, isInteractive);
    addContactDisc(spec.placement.position[0], spec.placement.position[2], 3.3, 2.8);
  }

  // 2. Load 4 non-scoring background shelters (BK-11)
  for (let i = 0; i < BACKGROUND_SHELTERS.length; i++) {
    const bg = BACKGROUND_SHELTERS[i];
    const isShed = bg.variant === 'straw-shed';
    const loaded = await sheltersLoader.loadBackground(i, { quality: mode });
    if (!loaded.root) {
      loaded.root = buildSimpleHut(isShed, bg.placement, 150 + i * 11);
      loaded.root.name = `simple-${bg.id}`;
    }
    // Enforce strict non-scoring background isolation
    tagTree(loaded.root, {
      item: null,
      interactive: false,
      cardId: null,
      role: bg.id,
    });
    loaded.root.traverse((node) => {
      if (node.isMesh) state.pickableObjects.push(node);
    });
    scene.add(loaded.root);
    state.loadedRoots.push(loaded.root);

    if (Array.isArray(loaded.collisionBoxes) && loaded.collisionBoxes.length > 0) {
      state.collisionByTarget.set(bg.id, loaded.collisionBoxes);
      state.allCollisionBoxes.push(...loaded.collisionBoxes);
    }

    const stats = countSubtreeStats(loaded.root);
    state.bgInstances.set(bg.id, {
      id: bg.id,
      variant: bg.variant,
      interactive: false,
      cardId: null,
      placement: bg.placement,
      root: loaded.root,
    });
    state.assetReports[bg.id] = {
      status: loaded.status,
      lod: loaded.lod,
      assetId: bg.id,
      interactive: false,
      triangles: stats.triangles,
      materials: stats.materials,
      meshCount: stats.meshCount,
      collisionBoxes: loaded.collisionBoxes?.length ?? 0,
    };
    addContactDisc(bg.placement.position[0], bg.placement.position[2], 3.2, 2.7);
  }

  // 3. Load 3 interactive riverbank gear items (BK-12, including verbatim BK-03 clay-pot)
  for (const id of GEAR_IDS) {
    const spec = gearLoader.specs[id];
    const isInteractive = activeCardSet.has(id);
    const loaded = await gearLoader.load(id, {
      quality: mode,
      itemRef: { id },
    });
    if (!loaded.root) {
      if (id === 'act1-fishing-net') loaded.root = buildSimpleFishingNet(spec.placement);
      else if (id === 'act1-clay-pot') loaded.root = buildSimpleClayPot(spec.placement);
      else loaded.root = buildSimpleCarryingPole(spec.placement);
      loaded.root.name = `simple-${id}`;
    }
    registerInteractiveItem(id, spec, loaded, isInteractive);
    if (id === 'act1-fishing-net') {
      addContactDisc(spec.placement.position[0], spec.placement.position[2], 1.5, 0.55);
    } else if (id === 'act1-clay-pot') {
      addContactDisc(spec.placement.position[0] - 0.35, spec.placement.position[2] - 0.2, 1.0, 0.9);
    } else {
      addContactDisc(spec.placement.position[0], spec.placement.position[2], 1.55, 0.65);
    }
  }

  scene.updateMatrixWorld(true);
  updateHud();
  setAct1Opening('auto');
  state.ready = true;
  statusBannerEl.textContent = `Isolated Bundle E preview · mode=${mode} · focus=${focus} · ready`;
}

let rafId = null;
let lastFrameTs = performance.now();

function renderOnce() {
  if (state.disposed) return;
  renderer.render(scene, camera);
}

function animate(now) {
  if (state.disposed) return;
  rafId = requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0, (now - lastFrameTs) / 1000));
  lastFrameTs = now;
  elapsed += dt;
  updateMarkers(elapsed);
  renderer.render(scene, camera);
}

function projectWorld(x, y, z) {
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  const rect = viewport.getBoundingClientRect();
  const v = new THREE.Vector3(x, y, z);
  const distance = camera.position.distanceTo(v);
  const p = v.clone().project(camera);
  const sx = rect.left + (p.x * 0.5 + 0.5) * rect.width;
  const sy = rect.top + (-p.y * 0.5 + 0.5) * rect.height;
  const visible =
    p.z >= -1 &&
    p.z <= 1 &&
    sx >= rect.left &&
    sx <= rect.right &&
    sy >= rect.top &&
    sy <= rect.bottom;
  return { x: sx, y: sy, visible, ndcZ: p.z, distance };
}

function getTargetRecord(id) {
  return state.items.get(id) ?? state.bgInstances.get(id) ?? null;
}

function localToWorld(targetId, lx, ly, lz) {
  const rec = getTargetRecord(targetId);
  if (!rec || !rec.root) return null;
  rec.root.updateMatrixWorld(true);
  const v = new THREE.Vector3(lx, ly, lz).applyMatrix4(rec.root.matrixWorld);
  return [v.x, v.y, v.z];
}

function findScreenPointForTarget(targetId, localCandidates = null) {
  const rec = getTargetRecord(targetId);
  if (!rec || !rec.root) return null;
  rec.root.updateMatrixWorld(true);

  if (Array.isArray(localCandidates) && localCandidates.length > 0) {
    for (const [lx, ly, lz] of localCandidates) {
      const w = localToWorld(targetId, lx, ly, lz);
      const proj = projectWorld(w[0], w[1], w[2]);
      if (!proj.visible) continue;
      const diag = identifyWithDiagnostics(proj.x, proj.y, false);
      const matchesTarget = rec.interactive
        ? diag.diagnostics.hitId === targetId
        : diag.diagnostics.firstObjectRole === targetId && diag.diagnostics.hitId === null;
      if (matchesTarget) {
        return { ...proj, world: w, diagnostics: diag.diagnostics };
      }
    }
  }

  // Fallback: sample bounding-box center & mesh vertices
  const box = new THREE.Box3().setFromObject(rec.root);
  const center = box.getCenter(new THREE.Vector3());
  const samples = [center];
  const min = box.min;
  const max = box.max;
  for (const fx of [0.25, 0.5, 0.75]) {
    for (const fy of [0.3, 0.55, 0.75]) {
      for (const fz of [0.25, 0.5, 0.75]) {
        samples.push(
          new THREE.Vector3(
            min.x + (max.x - min.x) * fx,
            min.y + (max.y - min.y) * fy,
            min.z + (max.z - min.z) * fz,
          ),
        );
      }
    }
  }

  for (const pt of samples) {
    const proj = projectWorld(pt.x, pt.y, pt.z);
    if (!proj.visible) continue;
    const diag = identifyWithDiagnostics(proj.x, proj.y, false);
    const matchesTarget = rec.interactive
      ? diag.diagnostics.hitId === targetId
      : diag.diagnostics.firstObjectRole === targetId && diag.diagnostics.hitId === null;
    if (matchesTarget) {
      return { ...proj, world: [pt.x, pt.y, pt.z], diagnostics: diag.diagnostics };
    }
  }
  return null;
}

function walkCheck(targetId, localPoints, playerRadius = DEFAULT_PLAYER_RADIUS) {
  const rec = getTargetRecord(targetId);
  if (!rec) return [];
  const boxes = state.collisionByTarget.get(targetId) ?? [];
  return localPoints.map(([lx, lz]) => {
    const [wx, wz] = localToWorldXZ(lx, lz, rec.placement);
    const blockedTarget = isPointBlockedByBoxes(wx, wz, boxes, playerRadius);
    const blockedAll = isPointBlockedByBoxes(wx, wz, state.allCollisionBoxes, playerRadius);
    return {
      local: [lx, lz],
      world: [Number(wx.toFixed(4)), Number(wz.toFixed(4))],
      blocked: blockedTarget,
      blockedAll,
    };
  });
}

function disposeAll() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }

  const assetTotals = { geometries: 0, materials: 0, textures: 0, total: 0 };
  for (const root of state.loadedRoots) {
    const s = disposeBundleEAsset(root);
    assetTotals.geometries += s.geometries;
    assetTotals.materials += s.materials;
    assetTotals.textures += s.textures;
    assetTotals.total += s.total;
  }

  // Dispose remaining scene resources (reference env, markers, contact discs)
  const sceneStats = disposeBundleEAsset(scene);
  sharedRingGeo.dispose();
  badgeTex.dispose();
  contactShadowTex.dispose();

  scene.clear();
  state.loadedRoots = [];
  state.pickableObjects = [];
  state.items.clear();
  state.bgInstances.clear();
  state.allCollisionBoxes = [];
  state.collisionByTarget.clear();
  state.disposed = true;

  renderer.renderLists?.dispose?.();
  renderer.render(scene, camera);

  return {
    assetDisposed: assetTotals,
    sceneDisposed: sceneStats,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
  };
}

function getState() {
  return {
    ready: state.ready,
    disposed: state.disposed,
    mode: state.mode,
    focus: state.focus,
    activeCardIds: [...activeCardIds],
    foundIds: [...state.found],
    score: [...state.found].filter((id) => activeCardSet.has(id)).length,
    total: activeCardIds.length,
    hudScoreText: scoreEl.textContent,
    activeCardId: state.activeCardId,
    activeCardReview: state.activeCardReview,
    modalOpen: !cardModal.hidden,
    journalOpen: !journalModal.hidden,
    attributionOpen: !attributionModal.hidden,
    assets: state.assetReports,
    stats: {
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    },
  };
}

const readyPromise = loadBundleEAssets().then(() => {
  lastFrameTs = performance.now();
  rafId = requestAnimationFrame(animate);
  return getState();
});

window.__bundleEPreview = {
  ready: readyPromise,
  setCamera,
  setAct1Opening,
  setHudVisible(visible) {
    const hud = document.getElementById('hud');
    hud.style.display = visible ? '' : 'none';
    statusBannerEl.style.display = visible ? '' : 'none';
    renderOnce();
  },
  projectWorld,
  localToWorld,
  pickAt(clientX, clientY, touch = false) {
    return identifyWithDiagnostics(clientX, clientY, touch).diagnostics;
  },
  findScreenPointForTarget,
  walkCheck,
  getCollisionBoxes(id) {
    return id ? (state.collisionByTarget.get(id) ?? []) : state.allCollisionBoxes;
  },
  getState,
  getRendererStats() {
    return {
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    };
  },
  getManifests() {
    return {
      shelters: state.sheltersManifest,
      gear: state.gearManifest,
      bk03Lock: BK03_CLAY_POT_LOCK,
    };
  },
  openJournal,
  openAttribution,
  closeAllModals,
  disposeAll,
};
