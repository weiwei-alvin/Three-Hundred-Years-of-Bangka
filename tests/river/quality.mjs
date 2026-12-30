import assert from 'node:assert/strict';
import fs from 'node:fs';
const html=fs.readFileSync('index.html','utf8');
const code=html.match(/\/\* quality rules \*\/([\s\S]*?)\/\* end quality rules \*\//);
assert.ok(code,'quality rules missing');
const {lodFor,qualityMonitor}=Function(code[1]+';return {lodFor,qualityMonitor}')();
const sequence=[47,49,47,53,50,44,43,159,170,177,159,150,143,43];
let level=0;
assert.deepEqual(sequence.map(px=>level=lodFor(px,level)),[0,0,0,1,1,1,0,1,1,2,2,2,1,0]);
for(const fps of [24,30,55]){
 const monitor=qualityMonitor(fps);
 const seconds=(n,dt)=>{for(let i=0;i<n/dt;i++)monitor.tick(dt);return monitor.step};
 assert.equal(seconds(3,.1),0);
 assert.equal(seconds(3,.01),0);
 assert.equal(seconds(3,.1),0);
 assert.equal(seconds(3,.1),1);
 assert.equal(seconds(6,.1),2);
 assert.equal(seconds(6,.1),3);
 assert.equal(seconds(6,.01),3);
 assert.equal(seconds(6,.1),3);
 console.log('threshold',fps,'passed');
}
