import {chromium} from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {startServer} from '../bk01/server.mjs';

// Enter each act without changing a card, score or renderer. The production
// navigation, routes and transition timers are tested separately.
const shots=process.env.SHOTS;
const server=await startServer();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
 args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-compositing','--disable-accelerated-2d-canvas']});
try{
 for(const mode of process.argv.slice(2).length?process.argv.slice(2):['high','lite']){
  const offline=mode==='lite',errors=[];
  const p=await browser.newPage({viewport:shots?{width:1120,height:680}:{width:640,height:390},
    deviceScaleFactor:shots?1:.5});
  p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('request',r=>{if(/^https?:/.test(r.url())&&(offline||!r.url().startsWith(server.baseUrl)))errors.push(r.url())});
  const html=fs.readFileSync(offline?'dist/bangka-lite.html':'index.html','utf8')
    .replace('travel(1).catch',`
      // Sample at 16 ms per frame so software-renderer latency cannot advance
      // the temple's 4 s automatic pan while Playwright moves the pointer.
      const nativeFrame=window.requestAnimationFrame;
      let frameTime=0,paused=false;
      window.requestAnimationFrame=cb=>nativeFrame(function sample(t){
        if(cb!==frame)return cb(t);
        if(paused)return nativeFrame(sample);
        cb(frameTime+=16)
      });
      window.visitAct=n=>{paused=false;return travel(n)};
      window.freezeView=()=>{paused=true;updateScene(0);draw()};
      window.clearance=(x,z)=>{
        if(!allowed(x,z))throw Error('invalid test position');
        const saved=camera.position.clone(),owned=[];
        camera.position.set(x,1.8,z);
        try{
          const city=cityView(owned);
          city.updateMatrixWorld(true);
          return [[1,0],[-1,0],[0,1],[0,-1]].every(([dx,dz])=>
            !new T.Raycaster(camera.position,V(dx,0,dz),0,1).intersectObject(city,true).length)
        }finally{
          camera.position.copy(saved);
          for(const o of owned)o.dispose()
        }
      };
      window.frameScene=()=>({scene,camera,renderer:render});
      travel(1).catch`);
  if(offline){
    await p.context().setOffline(true);
    await p.setContent(html,{waitUntil:'domcontentloaded',timeout:90000});
  }else{
    if(mode==='high')await p.addInitScript(()=>{
      window.invites=new Map();
      window.bangkaResidents=invitation=>invites.set(invitation.act,invitation);
    });
    await p.route('**/index.html*',r=>r.fulfill({body:html,contentType:'text/html'}));
    await p.goto(server.baseUrl+'/index.html?pier='+mode,{timeout:90000});
  }
  await p.waitForSelector('#curtain',{state:'hidden',timeout:90000});
  if(!offline)await p.waitForSelector('[data-ferry=ready]',{timeout:90000});
  const shot=async name=>{if(shots)await p.screenshot({path:shots+'/'+mode+'-'+name+'.jpg',quality:94,timeout:90000})};
  for(let act=1;act<=(process.env.BANK_ONLY?1:4);act++){
    if(act>1)await p.evaluate(a=>visitAct(a),act);
    if(mode==='high'){
      await p.waitForFunction(n=>window.invites?.get(n),act,{timeout:45000});
      const cast=await p.evaluate(()=>{
        return [...invites].map(([n,{signal,slots}])=>({
          act:n,expired:signal.aborted,slots:slots.map(s=>s.id)
        }));
      });
      assert.equal(cast.length,act);
      assert.ok(cast.every(v=>v.expired===(v.act!==act)&&v.slots.length>0));
      console.log('invited',cast[act-1]);
    }
    await p.evaluate(()=>freezeView());
    const light=await p.evaluate(()=>{
      const {scene,renderer}=frameScene();
      const key=scene.children.find(x=>x.isDirectionalLight);
      return {sun:key.color.toArray(),sky:scene.children.find(x=>x.isHemisphereLight).color.toArray(),
        direction:key.position.toArray(),mist:scene.fog.density,calls:renderer.info.render.calls};
    });
    console.log(mode,act,light);
    await shot(act);
    // Inspect the actual diffuse maps sent to Three.js. Ignore card sprites.
    const details=await p.evaluate(()=>{
      const textures=new Map();
      frameScene().scene.traverse(o=>{
        const map=o.material?.map;
        if(!o.isMesh||!o.material.isMeshLambertMaterial||!map?.image?.getContext||textures.has(map))return;
        const {width:w,height:h}=map.image;
        const pixels=map.image.getContext('2d').getImageData(0,0,w,h).data;
        const tones=new Set();
        for(let k=0;k<pixels.length;k+=16)tones.add(pixels[k]);
        textures.set(map,[w,h,tones.size]);
      });
      return [...textures.values()];
    });
    console.log('diffuse maps',details);
    assert.ok(details.filter(([,h,n])=>h>=256&&n>=40).length>=(act>2?3:2),'fine grain on timber, ground and masonry');
    if(offline&&act===1){
      const surfaces=await p.evaluate(()=>{
        let straw=0,wood=0;
        frameScene().scene.traverse(o=>{
          if(o.userData.item?.id!=='act1-thatched-hut'||!o.material?.map)return;
          const uv=o.geometry.attributes.uv;
          for(let i=0;i<uv.count;i++){
            if(uv.getY(i)<.5)straw++;
            else if(uv.getX(i)!==Math.fround(.03))wood++;
          }
        });
        return {straw,wood};
      });
      console.log('hut mapped vertices',surfaces);
      assert.ok(surfaces.straw>=6&&surfaces.wood>=6);
    }
    const [r,,b]=light.sun;
    if(act===1){
      assert.ok(r>2*b&&light.direction[1]<Math.abs(light.direction[2]),'warm low morning key');
      if(mode==='high'){
        // Look at the same patch of river from two angles. Only the first
        // reflected ray crosses the red sail; a painted-on stain fails.
        const warmth=await p.evaluate(()=>{
          const {scene,renderer}=frameScene(),T=window.THREE;
          const river=scene.children.find(o=>o.material?.uniforms?.rich);
          const target=new T.WebGLRenderTarget(16,16);
          const waterOnly=new T.Scene(),camera=new T.PerspectiveCamera(6,1,.05,60);
          waterOnly.add(river.clone());
          const previous=renderer.getRenderTarget();
          try{
            renderer.setRenderTarget(target);
            return [9.5,14.5].map(x=>{
              camera.position.set(x,3,-6);camera.lookAt(9.5,-.17,-10);
              renderer.render(waterOnly,camera);
              const bytes=new Uint8Array(16*16*4);
              renderer.readRenderTargetPixels(target,0,0,16,16,bytes);
              let r=0,g=0;
              for(let i=0;i<bytes.length;i+=4){r+=bytes[i];g+=bytes[i+1]}
              return r/Math.max(g,1);
            });
          }finally{renderer.setRenderTarget(previous);target.dispose()}
        });
        console.log('sail and open water R/G',warmth);
        assert.ok(warmth[0]-warmth[1]>.32,'sail reflection follows sightline');
      }
    }
    if(act===2)assert.ok(light.sky[2]>light.sky[0]&&light.mist>.03,'indigo temple dusk');
    if(act===3)assert.ok(light.direction[1]>Math.abs(light.direction[0])&&b>.65*r,'midday sun');
    if(act===4)assert.ok(light.sky[2]>light.sky[0]&&b>r,'cool market sky and key');
    assert.equal(await p.textContent('#score'),'0/10');
    assert.deepEqual(errors,[]);
    const pose=()=>p.evaluate(()=>{const c=frameScene().camera;return [...c.position.toArray(),...c.quaternion.toArray(),c.fov]});
    const before=await pose();
    assert.equal(await p.getByRole('button',{name:/今昔對照/}).count(),1,'comparison entry');
    await p.locator('#compare').click({timeout:60000});
    await p.locator('#comparison[open]').waitFor({timeout:60000});
    if(act===2)assert.match(await p.textContent('#compare-hint'),/建寺傳說.*1738 動工.*1740 本殿落成/);
    const delta=await p.evaluate(()=>{
      const samples=[...document.querySelectorAll('#comparison canvas')].map(el=>{
        const c=document.createElement('canvas').getContext('2d');
        c.drawImage(el,0,0,64,48);
        return c.getImageData(0,0,64,48).data;
      });
      const [a,b]=samples;
      return a.reduce((sum,x,i)=>sum+Math.abs(x-b[i]),0)/a.length;
    });
    assert.ok(delta>5,'modern and historic images differ');
    await shot(act+'-split');
    const slider=p.getByRole('slider');
    for(const [key,val] of [['Home','0'],['End','100']]){
      await slider.press(key);
      assert.equal(await slider.inputValue(),val);
    }
    await p.keyboard.press('Escape');
    await p.waitForSelector('#comparison',{state:'hidden'});
    assert.deepEqual(await pose(),before);
    assert.equal(await p.textContent('#score'),'0/10');
    assert.deepEqual(errors,[]);
    console.log('comparison',act,delta);
    if(act===2)assert.equal(await p.evaluate(()=>clearance(14,12)),true,'clear modern plaza');
    if(act===3)assert.equal(await p.evaluate(()=>clearance(6.8,6)),true,'clear modern arcade');
  }
  await p.close();
 }
}finally{await browser.close();await server.close()}
