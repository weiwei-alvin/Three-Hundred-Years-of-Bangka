import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
console.log(browser.version());
try {
const p=await browser.newPage({viewport:{width:640,height:360}});
const errors=[],requests=[];
p.on('pageerror',e=>{console.error(e);errors.push(e.message)});p.on('console',msg=>{if(msg.type()==='warning')console.log(msg.text().slice(0,140))});
let fault='404',release;
await p.route('**/*',async r=>{
 const {origin,pathname}=new URL(r.request().url());
 requests.push(pathname);
 if(origin!=='http://localhost')return r.abort();
 if(pathname.endsWith('.glb')){
   console.log(fault,pathname);
   if(fault==='404')return r.fulfill({status:404});
   if(fault==='damage')return r.fulfill({body:'bad'});
   if(fault==='timeout'||fault==='late')await new Promise(resolve=>release=resolve);
 }
 return r.fulfill({contentType:pathname==='/'?'text/html':undefined,path:'.'+(pathname==='/'?'/index.html':pathname)});
});
await p.goto('http://localhost/');
console.log(requests);assert.equal(requests.filter(x=>x.endsWith('three.min.js')).length,1,'same-site r160');
const state=s=>p.waitForSelector('[data-ferry="'+s+'"]',{state:'attached',timeout:30000});
const clickFerry=async()=>{
 await p.mouse.click(320,215);
 await p.waitForSelector('#continue',{timeout:5000});
 assert.match(await p.innerText('#overlay h2'),/ferry/i);
 assert.equal(await p.innerText('#score'),'1/10');
 await p.click('.close');
};
await p.waitForSelector('#curtain',{state:'hidden'});
for(fault of ['404','damage','decoder','timeout']){
 if(fault==='decoder')await p.evaluate(()=>{window.decodeOriginal=FerryGLTF.GLTFLoader.prototype.parseAsync;FerryGLTF.GLTFLoader.prototype.parseAsync=async()=>{throw Error('DRACO decoder unavailable')}});
 if(fault!=='404')await p.click('#retry-ferry');
 await state('fallback');
 if(fault==='timeout')release();
 if(fault==='decoder')await p.evaluate(()=>FerryGLTF.GLTFLoader.prototype.parseAsync=window.decodeOriginal);
 await clickFerry();
}
fault='ok';
await p.click('#retry-ferry');
await state('ready');
await clickFerry();
await p.evaluate(()=>document.querySelector('#view canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
await state('canvas');
await clickFerry();
assert.deepEqual(errors,[]);
console.log('four failures, retry, Canvas, ferry 1/10 PASS');
fault='404';
await p.reload();
await state('fallback');
await clickFerry();
for(const id of ['banyan','thatched-hut','straw-shed','fishing-net','clay-pot','canoe','reeds','carrying-pole','sailboat']){
 await p.click('#book');
 await p.click('[data-id="act1-'+id+'"]');
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
 await p.mouse.click(320,180);
 if(await p.isVisible('#continue'))await p.click('.close');
 if(await p.isVisible('#next'))break;
}
assert.equal(await p.innerText('#score'),'6/10');
// Hold a real decoded result until after switching acts and observe disposal.
await p.evaluate(()=>{
 const proto=FerryGLTF.GLTFLoader.prototype,decode=proto.parseAsync;
 proto.parseAsync=async function(...args){
   const result=await decode.apply(this,args);
   result.scene.traverse(o=>o.geometry?.addEventListener('dispose',()=>window.disposed=true));
   await new Promise(r=>window.release=r);
   return result;
 };
});
fault='decode-delay';
await p.click('#retry-ferry');
await p.waitForFunction(()=>!!window.release);
await p.click('#next');
await p.waitForFunction(()=>document.querySelector('#epoch').textContent.startsWith('Act 2'));
const count=requests.length;
await p.evaluate(()=>window.release());
await p.waitForFunction(()=>window.disposed);
await p.waitForSelector('#curtain',{state:'hidden'});
await state('simple');
assert.equal(requests.length,count);
assert.equal(await p.innerText('#score'),'0/10');
assert.deepEqual(errors,[]);
console.log('late decoded geometry disposed in Act 2, zero new requests, score 0/10 PASS');
} finally {await browser.close()}
