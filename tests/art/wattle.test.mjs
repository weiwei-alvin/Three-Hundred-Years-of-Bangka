import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {shelterFinish} from '../../src/bundle-e/architecture.mjs';

const mesh=shed=>new T.Mesh(shelterFinish(T,shed,true),new T.MeshBasicMaterial({side:T.DoubleSide}));
function depth(o,x,y){
 const hit=new T.Raycaster(new T.Vector3(x,y,4),new T.Vector3(0,0,-1)).intersectObject(o)[0];
 return hit?.point.z;
}
test('actual wattle depth, stronger door posts, clear entrance and work bay',()=>{
 const hut=mesh(false),shed=mesh(true);
 for(const [m,lo,hi] of [[hut,.88,2.29],[shed,-1.5,1.5]]){
   const face=Array.from({length:100},(_,i)=>depth(m,lo+(hi-lo)*i/100,1.32));
   assert.ok(face.every(Number.isFinite));
   assert.ok(Math.max(...face)-Math.min(...face)>.035);
 }
 assert.ok(depth(hut,.83,1.44)>1.97);
 for(let x=-.65;x<=.65;x+=.1)for(let y=.2;y<2.08;y+=.15)assert.ok(!(depth(hut,x,y)>0));
 for(let x=-1.6;x<=1.6;x+=.1)assert.ok(depth(shed,x,1.46)<-1);
});
