import {NodeIO,getBounds} from '@gltf-transform/core';
import {dedup,prune,simplify,weld,normals} from '@gltf-transform/functions';
import {MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';
import {validateBytes} from 'gltf-validator';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

export const source=JSON.parse(readFileSync('pipeline/pier/source.json'));
const io=new NodeIO();
const hash=data=>createHash('sha256').update(data).digest('hex');
const anchor=[0,.21,-4];
async function validate(bytes){
 const {issues,info}=await validateBytes(bytes).catch(error=>{throw Error('GLB '+error)});
 assert.equal(issues.numErrors+issues.numWarnings,0,'GLB '+JSON.stringify(issues.messages));
 return info;
}
export async function check(entries,bytes,limit=12000){
 assert.equal(entries.length,1,'duplicate or missing id');
 const [item]=entries;
 const fail=key=>{throw Error('act1-structure-pier-v1 '+key+' → bank() / act1-ferry')};
 for(const [key,value] of Object.entries({
   id:'act1-structure-pier-v1',card:'act1-ferry',cost:0,license:'SELF-OWNED-PROJECT/internal-v1',
   texture:true,period:'early 1700s (inferred)',fallback:'bank() / act1-ferry',source:'pipeline/pier/pier.py'
 }))if(item[key]!==value)fail(key);
 for(const key of ['author','title','history','date','changes'])if(!item[key]?.trim())fail(key);
 assert.deepEqual(item.rights,['commercial','adapt','web-redistribute','AI-assisted']);
 assert.deepEqual(item.anchor,anchor);
 assert.deepEqual(item.collision,[-1.13,1.13,-14.37,-2.58]);
 const info=await validate(bytes);
 const root=(await io.readBinary(bytes)).getRoot(),scene=root.listScenes()[0];
 const materials=root.listMaterials().map(m=>[m.getName(),m.getRoughnessFactor()]);
 const bounds=getBounds(scene);
 const dims=bounds.max.map((v,i)=>v-bounds.min[i]);
 [2.96,1.456,12.74].forEach((v,i)=>assert.ok(Math.abs(dims[i]/v-1)<.05,'bounds'));
 assert.deepEqual(root.listNodes().find(n=>n.getName()==='act1-ferry-anchor')?.getTranslation(),anchor);
 assert.ok(root.listNodes().some(n=>n.getName()==='act1-ferry'&&n.getMesh()));
 if(info.totalTriangleCount>limit||materials.length>3||bytes.length>4000000||
   root.listTextures().some(t=>Math.max(...t.getSize())>1024))fail('budget');
 assert.equal(root.listTextures().length,1);
 return {bounds,anchor,triangles:info.totalTriangleCount,materials:materials.length,pbr:materials,bytes:bytes.length,sha256:hash(bytes)};
}

// An original, periodic sRGB grain. Roughness stays linear on each material.
async function grain(){
 const pixels=Buffer.alloc(256*128*3);
 for(let y=0;y<128;y++)for(let x=0;x<256;x++){
   const line=y+1.8*Math.sin(x*Math.PI/128+y*.25);
   const knot=Math.hypot((x-78)*.42,y-39);
   const tide=18*Math.sin(y*.29+Math.sin(x*.034))+12*Math.cos(y*.16+x*.018);
   const v=Math.max(65,Math.min(255,Math.round(198+tide+26*Math.sin(line*2)+
     15*Math.cos(line*.55)+10*Math.sin(y*11+x*.4)-Math.max(0,20-knot)*(2+2*Math.sin(knot)))));
   pixels.fill(v,(y*256+x)*3,(y*256+x+1)*3);
 }
 return sharp(pixels,{raw:{width:256,height:128,channels:3}}).png({compressionLevel:9,palette:true,colours:48}).toBuffer();
}

export async function build(out){
 const temp=mkdtempSync(join(tmpdir(),'pier-build-')),raw=join(temp,'parent.glb');
 assert.equal(source.source,'pipeline/pier/pier.py');
 execFileSync('blender',['-b','-t','2','--factory-startup','--python-exit-code','1','-P',source.source,'--',raw],{stdio:'pipe'});
 const parent=readFileSync(raw),texture=await grain();
 const info=await validate(parent);
 const report={...source,script:hash(readFileSync(source.source)),parent:hash(parent),originalTriangles:info.totalTriangleCount,
   textureBytes:texture.length,textureRaw:256*128*3};
 const outputs={'parent.glb':parent,'grain.png':texture};
 await MeshoptSimplifier.ready;
 for(const level of ['high','low']){
   const doc=await io.readBinary(parent),root=doc.getRoot(),scene=root.listScenes()[0];
   const wood=root.listMaterials().find(m=>m.getName()==='wet');
   wood.setBaseColorTexture(doc.createTexture('grain').setImage(texture).setMimeType('image/png'));
   // Rehearse a rotated, oversized import with the self-made parent only.
   const model=scene.listChildren()[0];
   model.setRotation([0,1,0,0]).setScale([100,100,100]);
   scene.addChild(doc.createNode('discard-camera'));
   if(level==='high')outputs['fixture.glb']=await io.writeBinary(doc);
   model.setRotation([0,0,0,1]).setScale([1,1,1]);
   await doc.transform(dedup(),prune(),weld());
   if(level==='low'){
     for(const p of model.getMesh().listPrimitives())if(p.getMaterial()!==wood)p.setAttribute('NORMAL',null);
     await doc.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:.45,error:.002}),normals(),prune());
   }
   scene.addChild(doc.createNode('act1-ferry-anchor').setTranslation(anchor));
   const bytes=await io.writeBinary(doc);
   report[level]=await check([source],bytes);
   outputs[level+'.glb']=bytes;
 }
 await validate(outputs['fixture.glb']);
 // No publish until both variants and their parent have passed.
 mkdirSync(out,{recursive:true});
 outputs['manifest.json']=JSON.stringify(report,null,2)+'\n';
 for(const [name,data] of Object.entries(outputs))writeFileSync(join(out,name),data);
 return report;
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log(await build('assets/pier'));
 const html=readFileSync('index.html','utf8');
 const credit=/const pierCredit=\/\*generated-pier\*\/.*;/;
 assert.ok(credit.test(html));
 const safe=JSON.stringify(source).replaceAll('<','\\u003c');
 writeFileSync('index.html',html.replace(credit,()=> 'const pierCredit=/*generated-pier*/'+safe+';'));
 execFileSync(process.execPath,['scripts/build-bk04.mjs'],{stdio:'inherit'});
 execFileSync(process.execPath,['tests/bundle-b/walk.mjs'],{stdio:'inherit',env:{...process.env,PREVIEW:'docs/bangka-3d/pier'}});
}
