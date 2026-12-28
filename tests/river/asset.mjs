import {build,check} from '../../pipeline/river/build.mjs';
import {NodeIO} from '@gltf-transform/core';
import assert from 'node:assert/strict';
const id=process.argv[2]||'banyan';
const a=await build(id), b=await build(id);
assert.deepEqual(a,b);
const {entry,bytes}=a;
console.log(entry,(await new NodeIO().readBinary(bytes)).getRoot().listMeshes().length);
for(const [key,value] of Object.entries({cost:2,license:'?',rights:'NC',author:'',texture:true,period:'1908',card:'',duplicate:true,glb:true,fallback:'',budget:true})){
 const input=[{...entry,...{[key]:value}}];
 if(key==='duplicate')input.push(entry);
 await assert.rejects(check(id,input,key==='glb'?new Uint8Array(10):bytes,key==='budget'?1:12000),e=>{
   console.log(key,e.message);return e.message.includes(id)&&e.message.includes('bank()');
 });
}
