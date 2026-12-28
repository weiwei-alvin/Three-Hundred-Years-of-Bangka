import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {build,check,source} from '../../pipeline/pier/build.mjs';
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
const cases=[
 ['cost',{cost:1}],['license',{license:'unknown'}],['license',{license:'CC BY-NC'}],
 ['author',{author:''}],['texture',{texture:false}],['period',{period:'1900'}],
 ['id',{id:''}],['duplicate',null],['GLB',null],['fallback',{fallback:''}],['budget',null]
];
const approved=readFileSync(join(dir,'high.glb'));
for(const [key,patch] of cases){
 const entries=[{...source,...patch}];
 if(key==='duplicate')entries.push(source);
 const bytes=key==='GLB'?Buffer.from('bad'):approved;
 await assert.rejects(check(entries,bytes,key==='budget'?1:12000),new RegExp(key));
 assert.deepEqual(readFileSync(join(dir,'high.glb')),approved);
 console.log('rejected',key,source.id,'→',source.fallback);
}
