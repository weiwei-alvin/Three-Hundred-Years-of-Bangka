import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
import {startServer} from '../bk01/server.mjs';
const server=await startServer();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
 args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-compositing','--disable-accelerated-2d-canvas']});
const fixture=`
 const nativeFrame=window.requestAnimationFrame;
 window.requestAnimationFrame=f=>f===frame?0:nativeFrame(f);
 window.visitAct=travel;
 window.pose=([eye,target,id])=>{
   const g=items.find(i=>i.id===id)?.g;
   const world=point=>g?g.localToWorld(V(...point)):V(...point);
   moved=true;camera.position.copy(world(eye));camera.lookAt(world(target));
   const angles=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ');
   look=angles.y;pitch=angles.x;updateScene(0);draw();
 };
 window.readyAt=(id,level)=>objects.some(m=>m.userData.cardId===id&&m.userData.bundleE?.lod===level);
 window.relief=()=>{
   const root=scene.getObjectByName('facade-relief');
   const batch=root?.children.find(o=>o.isMesh);
   if(!batch||objects.includes(batch))return false;
   const {position,color}=batch.geometry.attributes;
   // Check the visible entrance, not just the number of primitives.
   const depths=new Set(),tones=new Set();
   for(let i=0;i<position.count;i++){
     const x=position.getX(i),z=position.getZ(i);
     if(!(act===2?x>2&&x<6&&z>-4.75:act===3?x>4&&x<7.2&&z>3&&z<9:z>-3&&Math.abs(x)<2.54))continue;
     depths.add(Math.round(100*(act===3?x:z)));tones.add(color.getX(i))
   }
   return depths.size>=5&&tones.size>=6;
 };
 window.effectsTest=()=>{
   const layers=scene.children.filter(o=>['reed-screen','wattle'].includes(o.name));
   const total=()=>layers.reduce((n,m)=>n+m.geometry.attributes.position.count,0)/3;
   const before=total(),freed=new Set();
   for(const m of layers)m.geometry.addEventListener('dispose',e=>freed.add(e.target));
   for(let f=0;f<120;f++)adapt(.1);
   return {count:layers.length,before,after:total(),freed:freed.size,step:quality.step,
     interactive:layers.some(m=>objects.includes(m)||m.userData.cardId||m.userData.interactive),
     stale:layers.some(m=>freed.has(m.geometry)||!scene.children.includes(m))}
 };
 window.stats=()=>({...render.info.render,quality:view.dataset.quality});
`;
const hut='act1-thatched-hut',shed='act1-straw-shed';
const views=[
 ['hut',[1.68,1.65,7.26],[0,2.04,1.8],hut],
 ['jamb',[.12,1.5,3.82],[1.48,1.45,1.85],hut],
 ['shed',[-1.32,1.68,7],[0,1.85,1.6],shed],
 ['screen',[-.53,1.53,1.27],[0,1.34,-1.85],shed],
 ['temple',[6.6,1.72,.45],[4.3,2.15,-4.55],null,2],
 ['street',[1.48,1.65,9.4],[6.46,2.51,5.8],null,3],
 ['market',[3.15,1.72,3.72],[.78,3.1,-3],null,4]
];
try{
 for(const level of process.argv.slice(2).length?process.argv.slice(2):['high','low','lite']){
   const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
   const errors=[],lite=level==='lite';
   p.on('pageerror',e=>errors.push(e.message));
   p.on('request',r=>{if(/^https?:/.test(r.url())&&(lite||!r.url().startsWith(server.baseUrl)))errors.push(r.url())});
   const html=fs.readFileSync(lite?'dist/bangka-lite.html':'index.html','utf8').replace('travel(1).catch',fixture+'travel(1).catch');
   if(lite){
     await p.context().setOffline(true);
     await p.setContent(html,{timeout:90000});
   }else{
     await p.route('**/index.html*',r=>r.fulfill({body:html,contentType:'text/html'}));
     await p.goto(server.baseUrl+'/index.html?pier='+level,{timeout:90000});
   }
   await p.waitForSelector('#curtain',{state:'hidden',timeout:90000});
   if(!lite)await p.waitForSelector('[data-ferry=ready]',{timeout:60000});
   for(const [name,eye,target,id,act] of views){

     if(level!=='high'&&!['hut','screen'].includes(name))continue;
     if(act)await p.evaluate(n=>visitAct(n),act);
     const args=[eye,target,id];
     await p.evaluate(a=>pose(a),args);
     if(id&&!lite){
       await p.waitForFunction(a=>readyAt(...a),[id,level],{timeout:45000});
       await p.evaluate(a=>pose(a),args);
     }
     const metrics=await p.evaluate(()=>stats());
     console.log(level,name,metrics.calls,metrics.triangles);
     if(act)assert.ok(await p.evaluate(()=>relief()),name+" entrance lacks relief");
     if(id){
       assert.ok(metrics.calls<=(level==='low'?70:100));
       assert.ok(metrics.triangles<=(level==='low'?85000:150000));
     }
     assert.equal(await p.textContent('#score'),'0/10');
     assert.deepEqual(errors,[]);
     if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+level+'-'+name+'.jpg',quality:95,timeout:90000});
     if(name==='screen'&&level==='high'){
       const check=await p.evaluate(()=>effectsTest());
       console.log('effects',check);
       assert.equal(check.count,6);
       assert.equal(check.step,2);
       assert.ok(!check.interactive&&!check.stale);
       assert.ok(check.before>check.after&&check.freed===2,'release both high detail meshes on effects downgrade')
     }
   }
   await p.close();
 }
}finally{await browser.close();await server.close()}
