import {chromium} from 'playwright';
import {startServer} from '../bk01/server.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const server=await startServer();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
console.log(browser.version());
try{
 for(const level of ['lite','high','low']){
   const p=await browser.newPage({viewport:{width:640,height:360}});
   const errors=[],requests=[];
   p.on('pageerror',e=>errors.push(String(e)));
   p.on('request',r=>requests.push(r.url()));
   if(level==='lite'){
     await p.context().setOffline(true);
     await p.setContent(readFileSync('dist/bangka-lite.html','utf8'));
   }else await p.goto(server.baseUrl+'/?pier='+level);
   await p.waitForSelector('#curtain',{state:'hidden'});
   if(level!=='lite'){
     await p.waitForSelector('[data-ferry="ready"]',{timeout:10000});
     assert.deepEqual(requests.filter(r=>r.endsWith('.glb')),[server.baseUrl+'/assets/pier/'+level+'.glb']);
   }else assert.equal(requests.length,0);
   await p.click('#help');
   assert.match(await p.innerText('#overlay'),/河岸濕木棧道|渡口簡模/);
   await p.click('.close');
   for(let i=0;i<2;i++){
     await p.mouse.click(320,215);
     await p.waitForSelector('#continue',{timeout:5000});
     assert.match(await p.innerText('#overlay h2'),/ferry pier/);
     assert.equal(await p.innerText('#score'),'1/10');
     await p.click('.close');
   }
   console.log(level,'ferry twice 1/10',requests);
   if(level!=='lite'){
     await p.evaluate(()=>{
       const proto=THREE.PerspectiveCamera.prototype,original=proto.updateMatrixWorld;
       proto.updateMatrixWorld=function(...args){window.pose=this.position.toArray();return original.apply(this,args)};
     });
     const shot=async(name)=>{
       if(process.env.PREVIEW)await p.screenshot({path:process.env.PREVIEW+'/'+level+'-'+name+'.png'});
     };
     await shot('start');
     await p.keyboard.down('Shift');
     await p.keyboard.down('w');
     await p.waitForFunction(()=>window.pose?.[2]<-1.8,null,{timeout:60000});
     await p.keyboard.up('w');
     await p.mouse.move(320,143);await p.mouse.down();await p.mouse.move(320,223);await p.mouse.up();
     await shot('board');
     await p.keyboard.down('w');
     await p.waitForFunction(()=>window.pose[2]<-13.87,null,{timeout:60000});
     await p.waitForTimeout(800);
     await p.keyboard.up('w');
     await p.keyboard.down('d');
     await p.waitForFunction(()=>window.pose[0]>.6);
     await p.waitForTimeout(800);
     await p.keyboard.up('d');
     const pos=await p.evaluate(()=>window.pose);
     assert.ok(pos[0]<=1.13&&pos[2]>=-14.37);
     console.log(level,'legal endpoint',pos);
     await shot('end');
   }
   assert.deepEqual(errors,[]);
   await p.close();
 }
}finally{await browser.close();await server.close()}
