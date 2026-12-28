import {chromium} from 'playwright';
import {startServer} from '../bk01/server.mjs';
import assert from 'node:assert/strict';
const server=await startServer(),browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const p=await browser.newPage({hasTouch:true,viewport:{width:640,height:360}});
 p.on('pageerror',console.error);
 const init=()=>{
   window.sp=new SPECTOR.Spector();
   sp.spyCanvases();
   const raf=requestAnimationFrame;
   let stamp;
   window.speed=16;
   window.requestAnimationFrame=f=>raf(t=>{
     if(f.name!=='frame')return f(t);
     stamp=stamp===undefined?t:stamp+speed;f(stamp);
   });
 };
 await p.route('**/spector.js',r=>r.fulfill({path:process.env.SPECTOR}));
 await p.route('**/?pier=high',async r=>{
   const response=await r.fetch();
   const body=(await response.text()).replace('<script>',()=>'<script src="/spector.js"></script><script>('+init+')()</script><script>');
   await r.fulfill({response,body});
 });
 await p.goto(server.baseUrl+'/?pier=high');
 await p.waitForSelector('[data-ferry=ready]',{timeout:90000});
 const report=[];
 for(const stage of ['base','dpr','effects','simple']){
   await p.waitForFunction(stage=>document.querySelector('#view').dataset.quality===stage,stage,{timeout:60000});
   const result=await p.evaluate(()=>new Promise((resolve,reject)=>{
     window.speed=16;
     const canvas=document.querySelector('#view canvas');
     const token=sp.onCapture.add(c=>{
       sp.onCapture.remove(token);
       resolve({state:{...document.querySelector('#view').dataset},width:canvas.width,height:canvas.height,
         draws:c.commands.filter(o=>o.name.startsWith('draw')).map(o=>o.text),memory:c.frameMemory});
     });
     sp.captureNextFrame(canvas,true);
     setTimeout(()=>reject(Error('capture timeout')),15000);
   }));
   assert.equal(result.state.quality,stage);assert.ok(result.draws.length);
   console.error(stage,result.width,result.draws.length);report.push(result);
   await p.evaluate(()=>window.speed=200);
 }
 console.log(JSON.stringify({browser:browser.version(),report},null,2));
}finally{await browser.close();await server.close()}
