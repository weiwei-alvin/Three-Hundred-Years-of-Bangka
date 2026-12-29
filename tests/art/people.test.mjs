import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';

test('four acts reserve only non-scoring slots and have no unreleased model URL',()=>{
 const manifest=JSON.parse(readFileSync('assets/people/manifest.json','utf8'));
 assert.deepEqual([...new Set(manifest.slots.map(s=>s.act))],[1,2,3,4]);
 assert.deepEqual([...new Set(manifest.slots.map(s=>s.role))].sort(),['fisher','merchant','pilgrim','porter']);
 assert.equal(new Set(manifest.slots.map(s=>s.id)).size,manifest.slots.length);
 for(const slot of manifest.slots){
   assert.equal(slot.position[1],0);
   assert.equal(slot.interactive,false);
   assert.equal(slot.cardId,null);
   assert.equal(slot.asset,null);
 }
});

test('a resident yields to a target, cannot be picked and detaches on abort, even if late',async()=>{
 const {castForAct}=await import('../../src/bk38/people.mjs');
 const scene=new THREE.Scene(),abort=new AbortController();
 const manifest=JSON.parse(readFileSync('assets/people/manifest.json','utf8'));
 const {slots,mount,update}=castForAct({THREE,scene,act:2,manifest,signal:abort.signal});
 assert.deepEqual(slots.map(s=>s.id),['court-pilgrim']);
 const [x,,z]=slots[0].position;
 const fixture=()=>new THREE.Mesh(new THREE.BoxGeometry(.5,1.7,.4).translate(0,.85,0),new THREE.MeshBasicMaterial());
 const person=fixture();
 let freed=0;
 person.geometry.addEventListener('dispose',()=>freed++);
 assert.ok(mount(slots[0].id,person));
 const camera=new THREE.PerspectiveCamera();
 camera.position.set(x,1,z+6);
 const target={world:new THREE.Vector3(x,1,z-3),badge:{position:new THREE.Vector3(x,2,z-3)}};
 update(camera,[target]);
 assert.equal(scene.children[0].visible,false);
 camera.position.x+=7;
 update(camera,[target]);
 assert.ok(scene.children[0].visible);
 scene.updateMatrixWorld(true);
 assert.deepEqual(new THREE.Raycaster(new THREE.Vector3(x,1,z+6),new THREE.Vector3(0,0,-1)).intersectObjects(scene.children),[]);
 abort.abort();
 assert.equal(freed,1);
 assert.equal(scene.children.length,0);
 const late=fixture();
 late.material.addEventListener('dispose',()=>freed++);
 assert.equal(mount(slots[0].id,late),false);
 assert.equal(freed,2);
});
