import {NodeIO,getBounds} from '@gltf-transform/core';
import {dedup,prune,weld} from '@gltf-transform/functions';
import {validateBytes} from 'gltf-validator';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {mkdtempSync,readFileSync,writeFileSync,rmSync,cpSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {publish} from '../pier/build.mjs';

const {parts,...meta}=JSON.parse(readFileSync('pipeline/river/source.json'));
const io=new NodeIO(), hash=b=>createHash('sha256').update(b).digest('hex');
const anchors={reeds:[2.61,0.06,-0.62],canoe:[0,0.07,0.62],banyan:[1.28,.12,1.05]};
export async function check(id,rows,bytes,limit=12000){
 try{
   assert.equal(rows.length,1,'duplicate');
   const e=rows[0];
   for(const [key,value] of Object.entries({
     card:'act1-'+id,cost:0,texture:false,source:'pipeline/river/detail.py',period:'early 1700s (inferred)',
     rights:['commercial','adapt','web-redistribute','AI-assisted'],license:'SELF-OWNED-PROJECT/internal-v1',
     fallback:'bank() / act1-'+id,anchor:anchors[id]
   }))assert.deepEqual(e[key],value,key);
   for(const k of ['title','author','date','changes'])assert.ok(e[k]?.trim(),k);
   const {issues,info}=await validateBytes(bytes).catch(e=>{throw Error('GLB '+String(e))});
   assert.equal(issues.numErrors+issues.numWarnings,0,'GLB '+JSON.stringify(issues.messages));
   const doc=await io.readBinary(bytes),root=doc.getRoot();
   assert.ok(info.totalTriangleCount<=limit&&root.listMaterials().length===1&&!root.listTextures().length&&bytes.length<8192,'budget');
   assert.equal(root.listNodes()[0].getName(),id);
   return {doc,stats:{bounds:getBounds(root.listScenes()[0]),triangles:info.totalTriangleCount,materials:1,bytes:bytes.length,sha256:hash(bytes)}};
 }catch(e){throw Error('act1-'+id+' '+e.message+' → bank() / act1-'+id)}
}
export async function build(id){
 const entry={...meta,...parts[id],id:'act1-detail-'+id+'-v1-near'};
 const dir=mkdtempSync(tmpdir()+'/river-'),file=dir+'/raw.glb';
 try{
   execFileSync('blender',['-b','-t','2','--factory-startup','--python-exit-code','1','-P','pipeline/river/detail.py','--',id,file]);
   const raw=readFileSync(file);
   const {doc,stats:before}=await check(id,[entry],raw);
   await doc.transform(dedup(),weld(),prune());
   const bytes=await io.writeBinary(doc);
   const {stats:after}=await check(id,[entry],bytes);
   assert.deepEqual(before.bounds,after.bounds);
   const mesh=doc.getRoot().listMeshes()[0].listPrimitives()[0],pos=mesh.getAttribute('POSITION');
   const xyz=Array.from(mesh.getIndices().getArray()).flatMap(i=>pos.getElement(i,[]).map(v=>+v.toFixed(5)));
   return {entry,bytes,raw,before,after,xyz};
 }finally{rmSync(dir,{recursive:true,force:true})}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const stage=mkdtempSync('.river-stage-'),data={},files=['index.html','dist/bangka-lite.html','dist/bangka-lite.manifest.json'];
 try{
   mkdirSync(stage+'/assets/river',{recursive:true});
   assert.deepEqual(Object.keys(parts).sort(),Object.keys(anchors).sort());
   for(const id of Object.keys(parts)){
     const {entry,bytes,raw,before,after,xyz}=await build(id);
     data[id]={...entry,xyz};
     for(const [name,value] of Object.entries({'raw.glb':raw,'glb':bytes,'json':JSON.stringify({entry,before,after},null,2)})){
       const file='assets/river/'+id+'.'+name;
       writeFileSync(stage+'/'+file,value);files.push(file);
     }
     console.log(id,before,after);
   }
   const html=readFileSync('index.html','utf8'),marker=/^const riverDetails=.*;$/gm;
   assert.equal(html.match(marker)?.length,1);
   writeFileSync(stage+'/index.html',html.replace(marker,()=> 'const riverDetails='+JSON.stringify(data).replaceAll('<','\\u003c')+';'));
   for(const path of ['scripts/build-bk04.mjs','vendor'])cpSync(path,stage+'/'+path,{recursive:true});
   execFileSync(process.execPath,['scripts/build-bk04.mjs'],{cwd:stage,stdio:'inherit'});
   publish(stage,files);
 }finally{rmSync(stage,{recursive:true,force:true})}
}
