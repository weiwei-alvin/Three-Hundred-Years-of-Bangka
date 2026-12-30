import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
import {startServer} from '../bk01/server.mjs';
import {SHELTER_SPECS, BACKGROUND_SHELTERS} from '../../src/bundle-e/shelters-module.mjs';

import {GEAR_SPECS} from '../../src/bundle-e/gear-module.mjs';
const server=await startServer();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--disable-gpu-compositing','--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
// Inject a test-only camera fixture. Movement, collision, picking and scoring stay in the game.
const fixture=`
// Drive the control test at a stable cadence even on software WebGL.
const raf=window.requestAnimationFrame;
let stamp;
window.requestAnimationFrame=f=>raf(t=>f(f===frame?(stamp=(stamp??t)+16):t));

window.testScene={
 get scene(){return scene},get items(){return items},get objects(){return objects},
 camera,get water(){return water},adapt,get renderer(){return render},allowed,identify,useCanvas,travel,walk,
 pose(x,y,z,yaw){
   moved=true;walked=10;look=yaw;pitch=0;camera.position.set(x,y,z);updateScene(0);draw()
 },
 stats(){return {...render.info.render}}
};
`;
try{
for(const level of process.argv.length>2?process.argv.slice(2):['high','low','lite','broken']){
 const p=await browser.newPage({deviceScaleFactor:process.env.SHOTS?1:.35,hasTouch:true,viewport:{width:390,height:844}});
 const errors=[];
 p.on('pageerror',e=>{errors.push(String(e));console.error(e)});
 const lite=level==='lite',simple=lite||level==='broken';
 const html=fs.readFileSync(lite?'dist/bangka-lite.html':'index.html','utf8').replace('travel(1).catch',fixture+'travel(1).catch');
 if(level==='broken')await p.route('**/*.glb',r=>r.fulfill({status:404}));
 if(lite){
   await p.context().setOffline(true);
   await p.setContent(html);
 }else{
   await p.route('**/index.html*',r=>r.fulfill({body:html,contentType:'text/html'}));
   await p.goto(server.baseUrl+'/index.html?pier='+level,{waitUntil:'domcontentloaded',timeout:90000});
 }
 await p.waitForSelector('#curtain',{state:'hidden',timeout:90000});
 // Render a depth-tested ID mask without changing the camera or scene geometry.
 // Count only visible fragments; occluders continue to write depth.
 function visiblePixels(){
   const {scene,camera,renderer,water}=testScene;
   const target=new THREE.WebGLRenderTarget(390,844);
   const materials=[0,0xff0000,0x00ff00,0x0000ff,0xffff00].map(color=>
     new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,fog:false}));
   const restore=[],previous=renderer.getRenderTarget(),background=scene.background;
   const pixels=new Uint8Array(390*844*4);
   const pier=scene.getObjectByName('enhanced-ferry');
   const boards=new Set();
   pier?.traverse(o=>boards.add(o));
   try{
     scene.background=new THREE.Color(0);
     scene.traverse(o=>{
       if(!o.visible||!(o.isMesh||o.isSprite||o.isPoints))return;
       const {material}=o;
       restore.push(()=>{o.material=material;o.visible=true});
       if(!o.isMesh||material.side===THREE.BackSide||material.transparent&&!material.depthWrite){
         o.visible=false;return;
       }
       const id=o.userData.item?.id;
       o.material=materials[o===water?1:boards.has(o)||id==='act1-ferry'?2:id==='act1-sailboat'?3:id==='act1-canoe'?4:0];
     });
     renderer.setRenderTarget(target);
     renderer.render(scene,camera);
     renderer.readRenderTargetPixels(target,0,0,390,844,pixels);
   }finally{
     renderer.setRenderTarget(previous);
     scene.background=background;
     restore.forEach(fn=>fn());
     materials.forEach(m=>m.dispose());
     target.dispose();
   }
   const counts={river:0,pier:0,sailboat:0,canoe:0};
   for(let i=0;i<pixels.length;i+=4){
     if(pixels[i]&&pixels[i+1])counts.canoe++;
     else if(pixels[i])counts.river++;
     else if(pixels[i+1])counts.pier++;
     else if(pixels[i+2])counts.sailboat++;
   }
   return counts;
 }
 if(!simple)await p.waitForFunction(()=>document.querySelector('#view').dataset.ferry==='ready',null,{timeout:45000});
 const counts=await p.evaluate(visiblePixels);
 console.log(level,'visible fragments',counts);
 for(const [name,count] of Object.entries(counts))assert.ok(count>0,name+' hidden');
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+level+'-opening.jpg'});
 const pose=async (spec,z,y=1.78)=>{
   const {position:[x,,origin],rotY:a}=spec.placement;
   await p.evaluate(args=>testScene.pose(...args),[x+z*Math.sin(a),y,origin+z*Math.cos(a),a]);
 };
 const check=async id=>{
   if(!simple)await p.waitForFunction(([id,level])=>testScene.objects.some(m=>m.userData.cardId===id&&m.userData.bundleE?.lod===level),[id,level],{timeout:45000});
   const stats=await p.evaluate(id=>{
     const {items,objects,scene}=testScene;
     const i=items.find(i=>i.id===id);
     const meshes=objects.filter(m=>m.userData.item===i);
     if(items.length!==10||!meshes.length||meshes.some(m=>!m.visible))throw Error('ray ownership');
     scene.traverse(m=>{
       if(m.userData.bundleE?.assetId.startsWith('act1-bg')&&(m.userData.item||m.userData.interactive!==false||m.userData.cardId!==null))throw Error('background');
     });
     return testScene.stats();
   },id);
   console.log(level,id,stats.calls,stats.triangles);
   assert.ok(stats.calls<=(level==='low'?70:100)&&stats.triangles<=(level==='low'?85000:150000));
   if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+level+'-'+id+'.jpg'});
 };
 for(const spec of Object.values(SHELTER_SPECS)){
   await pose(spec,5);
   await check(spec.cardId);
   await p.keyboard.down('Shift');
   await p.keyboard.down('w');
   await p.evaluate(()=>{for(let i=0;i<10;i++)testScene.walk(.08)});
   await p.waitForFunction(({position:[x,,z],rotY:a})=>{
     const v=testScene.camera.position;
     return (v.x-x)*Math.sin(a)+(v.z-z)*Math.cos(a)<.5
   },spec.placement,{timeout:90000});
   await p.keyboard.up('w');await p.keyboard.up('Shift');
   const blocked=await p.evaluate(({position:[x,,z],rotY:a})=>{
     const ok=(u,v)=>testScene.allowed(x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a));
     return [ok(0,1.85),ok(0,-1.85),ok(1.58,0),ok(-1.58,0),ok(2.45,1.85)]
   },spec.placement);
   assert.deepEqual(blocked,[true,false,true,true,false]);
 }
 for(const spec of Object.values(GEAR_SPECS)){
   const net=spec.cardId==='act1-fishing-net';
   await pose(spec,net?3:1.75,net?1.35:.7);
   await check(spec.cardId);
   const sample=await p.evaluate(({spec,simple})=>{
     const {camera,items,identify}=testScene;
     const it=items.find(i=>i.id===spec.cardId);
     const {position,rotY}=spec.placement;
     function pick(x,y,z){
       const pt=new THREE.Vector3(x,y,z).applyAxisAngle(new THREE.Vector3(0,1,0),rotY)
         .add(new THREE.Vector3(...position)).project(camera);
       if(Math.abs(pt.x)>=1||Math.abs(pt.y)>=1)throw Error('sample out of frame');
       const u=(1+pt.x)*innerWidth/2,v=(1-pt.y)*innerHeight/2;
       return [false,true].map(touch=>identify(u,v,touch)?.id??null);
     }
     const holes=[2.5,9.5].map(i=>[(i-6)*.226,2.19-2.5*.172-.43*Math.sin(i*Math.PI/12),.14*Math.sin(1.25)]);
     const samples={
       'act1-fishing-net':[[1.37,1.35,0],...holes],
       'act1-clay-pot':[[0,.4,-.2],[.72,.4,0]],
       'act1-carrying-pole':[[0,simple?1.17:1.235,0],[.55,.56,0]]
     };
     return {world:it.world.toArray(),hits:samples[spec.cardId].map(a=>pick(...a))};
   },{spec,simple});
   console.log(spec.cardId,sample);
   assert.ok(sample.world.every((v,i)=>Math.abs(v-spec.marker.world[i])<1e-5));
   assert.deepEqual(sample.hits[0],[spec.cardId,spec.cardId]);
   for(const hole of sample.hits.slice(1))assert.deepEqual(hole,[null,null]);
 }
 if(level==='low'){
   // Inspect real decoded GLBs across nine viewpoints and one scene change.
   await p.evaluate(()=>{
     const roots=new Set(),counts=new Map();
     function track(resource){
       if(counts.has(resource))return;
       counts.set(resource,0);
       resource.addEventListener('dispose',()=>counts.set(resource,counts.get(resource)+1));
     }
     window.trackRoot=id=>{
       const root=testScene.scene.children.find(o=>o.userData.bundleE?.assetId===id);
       if(!root)return false;
       roots.add(root);
       root.traverse(o=>{
         if(id.startsWith('act1-bg')&&(o.userData.cardId!==null||o.userData.interactive!==false||o.userData.item!==null))
           throw Error('background can score');
         if(!o.isMesh)return;
         track(o.geometry);
         for(const m of [].concat(o.material)){
           track(m);
           for(const t of Object.values(m))if(t?.isTexture)track(t);
         }
       });
       return true;
     };
     window.releaseStats=()=>({
       roots:roots.size,mounted:[...roots].filter(o=>o.parent).length,
       tracked:counts.size,disposedOnce:[...counts.values()].filter(n=>n===1).length,
       activeMeshes:testScene.objects.filter(o=>o.userData.bundleE).length
     });
   });
   for(const spec of [...Object.values(SHELTER_SPECS),...BACKGROUND_SHELTERS,...Object.values(GEAR_SPECS)]){
     await pose(spec,GEAR_SPECS[spec.cardId]?2:5);
     await p.waitForFunction(id=>trackRoot(id),spec.assetId??spec.id,{timeout:45000});
   }
   const before=await p.evaluate(()=>releaseStats());
   assert.equal(before.roots,9);
   assert.ok(before.mounted>0&&before.activeMeshes>0&&before.tracked>before.disposedOnce);
   await p.evaluate(()=>testScene.travel(2));
   assert.match(await p.textContent('#epoch'),/^Act 2/);
   const after=await p.evaluate(()=>releaseStats());
   console.log('Act 1 to 2',{before,after});
   assert.equal(after.mounted,0);
   assert.equal(after.activeMeshes,0);
   assert.equal(after.tracked,after.disposedOnce);
 }
 if(level==='high'){
   const hut=SHELTER_SPECS['act1-thatched-hut'];
   await pose(hut,5);
   const waitTier=tier=>p.waitForFunction(tier=>testScene.objects.some(o=>
     o.userData.cardId==='act1-thatched-hut'&&o.userData.bundleE?.lod===tier),tier,{timeout:45000});
   await waitTier('high');
   for(const [from,to,steps] of [['high','low',2],['low','simple',1]]){
     await p.evaluate(steps=>{
       const {renderer,objects,scene,camera,adapt}=testScene;
       renderer.render(scene,camera);
       const live=new Set(),disposed=new Set();
       for(const o of objects.filter(o=>o.userData.bundleE&&(steps===1||o.userData.bundleE.lod==="high"))){
         live.add(o.geometry);
         for(const m of [].concat(o.material)){
           live.add(m);
           for(const t of Object.values(m))if(t?.isTexture)live.add(t);
         }
       }
       for(const resource of live)resource.addEventListener('dispose',()=>disposed.add(resource));
       const before={...renderer.info.memory};
       window.gpuSample=()=>({before,after:{...renderer.info.memory},resources:live.size,disposed:disposed.size});
       // The current 3s window can already contain fast frames. Allow its
       // remainder, then at most two full slow windows per downgrade.
       const target=steps===2?'effects':'simple';
       const view=document.querySelector('#view');
       let frames=0;
       while(view.dataset.quality!==target && frames<(2*steps+1)*30){
         adapt(.1);
         frames++;
       }
       if(view.dataset.quality!==target)throw Error('quality did not reach '+target);
       window.slowFrames=frames;
     },steps);
     if(to==='low')await waitTier(to);
     const result=await p.evaluate(()=>gpuSample());
     console.log(from,to,result,'slow frames',await p.evaluate(()=>slowFrames));
     assert.ok(result.resources>0);
     assert.equal(result.disposed,result.resources);
     if(to==='simple'){
       assert.ok(result.after.geometries<result.before.geometries);
       assert.ok(result.after.textures<result.before.textures);
       assert.equal(await p.evaluate(()=>testScene.objects.some(m=>m.userData.bundleE)),false);
     }
   }
 }
 await p.evaluate(()=>document.querySelector('#help').click());
 const credits=await p.innerText('#overlay');
 assert.doesNotMatch(credits,/Tanit XR|CC-BY-NC-SA/i);
 if(!lite)for(const ticket of ['BK-03','BK-11','BK-12'])assert.ok(credits.includes(ticket));
 await p.evaluate(()=>testScene.useCanvas());
 assert.equal(await p.evaluate(()=>testScene.objects.some(m=>m.userData.bundleE)),false);
 assert.deepEqual(errors,[]);
 await p.close();
}
}finally{await browser.close();await server.close()}
