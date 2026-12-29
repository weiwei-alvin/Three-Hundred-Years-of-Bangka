import {
  CHARACTER_SPECS,
  createCharacterAnimator,
  createCharactersLoader,
  disposeCharacterAsset,
} from '../../src/characters/characters-module.mjs';

const THREE = window.THREE;
const GLTFLoaderCtor = window.FerryGLTF?.GLTFLoader;

const params = new URLSearchParams(window.location.search);
const rawMode = (params.get('mode') || 'high').toLowerCase();
const mode = rawMode === 'low' ? 'low' : rawMode === 'static' ? 'static' : 'high';
const loadQuality = mode === 'low' ? 'low' : 'high';

const viewport = document.getElementById('viewport');
const modeTag = document.getElementById('mode-tag');
const scoreEl = document.getElementById('score');
const cardModal = document.getElementById('card-modal');
const cardTitle = document.getElementById('card-title');
const cardClose = document.getElementById('card-close');

modeTag.textContent = `mode=${mode} · 1.70 m scale bar`;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0xcde0d8, 1);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xe6ecdf, 0.015);

const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
let width = window.innerWidth || 1280;
let height = window.innerHeight || 720;

function fitSize() {
  width = Math.max(1, window.innerWidth || 1280);
  height = Math.max(1, window.innerHeight || 720);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
window.addEventListener('resize', fitSize);
fitSize();

// Warm daylight + subtle front fill matching project art direction
const hemi = new THREE.HemisphereLight(0xfff6e0, 0x9c8266, 1.45);
const sun = new THREE.DirectionalLight(0xffe1a8, 1.65);
sun.position.set(5, 9, 6);
const rim = new THREE.DirectionalLight(0xd7e8ee, 0.7);
rim.position.set(-6, 5, -5);
scene.add(hemi, sun, rim);

// Ground plane with subtle grid
const groundMat = new THREE.MeshLambertMaterial({ color: 0xc8b896 });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.userData = { interactive: false, item: null, ignorePick: true };
scene.add(ground);

const grid = new THREE.GridHelper(16, 16, 0x7d6b52, 0xb0a082);
grid.position.y = 0.002;
scene.add(grid);

// 1.70 m reference scale pillar on the far left
const scalePillar = new THREE.Mesh(
  new THREE.BoxGeometry(0.14, 1.7, 0.14),
  new THREE.MeshLambertMaterial({ color: 0x8d4a32 }),
);
scalePillar.position.set(-3.1, 0.85, 0);
scalePillar.userData = { interactive: false, item: null, ignorePick: true };
scene.add(scalePillar);

const scaleCap = new THREE.Mesh(
  new THREE.BoxGeometry(0.28, 0.04, 0.28),
  new THREE.MeshLambertMaterial({ color: 0xffe08a }),
);
scaleCap.position.set(-3.1, 1.72, 0);
scene.add(scaleCap);

// Soft ground contact shadow discs
function createContactTex() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  g.addColorStop(0, 'rgba(30,22,12,0.34)');
  g.addColorStop(1, 'rgba(30,22,12,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const shadowTex = createContactTex();

// Mock vocabulary card target placed directly BEHIND the porter to prove non-occlusion raycasting
const behindTarget = new THREE.Mesh(
  new THREE.BoxGeometry(0.95, 1.35, 0.25),
  new THREE.MeshLambertMaterial({ color: 0xd98a2b }),
);
behindTarget.position.set(-1.75, 0.85, -1.65);
behindTarget.name = 'mock-vocab-target';
behindTarget.userData = { item: { id: 'mock-behind-porter', label: '模擬詞卡目標（挑夫後方）' }, interactive: true };
scene.add(behindTarget);
const pickableObjects = [behindTarget];

const lineupPositions = {
  porter: { position: [-1.75, 0, 0], rotY: 0.25 },
  fisherman: { position: [-0.45, 0, 0], rotY: -0.15 },
  pilgrim: { position: [0.85, 0, 0], rotY: 0.12 },
  merchant: { position: [2.15, 0, 0], rotY: -0.25 },
};

const loader = createCharactersLoader({
  THREE,
  GLTFLoader: GLTFLoaderCtor,
  quality: loadQuality,
  baseUrl: '../..',
});

const loaded = {};
const animators = [];
const found = new Set();
let disposed = false;

function renderOnce() {
  renderer.render(scene, camera);
}

function setCamera(pos, lookAt, fov = 42) {
  camera.fov = fov;
  camera.position.set(pos[0], pos[1], pos[2]);
  camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  renderOnce();
}

function projectWorld(x, y, z) {
  const v = new THREE.Vector3(x, y, z).project(camera);
  return {
    x: (v.x * 0.5 + 0.5) * width,
    y: (-v.y * 0.5 + 0.5) * height,
    visible: v.z >= -1 && v.z <= 1,
  };
}

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function identifyAt(clientX, clientY) {
  ndc.set((clientX / width) * 2 - 1, -(clientY / height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  // Characters are intentionally EXCLUDED from pickableObjects (and tagged ignorePick=true)
  const hits = raycaster.intersectObjects(pickableObjects, false);
  const first = hits[0];
  if (!first || first.object.userData?.interactive !== true) return null;
  return first.object.userData.item;
}

viewport.addEventListener('click', (e) => {
  const item = identifyAt(e.clientX, e.clientY);
  if (!item) return;
  found.add(item.id);
  scoreEl.textContent = `${found.size}/1`;
  cardTitle.textContent = `${item.label}（點擊成功穿透人物）`;
  cardModal.hidden = false;
});
cardClose.addEventListener('click', () => { cardModal.hidden = true; });

function sampleTorsoQuat(key) {
  const root = loaded[key]?.root;
  if (!root) return null;
  let q = null;
  root.traverse((n) => {
    if (n.name === 'torso') {
      q = [n.quaternion.x, n.quaternion.y, n.quaternion.z, n.quaternion.w];
    }
  });
  return q;
}

function getStats() {
  return {
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
  };
}

function disposeAll() {
  if (disposed) return getStats();
  disposed = true;
  loader.cancelAll();
  for (const a of animators) a.dispose();
  animators.length = 0;
  for (const entry of Object.values(loaded)) {
    disposeCharacterAsset(entry.root);
  }
  disposeCharacterAsset(scene);
  shadowTex.dispose();
  renderer.renderLists?.dispose?.();
  renderer.info.reset?.();
  return {
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    drawCalls: 0,
  };
}

async function init() {
  const report = {};
  for (const key of ['porter', 'fisherman', 'pilgrim', 'merchant']) {
    const res = await loader.load(key, {
      placement: lineupPositions[key],
      quality: loadQuality,
    });
    if (res.status !== 'ready') throw new Error(`Failed to load ${key}: ${res.reason}`);
    scene.add(res.root);
    loaded[key] = res;

    // Contact shadow disc
    const disc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.9),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(lineupPositions[key].position[0], 0.004, lineupPositions[key].position[2]);
    scene.add(disc);

    const anim = createCharacterAnimator({
      THREE,
      root: res.root,
      animations: res.animations,
      clipName: 'idle',
      reducedMotion: mode === 'static',
    });
    animators.push(anim);

    let tris = 0;
    const mats = new Set();
    res.root.traverse((n) => {
      if (!n.isMesh) return;
      if (n.geometry?.index) tris += Math.floor(n.geometry.index.count / 3);
      for (const m of [].concat(n.material || [])) mats.add(m);
    });
    report[key] = {
      assetId: res.assetId,
      triangles: tris,
      materials: mats.size,
      interactive: res.interactive,
      cardId: res.cardId,
      ignorePick: res.ignorePick,
      animationActive: anim.active,
      rootPos: [res.root.position.x, res.root.position.y, res.root.position.z],
    };
  }

  // Default wide lineup view showing 1.70m pillar + all 4 Qing characters + behind target
  setCamera([0.1, 1.55, 6.2], [-0.15, 0.95, 0], 42);

  window.__bk38Preview = {
    ready: { mode, characters: report, stats: getStats() },
    setCamera,
    projectWorld,
    identifyAt,
    stepAnimation(dtSec) {
      for (const a of animators) a.update(dtSec);
      scene.updateMatrixWorld(true);
      renderOnce();
    },
    sampleTorsoQuat,
    getRootPos(key) {
      const p = loaded[key]?.root?.position;
      return p ? [p.x, p.y, p.z] : null;
    },
    getScoreText() { return scoreEl.textContent; },
    isModalOpen() { return !cardModal.hidden; },
    closeModal() { cardModal.hidden = true; },
    getStats,
    disposeAll,
    lineupPositions,
    CHARACTER_SPECS,
  };
}

init().catch((err) => {
  console.error('BK-38 preview init failed:', err);
  modeTag.textContent = `ERROR: ${err.message}`;
});
