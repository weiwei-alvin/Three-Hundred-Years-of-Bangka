import {build} from 'esbuild';
import {Document,NodeIO} from '@gltf-transform/core';
import {BoxGeometry} from 'three';
// Keep r160's UMD core as the only copy, including for loader utilities.
await build({
 entryPoints:['node_modules/three/examples/jsm/loaders/GLTFLoader.js'],
 bundle:true,format:'iife',globalName:'FerryGLTF',minify:true,
 banner:{js:'/*! Three.js r160 GLTFLoader and BufferGeometryUtils | MIT | see LICENSE */'},
 outfile:'vendor/three-0.160.0/gltf.js',
 plugins:[{name:'reuse-core',setup(b){
   b.onResolve({filter:/^three$/},()=>({path:'three',namespace:'global'}));
   b.onLoad({filter:/.*/,namespace:'global'},()=>({contents:'module.exports=window.THREE'}));
 }}]
});
const doc=new Document(),buf=doc.createBuffer(),box=new BoxGeometry(2.9,.14,12.6);
const acc=(type,array)=>doc.createAccessor().setType(type).setArray(array).setBuffer(buf);
const prim=doc.createPrimitive().setIndices(acc('SCALAR',box.index.array))
 .setAttribute('POSITION',acc('VEC3',box.attributes.position.array))
 .setAttribute('NORMAL',acc('VEC3',box.attributes.normal.array))
 .setMaterial(doc.createMaterial('wood').setBaseColorFactor([.38,.16,.06,1]).setMetallicFactor(0));
doc.createScene().addChild(doc.createNode('act1-ferry').setMesh(doc.createMesh().addPrimitive(prim)).setTranslation([0,.07,-8.1]));
await new NodeIO().write('assets/ferry.glb',doc);
