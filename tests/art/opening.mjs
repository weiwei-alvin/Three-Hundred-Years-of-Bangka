// Load the real page with an observer only. This is a software WebGL diagnostic, not E2.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {startServer} from '../bk01/server.mjs';
const server=await startServer();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-compositing','--disable-accelerated-2d-canvas']});
try{
 for(const [width,height] of [[390,844],[1120,680]]){
  const p=await browser.newPage({viewport:{width,height},hasTouch:width===390,isMobile:width===390,deviceScaleFactor:1});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   window.logTimes=[];
   const observe=new MutationObserver(entries=>{
    for(const {target:t,attributeName:a} of entries){
     if((t.id==='curtain'&&t.hidden&&a==='hidden')||(t.id==='view'&&(a==='data-ferry'||a==='data-quality')))
       logTimes.push([Math.round(performance.now()),a,t.getAttribute(a)]);
    }
   });
   observe.observe(document,{subtree:true,attributes:true,attributeFilter:['hidden','data-ferry','data-quality']});
  });
  await p.goto(server.baseUrl+'/index.html?pier=high',{timeout:90000});
  await p.waitForSelector('#curtain',{state:'hidden',timeout:90000});
  await p.waitForFunction(()=>logTimes.some(([,a,v])=>a==='data-ferry'&&['fallback','ready'].includes(v)),null,{timeout:60000});
  const data=await p.evaluate(()=>logTimes);
  console.log(JSON.stringify({browser:browser.version(),width,height,ms:data,errors}));
  assert.deepEqual(errors,[]);
  assert.ok(data.some(([,a,v])=>a==='data-ferry'&&v==='ready'));
  await p.close();
 }
}finally{await browser.close();await server.close()}
