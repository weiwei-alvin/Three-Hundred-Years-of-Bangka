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

test('clay under eaves and at ground is darker than the exposed wall',()=>{
 const wall=mesh(false);
 const light=y=>{
   const hit=new T.Raycaster(new T.Vector3(1.07,y,2.28),new T.Vector3(0,0,-1)).intersectObject(wall)[0];
   const {a,b,c}=hit.face,{position,color}=wall.geometry.attributes;
   const xyz=i=>new T.Vector3().fromBufferAttribute(position,i);
   const w=T.Triangle.getBarycoord(hit.point,xyz(a),xyz(b),xyz(c),new T.Vector3());
   return w.x*color.getX(a)+w.y*color.getX(b)+w.z*color.getX(c);
 };
 const mid=light(1.25);
 assert.ok(light(2.02)<.58*mid&&light(.04)<.65*mid);
});

test('deep irregular thatch along both slopes leaves headroom above the path',()=>{
 for(const detail of [true,false]){
   const a=shelterFinish(T,false,detail).attributes.position;
   for(const s of [-1,1]){
     const ends=new Set();
     let lowest=Infinity,highest=0;
     for(let i=0;i<a.count;i++){
       if(a.getZ(i)*s<2.51)continue;
       const y=a.getY(i);
       if(Math.abs(a.getX(i))<=.66)assert.ok(y>=2.08);
       if(y<2.24)ends.add(Math.round(y*100));
       lowest=Math.min(lowest,y);highest=Math.max(highest,y);
     }
     assert.ok(ends.size>=9&&highest-lowest>.38,'broken drip line and visible roof thickness');
   }
 }
});

test('plaster mottling is repeatable with fine variation and no dominant stripe direction',async()=>{
 const {plasterGrain}=await import('../../src/bundle-e/architecture.mjs');
 const a=plasterGrain();
 assert.deepEqual(a,plasterGrain());
 let x=0,y=0;
 for(let j=1;j<256;j++)for(let i=1;i<256;i++){
   const k=j*256+i;
   x+=Math.abs(a[k]-a[k-1]);y+=Math.abs(a[k]-a[k-256]);
 }
 assert.ok(x/y>.8&&x/y<1.2);
 assert.ok(new Set(a).size>40&&Math.min(...a)>145);
});
