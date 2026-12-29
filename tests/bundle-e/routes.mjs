import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {startServer} from '../bk01/server.mjs';

const order= {
  1: [
    'act1-ferry',
    'act1-sailboat',
    'act1-reeds',
    'act1-canoe',
    'act1-fishing-net',
    'act1-clay-pot',
    'act1-carrying-pole',
    'act1-banyan',
    'act1-thatched-hut',
    'act1-straw-shed',
  ],
  2: [
    'act2-incense-pouch',
    'act2-incense-burner',
    'act2-temple',
    'act2-stone-lion',
    'act2-dragon-pillar',
    'act2-fortune-sticks',
    'act2-lantern',
    'act2-herb-stall',
    'act2-altar-table',
    'act2-stage',
  ],
  3: [
    'act3-well',
    'act3-sedan-chair',
    'act3-tea-shop',
    'act3-rice-sack',
    'act3-abacus',
    'act3-shophouse',
    'act3-arcade',
    'act3-red-brick',
    'act3-signboard',
    'act3-oil-lamp',
  ],
  4: [
    'act4-red-house',
    'act4-tram-track',
    'act4-postbox',
    'act4-rickshaw',
    'act4-bicycle',
    'act4-advertising-tower',
    'act4-cafe',
    'act4-street-lamp',
    'act4-stall',
    'act4-market',
  ],
};
const baseline=JSON.parse(fs.readFileSync('docs/bangka-3d/bk01/inventory-40-cards.json')).cards;
const data=file=>JSON.parse(fs.readFileSync(file,'utf8').match(/^const DATA=(.*);$/m)[1]);
const lite='dist/bangka-lite.html';
assert.deepEqual(data(lite),data('index.html'));
assert.equal(new Set(data(lite).cards.map(c=>c.id)).size,40);
const server=await startServer();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
 args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-compositing']});
console.log(browser.version());
try{
for(const version of process.argv.length>2?process.argv.slice(2):['web','lite']){
 const offline=version==='lite',errors=[],external=[];
 const p=await browser.newPage({viewport:{width:640,height:360},hasTouch:true,deviceScaleFactor:.25});
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('request',r=>{if(/^https?:/.test(r.url())&&(offline||!r.url().startsWith(server.baseUrl)))external.push(r.url())});
 if(offline)await p.context().setOffline(true);
 await p.addInitScript({path:'tests/bk01/probe.js'});
 const start=Date.now();
 if(offline&&process.env.OFFLINE_CONTENT){
   // Managed Chromium may prohibit file: navigation. Use the same offline
   // document injection as the river mask suite, without changing its bytes.
   await p.evaluate(fs.readFileSync('tests/bk01/probe.js','utf8'));
   await p.setContent(fs.readFileSync(lite,'utf8'),{waitUntil:'domcontentloaded',timeout:120000});
 }else await p.goto(offline?pathToFileURL(lite).href:server.baseUrl+'/?pier=high',{waitUntil:'domcontentloaded',timeout:120000});
 const click=sel=>p.evaluate(s=>document.querySelector(s).click(),sel);
 const ready=(act=1)=>p.waitForFunction(a=>document.querySelector('#curtain').hidden&&document.querySelector('#epoch').textContent.startsWith('Act '+a),act,{timeout:120000});
 await ready();
 console.log(version,'opening ms',Date.now()-start);
 for(const total of [24,40]){
   const visited=new Set();
   for(let act=1;act<=4;act++){
     await ready(act);
     const cards=order[act].map(id=>baseline.find(c=>c.id===id)).slice(0,total/4);
     for(const [idx,c] of cards.entries()){
       let opened=false;
       for(const key of [null,'w','w','d','w','a','w','d','s','w','a','w']){
         if(key){
           await p.keyboard.down(key);
           await p.evaluate(()=>new Promise(done=>{
             let count=4;
             function frame(){if(--count)requestAnimationFrame(frame);else done()}
             requestAnimationFrame(frame)
           }));
           await p.keyboard.up(key);
         }
         await p.evaluate(id=>{
           document.querySelector('#book').click();
           const row=document.querySelector('[data-id="'+id+'"]');
           if(!row?.textContent.includes('Locate'))throw Error('missing Locate '+id);
           row.click();
           return new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
         },c.id);
         const {ok,recommended}=await p.evaluate(id=>__bk01Probe.inspectClickTarget(id),c.id);
         if(!ok)continue;
         await p.mouse.click(recommended.x,recommended.y);
         const actual=await p.evaluate(()=>{
           const q=s=>document.querySelector('#content '+s);
           if(document.querySelector('#overlay').hidden)return null;
           return [q('h2').firstChild.textContent.trim(),q('em').textContent,q('[lang=ja]').textContent,
             q('[lang=zh-Hant]').textContent,q('p.sep').textContent,q('p.sep+p').textContent,q('.note').lastChild.textContent];
         });
         if(!actual)continue;
         if(actual[0]!==c.en&&visited.has(actual[0])){await click('#continue');continue}
         assert.deepEqual(actual,[c.en,c.pos,c.ja,c.zh,c.def_en,c.def_zh,c.dom_note_body],c.id);
         assert.equal(await p.textContent('#score'),(idx+1)+'/10');
         assert.equal(await p.getAttribute('#next','hidden')===null,idx>=5);
         visited.add(c.en);
         await click('#continue');opened=true;
         break;
       }
       assert.ok(opened,c.id);
       console.log(version,total,c.id);
     }
     if(act!==4||total===24)await click('#next');
   }
   const settlement=await p.textContent('#curtain p');
   assert.equal(settlement,total+' / 40 found');
   console.log(version,settlement);
   if(total===24)await click('#restart');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log(version,'zero external requests / page errors');
 await p.close();
}
}finally{await browser.close();await server.close()}
