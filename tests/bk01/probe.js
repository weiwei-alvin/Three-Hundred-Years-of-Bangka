// Inserted by the test server inside the game closure. No game state setters.
const bk01Frames = [];
const bk01Limits = { full: 0.30, center: 0.10 };
function bk01Record(now, dt) {
  const { memory, render: stats } = render.info || {};
  bk01Frames.push({ now, ms: dt * 1000, act, elapsed, night, width, height, scale,
    engine: screenCanvas.dataset.engine, draw: stats && { ...stats }, resources: memory && { ...memory },
    trackedResources: resources.length, geometryCache: cache.size, backingWidth: screenCanvas.width,
    backingHeight: screenCanvas.height });
}

function bk01Point(v) {
  const p = v.clone().project(camera);
  return [(p.x + 1) * width / 2, (1 - p.y) * height / 2, p.z];
}

function bk01Target(id) {
  const it = items.find(item => item.id === id);
  const badge = bk01Point(it.badge.position);
  const candidates = [];
  const add = ([x, y, z]) => {
    if (!(z >= -1 && z <= 1)) return;
    x = Math.round(x); y = Math.round(y);
    if (document.elementFromPoint(x, y) === view) candidates.push([x, y]);
  };
  for (const radius of [0, 9, 16, 25, 37, 54, 78, 112]) {
    for (let i = 0; i < (radius ? 12 : 1); i++) {
      const angle = i * Math.PI / 6;
      add([badge[0] + radius * Math.cos(angle), badge[1] + radius * Math.sin(angle), badge[2]]);
    }
  }
  // A large landmark can be clickable well away from its badge or ground ring.
  for (const mesh of it.parts) {
    const pos = mesh.geometry.getAttribute('position');
    const stride = Math.max(3, Math.floor(pos.count / 180) * 3);
    for (let i = 0; i < pos.count; i += stride) {
      add(bk01Point(V().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)));
    }
  }
  const hit = candidates.find(([x, y]) => identify(x, y)?.id === id);
  return { hit: hit || null, badge, anchor: it.world.toArray(), camera: camera.position.toArray(), look, pitch };
}

function bk01Mask(kind) {
  const item = items.find(i => i.id === (act === 1 ? 'act1-banyan' : 'act2-incense-pouch'));
  if (!item || (act !== 1 && kind === 'near')) throw new Error(`Invalid mask ${act}/${kind}`);
  const maskCamera = camera.clone();
  if (kind === 'near') {
    maskCamera.position.set(-5.7, 7.8, 4.3);
    maskCamera.lookAt(-5.7, 7.8, 1.1);
  }
  maskCamera.updateMatrixWorld(true);
  const maskScene = new T.Scene();
  const white = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide });
  const black = new T.MeshBasicMaterial({ color: 0, side: T.DoubleSide });
  const geometry = new Set(item.parts);
  const parts = kind === 'visible' ? objects : item.parts;
  for (const mesh of parts) {
    const copy = new T.Mesh(mesh.geometry, geometry.has(mesh) ? white : black);
    copy.matrixAutoUpdate = false;
    copy.matrix.copy(mesh.matrixWorld);
    maskScene.add(copy);
  }
  const target = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  target.setSize(width, height);
  target.setClearColor(0, 1);
  try {
    target.render(maskScene, maskCamera);
    return { png: target.domElement.toDataURL(), camera: maskCamera.position.toArray(),
      quaternion: maskCamera.quaternion.toArray(), fov: maskCamera.fov, near: maskCamera.near,
      meshes: item.parts.length, anchor: bk01Point(item.world), limits: bk01Limits };
  } finally {
    target.dispose(); target.forceContextLoss(); white.dispose(); black.dispose();
  }
}

window.bk01 = Object.freeze({
  state: () => ({ act, elapsed, night, lock, moved, ended, engine: screenCanvas.dataset.engine,
    camera: camera.position.toArray(), look, pitch, fov: camera.fov, width, height, scale,
    count: count(), hud: Object.fromEntries(['#era', '.tools', '#stick', '#tip', '#next'].map(selector => {
      const node = $(selector);
      const rect = node.getBoundingClientRect();
      return [selector, { rect: rect.toJSON(), visible: !!rect.width && +getComputedStyle(node).opacity >= .5 }];
    })) }),
  readyToPoint: () => !lock && overlay.hidden && camera.rotation.x === pitch && camera.rotation.y === look,
  target: bk01Target,
  mask: bk01Mask,
  frames: () => bk01Frames.slice(),
  source: () => JSON.parse(JSON.stringify({ ...DATA, corrections })),
  walkable: (x, z) => allowed(x, z),
  gpu: () => {
    const gl = render.getContext?.();
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null;
  }
});
