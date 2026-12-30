// agy supplies a fresh, unparented, static scene per placement. No game
// objects, renderer state or scoring functions are exposed to the provider.
import {disposeBundleEAsset} from '../bundle-e/shared.mjs';

export function castForAct({THREE,scene,act,manifest,signal}){
  const slots=manifest.slots.filter(s=>s.act===act&&!s.interactive&&s.cardId===null);
  const mounted=new Map();
  const line=new THREE.Line3(),nearest=new THREE.Vector3();
  function mount(id,root){
    const slot=slots.find(s=>s.id===id);
    if(!root?.isObject3D||root.parent)return false;
    if(!slot||signal.aborted||mounted.has(id)){
      disposeBundleEAsset(root);
      return false;
    }
    const bounds=new THREE.Box3().setFromObject(root);
    const allowed=new THREE.Box3(new THREE.Vector3(-.95,-.02,-.55),new THREE.Vector3(.95,2.1,.55));
    if(bounds.isEmpty()||!allowed.containsBox(bounds)){
      disposeBundleEAsset(root);
      return false;
    }
    const group=new THREE.Group();
    group.name=slot.id;
    group.position.fromArray(slot.position);
    group.rotation.y=slot.yaw;
    group.add(root);
    group.traverse(o=>{
      o.userData={interactive:false,cardId:null};
      o.raycast=()=>{};
    });
    group.visible=false;
    scene.add(group);
    const sphere=new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere());
    sphere.radius+=.3;
    mounted.set(id,{group,sphere});
    return true;
  }
  function update(camera,items){
    for(const {group,sphere} of mounted.values()){
      const intersects=point=>sphere.containsPoint(line.set(camera.position,point).closestPointToPoint(sphere.center,true,nearest));
      group.visible=!sphere.containsPoint(camera.position)&&!items.some(i=>intersects(i.world)||intersects(i.badge.position));
    }
  }
  signal.addEventListener('abort',()=>{
    for(const {group} of mounted.values())disposeBundleEAsset(group);
    mounted.clear();
  },{once:true});
  return {slots,mount,update};
}
