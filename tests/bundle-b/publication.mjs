import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cpSync,mkdtempSync,readFileSync,readdirSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';

const dir=mkdtempSync(join(tmpdir(),'pier-publication-'));
const digest=file=>createHash('sha256').update(readFileSync(join(dir,file))).digest('hex');
const snapshot=()=>Object.fromEntries(['index.html',...['assets/pier','dist','docs/bangka-3d/pier'].flatMap(folder=>
 readdirSync(join(dir,folder)).sort().map(name=>join(folder,name)))].map(file=>[file,digest(file)]));
const cases=[
 ['credit marker',{},'/*missing-marker*/'],
 ['cost',{cost:1}],['license',{license:'unknown'}],['license',{license:'CC BY-NC'}],
 ['author',{author:''}],['texture',{texture:false}],['period',{period:'1900'}],
 ['id',{id:''}],['duplicate',{}],['GLB',{}],['fallback',{fallback:''}],['budget',{}],
 ['lite',{}],['preview',{}]
];
try{
 for(const path of ['index.html','pipeline/pier','scripts/build-bk04.mjs','tests/bk01/server.mjs',
   'tests/bundle-b/walk.mjs','vendor','assets/pier','dist','docs/bangka-3d/pier'])
   cpSync(path,join(dir,path),{recursive:true});
 symlinkSync(resolve('node_modules'),join(dir,'node_modules'),'dir');
 const original=JSON.parse(readFileSync('pipeline/pier/source.json'));
 const html=readFileSync('index.html','utf8'),script=readFileSync('pipeline/pier/pier.py','utf8');
 for(const [key,patch,marker] of cases){
   const source={...original,title:'審查用第二版棧道',...patch};
   writeFileSync(join(dir,'pipeline/pier/source.json'),JSON.stringify(key==='duplicate'?[source,source]:source));
   writeFileSync(join(dir,'index.html'),marker?html.replace('/*generated-pier*/',marker):
     key==='lite'?html.replace('function loadThree()','function absent()'):html);
   writeFileSync(join(dir,'pipeline/pier/pier.py'),key==='GLB'?script+"\nopen(out,'wb').write(b'bad')\n":
     key==='budget'?script.replace('tau*i/16','tau*i/48').replace('range(49)','range(145)'):script);
   const before=snapshot();
   if(marker)console.log('baseline',before);
   const result=spawnSync(process.execPath,['pipeline/pier/build.mjs'],{cwd:dir,encoding:'utf8',
     env:{...process.env,CHROME_PATH:join(dir,'missing-browser')}});
   assert.equal(result.status,1,result.stderr);
   assert.deepEqual(snapshot(),before,key+' modified a previous release');
   const diagnostic=result.stderr.split('\n').find(line=>line.includes(original.id)&&
     line.includes(original.fallback)&&line.includes(key));
   assert.ok(diagnostic,key+' '+result.stdout+result.stderr);
   console.log(JSON.stringify(patch),'refused, unchanged',Object.keys(before).length,'files:',diagnostic);
 }
 // Reopen exactly the retained package once, after the last failure.
 if(process.argv.includes('--reopen')){
   const run=(file,...args)=>{
     const result=spawnSync(process.execPath,[file,...args],{cwd:dir,encoding:'utf8'});
     assert.equal(result.status,0,result.stderr);
     console.log(result.stdout);
   };
   run('scripts/build-bk04.mjs','--check');
   run('tests/bundle-b/walk.mjs');
   run('pipeline/pier/build.mjs');
   for(const file of ['index.html','dist/bangka-lite.html','assets/pier/manifest.json'])
     assert.ok(readFileSync(join(dir,file),'utf8').includes('審查用第二版棧道'),file);
   run('scripts/build-bk04.mjs','--check');
   console.log('new title published in full, lite and asset manifest');
 }
}finally{rmSync(dir,{recursive:true,force:true})}
