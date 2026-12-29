import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {visit, shelters, blocked} from '../../src/bundle-e/scene.mjs';
import {GEAR_SPECS} from '../../src/bundle-e/gear-module.mjs';
import {localToWorldXZ} from '../../src/bundle-e/shared.mjs';

test('both doorways, walls and full shed core',()=>{
 for(const spec of shelters.slice(0,2)){
   const check=(x,z)=>blocked(...localToWorldXZ(x,z,spec.placement));
   assert.equal(check(0,1.85),false);
   assert.equal(check(2.45,1.85),true);
   if(spec.openInterior)for(let x=-16;x<=16;x++)for(let z=-10;z<=18;z++)assert.equal(check(x/10,z/10),false);
 }
});

test('turn around, share background downloads, cancel during decode and release once',async t=>{
 const paths=[],pending=[];
 t.mock.method(globalThis,'fetch',async (path,opts)=>{
   assert.equal(opts.mode,'same-origin');
   paths.push(path);
   return new Response(readFileSync(path));
 });
 let decoded=0,freed=0;
 const GLTFLoader={parseAsync:()=>new Promise(resolve=>pending.push(()=>{
   const scene=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());
   scene.geometry.addEventListener('dispose',()=>freed++);
   decoded++;
   resolve({scene});
 }))};
 const camera=new THREE.PerspectiveCamera(85,3,.05,100);
 camera.position.set(0,2,8);
 const scene=new THREE.Scene();
 const items=[...shelters.filter(s=>s.interactive),...Object.values(GEAR_SPECS)].map(s=>({id:s.cardId,parts:[]}));
 const backgrounds=new Map(shelters.slice(2).map(s=>[s.id,[]]));
 const bank=visit({THREE,GLTFLoader,scene,items,backgrounds,swap(){}});
 const turn=async yaw=>{
   camera.rotation.y=yaw;
   camera.updateMatrixWorld();
   bank.update(camera,844,1);
   await new Promise(r=>setImmediate(r));
 };
 await turn(Math.PI);
 assert.equal(pending.length,4);
 pending.splice(0).forEach(f=>f());
 await new Promise(r=>setImmediate(r));
 assert.equal(scene.children.length,4);
 for(const m of scene.children)assert.equal(m.userData.item,null);
 await turn(0);
 assert.equal(pending.length,5);
 assert.equal(paths.length,5);
 // Walking past the hut pivot must not cancel its pending near view.
 camera.position.set(-12.4,1.78,-.4);
 await turn(0);
 assert.equal(paths.length,5);
 pending.shift()();
 await new Promise(r=>setImmediate(r));
 assert.equal(scene.children[0]?.userData.cardId,"act1-thatched-hut");
 bank.dispose();
 pending.splice(0).forEach(f=>f());
 await new Promise(r=>setImmediate(r));
 assert.equal(decoded,9);
 assert.equal(freed,decoded);
 assert.equal(scene.children.length,0);
});
