import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,existsSync,renameSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {build,check,source,publish} from '../../pipeline/pier/build.mjs';
const dir=mkdtempSync(join(tmpdir(),'pier-'));
const first=await build(dir);
const second=await build(dir);
assert.deepEqual(first,second);
assert.ok(first.high.triangles>first.low.triangles);
for(const key of ['high','low']){
 assert.deepEqual(first[key].anchor,[0,.21,-4]);
 assert.ok(first[key].triangles<=12000);
 assert.ok(first[key].materials<=3);
 assert.deepEqual(readFileSync(join(dir,key+'.glb')),readFileSync('assets/pier/'+key+'.glb'));
}
console.log('identical rebuilds',first);

// Public API diagnostics must come from the implementation itself.
for(const [items,bytes,key] of [
 [[source,source],readFileSync(join(dir,'high.glb')),'duplicate'],
 [[source],Buffer.from('bad'),'GLB']
]){
 await assert.rejects(check(items,bytes),error=>{
   console.log(error.message);
   return [source.id,key,source.fallback].every(text=>error.message.includes(text));
 });
}
// Fail the third replacement after one overwrite and one new file.
const prior=process.cwd();
try{
 process.chdir(dir);
 mkdirSync('stage');
 for(const file of ['high.glb','new','low.glb'])writeFileSync('stage/'+file,'candidate');
 assert.throws(()=>publish('stage',['high.glb','new','low.glb'],(from,to)=>{
   if(to==='low.glb')throw Error('simulated write failure');
   renameSync(from,to);
 }),/simulated write failure/);
 assert.ok(!existsSync('new'));
 for(const name of ['high.glb','low.glb'])assert.deepEqual(readFileSync(name),readFileSync(join(prior,'assets/pier',name)));
 console.log('third replacement failed, overwrite and addition rolled back');
}finally{process.chdir(prior);rmSync(dir,{recursive:true,force:true})}
await import('./publication.mjs');
