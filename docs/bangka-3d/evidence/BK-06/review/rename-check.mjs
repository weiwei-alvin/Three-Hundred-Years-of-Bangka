import {publish} from '../../../../../pipeline/pier/build.mjs';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const original=process.cwd();
const temporary=mkdtempSync(join(tmpdir(),'bk06-real-rename-'));
try {
  process.chdir(temporary);
  for(const path of ['assets/pier','candidate/assets/pier'])mkdirSync(path,{recursive:true});
  writeFileSync('assets/pier/high.glb','previous');
  writeFileSync('candidate/assets/pier/high.glb','replacement');
  writeFileSync('candidate/assets/pier/new.png','added');
  assert.throws(()=>publish('candidate',['assets/pier/high.glb','assets/pier/new.png','assets/pier/missing.png']),{code:'ENOENT'});
  assert.equal(readFileSync('assets/pier/high.glb','utf8'),'previous');
  assert.equal(existsSync('assets/pier/new.png'),false);
  assert.equal(readdirSync('.').filter(x=>x.startsWith('.pier-backup')).length,0);
  console.log('real fs.renameSync: third source absent (ENOENT); first restored, second removed, backup cleaned');
} finally {
  process.chdir(original);
  rmSync(temporary,{recursive:true,force:true});
}
