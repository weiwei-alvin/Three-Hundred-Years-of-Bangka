// Real WebGL transition, with no injected frame times and no context loss.
import {chromium} from 'playwright';
import {startServer} from '../bk01/server.mjs';
import assert from 'node:assert/strict';
const server=await startServer(),browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const p=await browser.newPage({hasTouch:true,viewport:{width:640,height:360}});
 await p.addInitScript({path:'tests/bk01/probe.js'});
 await p.goto(server.baseUrl+'/');
 await p.waitForSelector('#curtain',{state:'hidden',timeout:90000});
 for(const [index,id] of ['banyan','sailboat','canoe','reeds','clay-pot','carrying-pole'].entries()){
   await p.click('#book');await p.click('[data-id="act1-'+id+'"]');
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
   await p.mouse.click(320,180);await p.waitForSelector('#continue',{timeout:6000});
   assert.equal(await p.innerText('#score'),(index+1)+'/10');await p.click('.close');
 }
 await p.click('#next');await p.waitForFunction(()=>document.querySelector('#epoch').textContent.startsWith('Act 2'));
 await p.waitForSelector('#curtain',{state:'hidden',timeout:60000});
 const night=await p.evaluate(()=>({night:__bk01Probe.getNightValue(),quality:document.querySelector('#view').dataset.quality}));
 console.log(browser.version(),night);
 assert.equal(night.night,1);assert.equal(night.quality,'base');
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/webgl-night.jpg'});
}finally{await browser.close();await server.close()}
