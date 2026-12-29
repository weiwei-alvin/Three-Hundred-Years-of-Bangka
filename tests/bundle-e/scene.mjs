import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
import {startServer} from '../bk01/server.mjs';
import {SHELTER_SPECS} from '../../src/bundle-e/shelters-module.mjs';

const server=await startServer();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
// Inject a test-only camera fixture. Movement, collision, picking and scoring stay in the game.
const fixture=`
window.testScene={
 get scene(){return scene},get items(){return items},get objects(){return objects},
 camera,allowed,identify,useCanvas,travel,
 pose(x,y,z,yaw){
   moved=true;walked=10;look=yaw;pitch=0;camera.position.set(x,y,z);updateScene(0);draw()
 },
 stats(){return {...render.info.render}}
};
`;
try{
for(const level of ['high','low','lite','broken']){
 const p=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}});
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
 const pose=async (spec,z,y=1.78)=>{
   const {position:[x,,origin],rotY:a}=spec.placement;
   await p.evaluate(args=>testScene.pose(...args),[x+z*Math.sin(a),y,origin+z*Math.cos(a),a]);
 };
 const check=async id=>{
   if(!simple)await p.waitForFunction(([id,level])=>testScene.objects.some(m=>m.userData.cardId===id&&m.userData.bundleE?.lod===level),[id,level],{timeout:15000});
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
   if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+level+'-'+id+'.jpg'});
 };
 for(const spec of Object.values(SHELTER_SPECS)){
   await pose(spec,5);
   await check(spec.cardId);
   await p.keyboard.down('w');
   await p.waitForFunction(({position:[x,,z],rotY:a})=>{
     const v=testScene.camera.position;
     return (v.x-x)*Math.sin(a)+(v.z-z)*Math.cos(a)<.5
   },spec.placement,{timeout:20000});
   await p.keyboard.up('w');
   const blocked=await p.evaluate(({position:[x,,z],rotY:a})=>{
     const ok=(u,v)=>testScene.allowed(x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a));
     return [ok(0,1.85),ok(0,-1.85),ok(1.58,0),ok(-1.58,0),ok(2.45,1.85)]
   },spec.placement);
   assert.deepEqual(blocked,[true,false,true,true,false]);
 }
 assert.deepEqual(errors,[]);
 await p.close();
}
}finally{await browser.close();await server.close()}
