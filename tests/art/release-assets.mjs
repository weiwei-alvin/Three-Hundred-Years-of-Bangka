// Validate published meshes and their reproducible source/fixture variants.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateBytes} from 'gltf-validator';

const files=['assets/ferry.glb'];
for(const dir of ['gear','pier','shelters']){
  const root='assets/'+dir+'/';
  files.push(...readdirSync(root).filter(f=>f.endsWith('.glb')).sort().map(f=>root+f));
}
files.push('pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb');
for(const uri of files){
  const bytes=readFileSync(uri);
  const {issues}=await validateBytes(bytes,{uri});
  console.log(uri,createHash('sha256').update(bytes).digest('hex'),
    {errors:issues.numErrors,warnings:issues.numWarnings});
  assert.equal(issues.numErrors,0,JSON.stringify(issues.messages.slice(0,3)));
}
console.log(files.length,'validated');
