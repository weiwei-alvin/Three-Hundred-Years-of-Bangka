import {chromium} from 'playwright';
import {startServer} from '../bk01/server.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const server=await startServer(), browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const ticket=process.argv[2]||'08',out=process.env.SHOTS;
const probe=fs.readFileSync('tests/bk01/probe.js','utf8');
const save=(name,data)=>{if(out)fs.writeFileSync(out+'/'+name,data)};
console.log(browser.version(),ticket);
try{
for(const level of ticket==='10'?['high','low','lite']:['high','lite']){
 const p=await browser.newPage({hasTouch:true,viewport:{width:640,height:360}}), errors=[];
 p.on('pageerror',e=>{errors.push(String(e));console.error(e)});
 if(level==='lite'){
   await p.context().setOffline(true);
   await p.evaluate(probe);
   await p.setContent(fs.readFileSync('dist/bangka-lite.html','utf8'));
 }else{
   await p.addInitScript({content:probe});
   await p.goto(server.baseUrl+'/?pier='+level);
 }
 await p.waitForSelector('#curtain',{state:'hidden',timeout:90000});
 const shot=async n=>{if(out)save(level+'-'+n+'.jpg',await p.screenshot({type:'jpeg',quality:85}))};
 if(ticket==='08'&&!process.env.QUICK){
 const dims=[[320,850],[360,800],[390,844],[430,932],[768,1024]];
 for(const [width,height] of [...dims.map(([w,h])=>[h,w]),...dims,[1366,768],[1440,900]]){
   await p.setViewportSize({width,height});
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))));
   const {maskPngDataUrl,...m}=await p.evaluate(()=>__bk01Probe.measureTreeMask());
   console.log(level,m.width,m.height,m.fullFrameRatio,m.center40Ratio);
   save(level+'-'+width+'-mask.png',Buffer.from(maskPngDataUrl.split(',')[1],'base64'));
   await shot(width);assert.equal(m.passA4,true);
   if(width===390)assert.equal(await p.evaluate(()=>__bk01Probe.measureTreeMask(true).passA4),false);
 }
 }
 await p.setViewportSize({width:640,height:360});
 const pose=()=>p.evaluate(()=>__bk01Probe.getTelemetry().cameraPos);
 const move=async(key,until)=>{
   await p.keyboard.down('Shift');await p.keyboard.down(key);
   await p.waitForFunction(until,null,{timeout:60000});
   await p.keyboard.up(key);await p.keyboard.up('Shift');
   console.log(level,key,await pose());
 };
 if(ticket==='08'){
   await move('a',()=>__bk01Probe.getTelemetry().cameraPos[0]<-6.3);
   await move('w',()=>__bk01Probe.getTelemetry().cameraPos[2]<3);
   await p.keyboard.down('w');await p.waitForTimeout(1100);await p.keyboard.up('w');
   const [x,,z]=await pose();
   assert.ok(x< -5.4&&x> -8.2&&z>=2.48);
   await p.setViewportSize({width:360,height:640});await p.waitForTimeout(400);
   assert.deepEqual(await pose(),[x,(await pose())[1],z]);
   await p.setViewportSize({width:640,height:360});
   await shot('trunk');
   await move('s',()=>__bk01Probe.getTelemetry().cameraPos[2]>7);
 }
 if(ticket==='09'){
   const points=await p.evaluate(async()=>{
     const results=[];
     const start=performance.now();
     while(performance.now()-start<6500||results.length<25){
       await new Promise(requestAnimationFrame);
       results.push(__bk01Probe.getTelemetry().items.filter(i=>/canoe|sailboat/.test(i.id)).map(i=>i.world[1]));
     }
     return results;
   });
   for(const i of [0,1]){
     const ys=points.map(pair=>pair[i]);
     console.log(level,i,ys.length,Math.min(...ys),Math.max(...ys));
     assert.ok(Math.max(...ys)-Math.min(...ys)>(i?.1:.03),'boat and anchor must move together');
   }
   if(level==='lite')await move('w',()=>__bk01Probe.getTelemetry().cameraPos[2]<-4);
 }
 if(ticket==='10'){
   const state=await p.evaluate(()=>{const {calls,triangles}=__bk01Probe.getTelemetry();return {calls,triangles,shore:document.querySelector('#view').dataset.shore}});
   console.log(level,state);
   assert.equal(state.shore,level==='high'?'mist':'clear');
   await shot('water');
   const right=level!=='low';
   await move(right?'d':'a',right?()=>__bk01Probe.getTelemetry().cameraPos[0]>3:()=>__bk01Probe.getTelemetry().cameraPos[0]<-3);
   await move('w',()=>__bk01Probe.getTelemetry().cameraPos[2]<-2.12);
   await p.keyboard.down('w');await p.waitForTimeout(650);await p.keyboard.up('w');
   assert.ok((await pose())[2]>=-2.58);
   await move('s',()=>__bk01Probe.getTelemetry().cameraPos[2]>4);
   if(level==='lite'){
     await p.evaluate(()=>document.querySelector('#view canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
     await p.waitForSelector('[data-ferry="canvas"]');
   }
 }
 const targets=ticket==='10'?['reeds']:ticket==='09'?['sailboat','canoe']:['banyan'];
 for(const [i,id] of targets.entries()){
   await p.click('#book');await p.click('[data-id="act1-'+id+'"]');await p.waitForTimeout(650);
   await shot(id);
   for(let k=0;k<2;k++){
     if(k){await p.click('#book');await p.click('[data-id="act1-'+id+'"]')}
     else if(id==='sailboat'){
       const d=await p.evaluate(()=>__bk01Probe.getTelemetry().items.find(it=>it.id==='act1-sailboat').distance);
       await p.mouse.click(320-310/d,180-1000/d);
     }else await p.mouse.click(320,180);
     await p.waitForSelector('#continue',{timeout:4000});
     assert.match(await p.innerText('#overlay h2'),new RegExp(id));assert.equal(await p.innerText('#score'),(i+1)+'/10');
     await p.click('.close');
   }
   console.log(level,id,'twice',await p.innerText('#score'));
 }
 assert.deepEqual(errors,[]);await p.close();
}
}finally{await browser.close();await server.close()}
