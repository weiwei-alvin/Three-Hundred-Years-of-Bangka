import {validateBytes} from 'gltf-validator';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
for(const path of process.argv.length>2?process.argv.slice(2):['assets/ferry.glb']){
 const {issues,info}=await validateBytes(readFileSync(path));
 console.log(path,issues,info.totalTriangleCount);
 assert.equal(issues.numErrors+issues.numWarnings,0);
}
