// Inserted by the BK-02 test server inside the game closure, in memory only.
// Read-only: no setters for score, camera, look or scene. All play goes through website input.
function bk02Vec(v) { return v.toArray().map(n => Math.round(n * 1e4) / 1e4) }
function bk02Ferry() { return items.find(i => i.id === 'act1-ferry') }
function bk02Screen(v) {
  const p = v.clone().project(camera);
  return { x: (p.x + 1) * width / 2, y: (1 - p.y) * height / 2, z: p.z };
}
function bk02Binding() {
  const it = bk02Ferry();
  if (!it) return null;
  scene.updateMatrixWorld(true);
  const hit = it.parts.find(m => !m.visible);
  const looks = Object.fromEntries(Object.entries(ferryLooks).map(([k, g]) => [k, {
    visible: g.visible,
    meshes: g.children.filter(m => m.isMesh).length,
    pickable: g.children.filter(m => m.isMesh).every(m => objects.includes(m))
  }]));
  return {
    id: it.id, look: ferryLook, items: items.filter(i => i.id === 'act1-ferry').length,
    loc: bk02Vec(it.loc), world: bk02Vec(it.world), radius: it.r,
    ring: bk02Vec(it.ring.position), ringVisible: it.ring.visible,
    badge: bk02Vec(it.badge.position), badgeVisible: it.badge.visible,
    badgeOwner: it.badge.userData.item === it,
    hit: hit && { center: bk02Vec(hit.position), size: bk02Vec(hit.scale), visible: hit.visible,
      owner: hit.userData.item === it, pickable: objects.includes(hit) },
    parts: it.parts.length, looks, lane: { ...pier }
  };
}
// Walkable positions on land from which every sight line to the ferry (badge, ring and pier deck)
// is blocked by something that is not the ferry. The test then walks there with the keyboard.
function bk02Hidden(eye) {
  const it = bk02Ferry(), r = new T.Raycaster();
  const targets = [it.badge.position.clone(), it.world.clone()];
  for (let z = -2.2; z >= -14.4; z -= .6) for (const x of [-1.3, 0, 1.3]) for (const y of [.14, .9]) targets.push(V(x, y, z));
  let blocker = null, nearest = Infinity;
  const hidden = targets.every(t => {
    const dir = t.clone().sub(eye), dist = dir.length();
    r.set(eye, dir.normalize());
    const first = r.intersectObjects(objects, false)[0];
    if (!first || first.distance > dist - .5 || first.object.userData.item === it) return false;
    if (first.distance < nearest) { nearest = first.distance; blocker = first.object.userData.item?.id || 'scenery' }
    return true;
  });
  return hidden ? { blocker, nearest } : null;
}
function bk02BlockedSpots(cx, cz, radius = 20) {
  const out = [];
  for (let x = Math.round(cx) - radius; x <= cx + radius; x += 1) for (let z = -1; z <= 22; z += 1) {
    if (Math.hypot(x - cx, z - cz) > radius || !allowed(x, z)) continue;
    const h = bk02Hidden(V(x, 2.15, z));
    if (h) out.push({ x, z, ...h });
  }
  return out;
}
window.bk02 = Object.freeze({
  state: () => ({ act, lock, ended, moved, look, pitch, camera: bk02Vec(camera.position), width, height,
    overlay: !overlay.hidden, score: $('#score').textContent, found: [...found] }),
  ready: () => !lock && overlay.hidden && camera.rotation.x === pitch && camera.rotation.y === look,
  binding: bk02Binding,
  screen: (x, y, z) => bk02Screen(V(x, y, z)),
  badgeScreen: () => bk02Screen(bk02Ferry().badge.position),
  pick: (x, y) => identify(x, y)?.id || null,
  walkable: (x, z) => allowed(x, z),
  blockedSpots: bk02BlockedSpots,
  hiddenHere: () => bk02Hidden(camera.position.clone()),
  draws: () => render.info?.render ? { ...render.info.render } : null
});
