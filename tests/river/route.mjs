import './quality.mjs';
import {chromium} from 'playwright';
import {startServer} from '../bk01/server.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const server=await startServer(),browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
console.log(browser.version());
try{
for(const plain of [true,false]){
 const p=await browser.newPage({hasTouch:true,viewport:{width:640,height:360}});
 const errors=[];
 p.on('pageerror',e=>{errors.push(String(e));console.error(e)});
 await p.addInitScript(block=>{
   const get=HTMLCanvasElement.prototype.getContext,put=CanvasRenderingContext2D.prototype.putImageData;
   window.times=[];window.latencies=[];
   let keyTime;
   addEventListener('keydown',()=>keyTime=performance.now());
   CanvasRenderingContext2D.prototype.putImageData=function(...args){
     const r=put.apply(this,args);
     if(this.canvas.closest('#view')){
       times.push(performance.now());
       if(keyTime){latencies.push(performance.now()-keyTime);keyTime=0}
     }
     return r;
   };
   if(block)HTMLCanvasElement.prototype.getContext=function(name,...args){
     return name.startsWith('webgl')?null:get.call(this,name,...args);
   };
   else{
     // Deterministic frame clock for WebGL only. Canvas timing stays native.
     const raf=requestAnimationFrame;let stamp;
     window.stepMs=16;window.samples=[];
     window.requestAnimationFrame=f=>raf(t=>{
       if(f.name!=='frame'||document.querySelector('#view')?.dataset.ferry==='canvas')return f(t);
       if(stepMs===200)samples.push([t,stepMs]);
       stamp=stamp===undefined?t:stamp+window.stepMs;
       f(stamp);
     });
   }
 },plain);
 if(!plain)await p.route('**/*.glb',r=>r.fulfill({status:404}));
 await p.goto(server.baseUrl+'/?pier=high');
 const state=s=>p.waitForSelector('[data-ferry="'+s+'"]',{timeout:60000});
 const snap=async n=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+n+'.jpg'})};
 await p.waitForSelector('#curtain',{state:'hidden',timeout:90000});
 await state(plain?'canvas':'fallback');
 const collect=async(id,score)=>{
   await p.click('#book');await p.click('[data-id="act1-'+id+'"]');
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
   await p.mouse.click(320,180);await p.waitForSelector('#continue',{timeout:6000});
   console.log(id,await p.innerText('#overlay h2'),await p.innerText('#score'));
   assert.match(await p.innerText('#overlay h2'),new RegExp(id.replace('-', ' ')));
   assert.equal(await p.innerText('#score'),score+'/10');
   await p.click('.close');
 };
 await collect('banyan',1);await collect('sailboat',2);
 if(!plain){
   await p.waitForFunction(()=>window.FerryGLTF);
   await p.evaluate(()=>{
     const proto=FerryGLTF.GLTFLoader.prototype;
     proto.parseAsync=async()=>{window.decoderFailed=true;throw Error('decoder unavailable')};
   });
   await p.unroute('**/*.glb');await p.click('#retry-ferry');await p.waitForFunction(()=>window.decoderFailed);
   await state('fallback');
   await p.evaluate(()=>window.stepMs=200);
   for(const name of ['dpr','effects','simple']){
     await p.waitForFunction(n=>document.querySelector('#view').dataset.quality===n,name,{timeout:60000});
     console.log(name,await p.evaluate(()=>({...document.querySelector('#view').dataset})));
     assert.equal(await p.innerText('#score'),'2/10');
   }
   console.log('injected frames [actual rAF, simulated dt]',JSON.stringify(await p.evaluate(()=>{window.stepMs=16;return samples})));
   await snap('simple');
   await p.evaluate(()=>document.querySelector('#view canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
   await state('canvas');
 }
 await p.evaluate(()=>{window.times=[];window.latencies=[]});
 for(let i=0;i<10;i++){
   await p.keyboard.down(i%2?'ArrowLeft':'ArrowRight');await p.waitForTimeout(190);
   await p.keyboard.up(i%2?'ArrowLeft':'ArrowRight');
 }
 const metrics=await p.evaluate(()=>({times,latencies}));
 const fps=(metrics.times.length-1)*1000/(metrics.times.at(-1)-metrics.times[0]);
 const p95=[...metrics.latencies].sort((a,b)=>a-b)[Math.ceil(metrics.latencies.length*.95)-1];
 console.log(plain?'forced':'context loss',JSON.stringify(metrics),{fps,p95});
 assert.ok(metrics.latencies.length>=8&&fps>=15&&p95<=200);
 await snap(plain?'forced':'lost');
 for(const [i,id] of ['canoe','reeds','clay-pot','carrying-pole'].entries())await collect(id,i+3);
 await snap(plain?'six':'recovered-six');
 await p.click('#next');await p.waitForFunction(()=>document.querySelector('#epoch').textContent.startsWith('Act 2'));
 await p.waitForSelector('#curtain',{state:'hidden',timeout:60000});
 assert.equal(await p.innerText('#score'),'0/10');
 await snap(plain?'night':'recovered-night');
 assert.deepEqual(errors,[]);await p.close();
}
}finally{await browser.close();await server.close()}
