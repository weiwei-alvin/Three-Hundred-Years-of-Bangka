// Run at repo root via node --input-type=module < masks.mjs
// Recheck BK-08's 24 static masks after startup scheduling changes.
import {chromium} from 'playwright';
import {startServer} from './tests/bk01/server.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const server=await startServer();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const probe=fs.readFileSync('tests/bk01/probe.js','utf8');
console.log(browser.version(),'BK-08 static masks');
try{
 for(const level of ['high','lite']){
  const p=await browser.newPage({hasTouch:true,viewport:{width:640,height:360}});
  const html=fs.readFileSync(level==='lite'?'dist/bangka-lite.html':'index.html','utf8')
   .replace('travel(1).catch',`
     // Freeze only the animation loop. Production resize and camera logic stay active.
     const raf=window.requestAnimationFrame;
     window.requestAnimationFrame=fn=>fn===frame?0:raf(fn);
     window.hasNet=()=>objects.some(m=>m.userData.cardId==='act1-fishing-net'&&m.userData.bundleE);
     window.paintMaskPose=()=>{size();updateScene(0)};
     travel(1).catch`);
  if(level==='lite'){
    await p.context().setOffline(true);
    await p.evaluate(probe);
    await p.setContent(html,{timeout:90000});
  }else{
    await p.addInitScript({content:probe});
    await p.route('**/index.html*',r=>r.fulfill({body:html,contentType:'text/html'}));
    await p.goto(server.baseUrl+'/index.html?pier=high',{timeout:90000});
  }
  await p.waitForSelector('#curtain',{state:'hidden',timeout:90000});
  const dims=[[320,850],[360,800],[390,844],[430,932],[768,1024]];
  for(const [width,height] of [...dims.map(([w,h])=>[h,w]),...dims,[1366,768],[1440,900]]){
    await p.setViewportSize({width,height});
    if(level==='high'&&width===850){
      await p.waitForSelector('[data-ferry=ready]',{timeout:60000});
      await p.evaluate(()=>paintMaskPose());
      await p.waitForLoadState('networkidle');
      await p.waitForFunction(()=>hasNet(),null,{timeout:45000});
    }
    const m=await p.evaluate(()=>{
      paintMaskPose();
      const {maskPngDataUrl,...m}=__bk01Probe.measureTreeMask();
      return m;
    });
    console.log(level,m.width,m.height,m.fullFrameRatio,m.center40Ratio);
    assert.equal(m.passA4,true);
    if(width===390)assert.equal(await p.evaluate(()=>__bk01Probe.measureTreeMask(true).passA4),false);
  }
  await p.close();
 }
}finally{await browser.close();await server.close()}
