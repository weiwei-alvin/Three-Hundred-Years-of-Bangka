// Run at repository root via node --input-type=module < portrait.mjs
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {startServer} from './tests/bk01/server.mjs';
const html=fs.readFileSync('index.html','utf8').replace('travel(1).catch',`
  // Hold continuous rendering during software-WebGL photography. travel()
  // still builds and draws each act and invokes normal asset loading.
  const nativeFrame=window.requestAnimationFrame;
  window.requestAnimationFrame=f=>f===frame?0:nativeFrame(f);
  window.visitAct=travel;
  window.paintShot=()=>{updateScene(0);draw()};
  travel(1).catch`);
const server=await startServer();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-compositing','--disable-accelerated-2d-canvas']});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1,isMobile:true});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/index.html*',r=>r.fulfill({body:html,contentType:'text/html'}));
 await p.goto(server.baseUrl+'/index.html?pier=high',{timeout:90000});
 await p.waitForSelector('#curtain',{state:'hidden',timeout:90000});
 await p.waitForSelector('[data-ferry=ready]',{timeout:30000});
 const capture=name=>p.screenshot({path:process.env.SHOTS+'/'+name+'.jpg',quality:94,timeout:90000});
 for(let a=1;a<=4;a++){
  if(a!==1)await p.evaluate(n=>visitAct(n),a);
  await p.evaluate(()=>paintShot());
  if(a===1){await p.waitForTimeout(1500);await p.evaluate(()=>paintShot())}
  await capture('phone-'+a);
  await p.tap('#compare');
  await p.waitForSelector('#comparison[open]');
  await capture('phone-'+a+'-split');
  await p.tap('#back-to-era');
  assert.equal(await p.textContent('#score'),'0/10');
  assert.deepEqual(errors,[]);
  console.log(browser.version(),a,'390x844 touch open/return 0/10');
 }
}finally{await browser.close();await server.close()}
