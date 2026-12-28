// Run from repository root. Screenshots and logs are supplemental to the matrix.
import {chromium} from 'playwright';
import {startServer} from '../../../../../tests/bk01/server.mjs';
import assert from 'node:assert/strict';
const server=await startServer(),browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const p=await browser.newPage({hasTouch:true,viewport:{width:640,height:360}});
 await p.addInitScript({path:'tests/bk01/probe.js'});
 await p.goto(server.baseUrl+'/?pier=high');
 await p.waitForSelector('#curtain',{state:'hidden',timeout:90000});
 // The cream sail behind the pier is at (-2, -32).
 await p.mouse.click(302,150);
 assert.equal(await p.innerText('#score'),'0/10');
 assert.ok(!await p.isVisible('#continue'));
 await p.keyboard.down('Shift');
 for(const [key,test] of [['w',()=>__bk01Probe.getTelemetry().cameraPos[2]<.54],['a',()=>__bk01Probe.getTelemetry().cameraPos[0]<-2]]){
   await p.keyboard.down(key);
   await p.waitForFunction(test,null,{timeout:60000});
   await p.keyboard.up(key);
 }
 await p.keyboard.up('Shift');
 await p.click('#book');await p.click('[data-id="act1-thatched-hut"]');
 await p.waitForTimeout(550);
 const observation=await p.evaluate(()=>({camera:__bk01Probe.getTelemetry().cameraPos,hit:__bk01Probe.inspectClickTarget('act1-thatched-hut').badgeCheck}));
 console.log(browser.version(),observation);
 await p.screenshot({path:(process.env.SHOTS||'/tmp')+'/behind-tree.jpg'});
 assert.equal(observation.hit.hitItemId,'act1-banyan');
 assert.equal(observation.hit.badgeClear,false);
 await p.mouse.click(320,180);await p.waitForSelector('#continue');
 assert.match(await p.innerText('#overlay h2'),/banyan/);
 assert.equal(await p.innerText('#score'),'1/10');
 console.log('Background 0/10, trunk in front of hut 1/10');
}finally{await browser.close();await server.close()}
