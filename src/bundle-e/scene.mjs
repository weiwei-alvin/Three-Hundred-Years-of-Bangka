import {createBundleELoader as gearLoader, GEAR_SPECS} from './gear-module.mjs';
import {createBundleELoader as sheltersLoader, SHELTER_SPECS} from './shelters-module.mjs';
import {disposeBundleEAsset, selectBundleELod, getBundleEAttributions} from './shared.mjs';
import {shelters} from './simple.mjs';
export * from './simple.mjs';

export const credits = getBundleEAttributions();

// Each slot has exactly one visible, pickable representation. Keep the baked
// fallback (and its ground shadow) owned by the act, never by the GLB loader.
export function visit({THREE, GLTFLoader, scene, items, backgrounds, swap}) {
  const options = {THREE, GLTFLoader, timeoutMs:12000};
  const buildings = sheltersLoader(options);
  const gear = gearLoader(options);
  const slots = [...shelters,...Object.values(GEAR_SPECS)].map(spec => {
    const item = items.find(i => i.id === spec.cardId);
    const base = SHELTER_SPECS[spec.variantCardId] || spec;
    return {
      item, spec, loader:GEAR_SPECS[spec.cardId]?gear:buildings, parts:item?.parts || backgrounds.get(spec.id),
      metres:base.projectedMetres, position:new THREE.Vector3(...spec.placement.position),
      meshes:[], level:0
    };
  });

  function clear(slot) {
    if (!slot.root) return;
    swap(slot.meshes,slot.parts);
    disposeBundleEAsset(slot.root);
    slot.root = null;
    slot.meshes = [];
  }

  async function switchTo(slot,level) {
    slot.level = level;
    slot.request?.abort();
    if (!level) return clear(slot);
    const request = slot.request = new AbortController();
    const params = {quality:level===2?'high':'low',signal:request.signal,itemRef:slot.item};
    const result = await (slot.item
      ? slot.loader.load(slot.spec.cardId,params)
      : slot.loader.loadBackground(slot.spec.id,params));
    if (request.signal.aborted) return result.dispose?.();
    clear(slot);
    if (result.status !== 'ready') return;
    slot.root = result.root;
    scene.add(slot.root);
    slot.root.updateMatrixWorld(true);
    slot.root.traverse(o => { if (o.isMesh) slot.meshes.push(o); });
    swap(slot.parts,slot.meshes);
  }

  const point = new THREE.Vector3();
  return {
    update(camera,height,cap) {
      const focal = height*camera.projectionMatrix.elements[5]/2;
      for (const slot of slots) {
        const depth = -point.copy(slot.position).applyMatrix4(camera.matrixWorldInverse).z;
        slot.lod = selectBundleELod(depth>0 ? slot.metres*focal/depth : 0,slot.lod);
        const level = Math.min(cap,slot.lod,slot.item?2:1);
        if (level !== slot.level) switchTo(slot,level);
      }
    },
    dispose() {
      buildings.cancelAll();
      gear.cancelAll();
      for (const slot of slots) {
        slot.request?.abort();
        clear(slot);
      }
    }
  };
}
