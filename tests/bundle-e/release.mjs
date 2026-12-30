import {NodeIO,getBounds} from '@gltf-transform/core';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {SHELTER_SPECS} from '../../src/bundle-e/shelters-module.mjs';
import {GEAR_SPECS,BK03_CLAY_POT_LOCK} from '../../src/bundle-e/gear-module.mjs';
import {credits} from '../../src/bundle-e/scene.mjs';

const io=new NodeIO();
const paths=new Set();
const totals={low:0,high:0};
for(const folder of ['shelters','gear']){
 const manifest=JSON.parse(readFileSync('assets/'+folder+'/manifest.json'));
 for(const row of Object.values(manifest.variants||manifest.assets)){
   const spec=(SHELTER_SPECS[row.card]||GEAR_SPECS[row.card]);
   const credit=credits.find(c=>c.asset_id===spec.assetId);
   assert.equal(credit.acquisition_cost_twd,0);
   assert.ok(Object.values(credit.b2_clauses).every(v=>v===true));
   for(const tier of ['low','high']){
     const path=spec.glb[tier],bytes=readFileSync(path);
     const hash=createHash('sha256').update(bytes).digest('hex');
     const meta=row[tier]||BK03_CLAY_POT_LOCK;
     assert.equal(hash,meta.sha256,path);
     if(spec.immutableLock){
       assert.equal(path,row.glb_path);
       assert.equal(hash,row.sha256);
       assert.equal(hash,credit.delivery.sha256);
     }
     totals[tier]+=bytes.length;
     paths.add(path);
     const doc=await io.readBinary(bytes);
     const root=doc.getRoot();
     const {min,max}=getBounds(root.listScenes()[0]);
     assert.ok(Math.abs(min[1])<.001);
     const triangles=root.listMeshes().flatMap(m=>m.listPrimitives()).reduce((n,p)=>n+(p.getIndices()||p.getAttribute('POSITION')).getCount()/3,0);
     assert.equal(triangles,meta.triangles);
     assert.ok(root.listMaterials().length<=3&&triangles<=12000);
     console.log(path,hash,triangles,min,max);
   }
 }
}
assert.equal(paths.size,9);
console.log('E unique bytes per tier',totals);
