import assert from 'node:assert/strict';
import fs from 'node:fs';
const baseline='docs/bangka-3d/evidence/BK-11/implementation/matrix.txt';
function samples(file){
  const entries=new Map();
  for(const row of fs.readFileSync(file,'utf8').split('\n')){
    const [mode,w,h,frame,center]=row.split(' ');
    if(['high','lite'].includes(mode)&&Number(w)>0)
      entries.set(mode+' '+w+'x'+h,[Number(frame),Number(center)]);
  }
  return entries;
}
const reference=samples(baseline),current=samples(process.argv[2]);
assert.equal(reference.size,24);
assert.equal(current.size,24);
for(const [key,[frame,center]] of reference){
  const [full,middle]=current.get(key);
  assert.ok(full<=.30&&middle<=.10,key);
  // Same geometry and camera: allow subpixel rasterization differences.
  assert.ok(Math.abs(full-frame)<.0001&&Math.abs(middle-center)<.0001,key+' silhouette drift');
}
console.log('24/24 masks within 0.0001 of BK-11, 390x844',current.get('high 390x844'));
