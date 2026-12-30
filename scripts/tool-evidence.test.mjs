import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync,rmSync,mkdirSync,symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {required,verify} from './verify-tool-evidence.mjs'

const cli=fileURLToPath(new URL('./verify-tool-evidence.mjs',import.meta.url))
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
function commit(){git('add','-A');git('commit','-qm','fixture');return git('rev-parse','HEAD')}
function repo(fn){
  const prev=process.cwd(),dir=mkdtempSync(tmpdir()+'/bk-test-')
  try{
    process.chdir(dir)
    git('init','-q');git('config','user.name','Fixture');git('config','user.email','test@example.org')
    writeFileSync('README.md','test')
    fn(commit())
  }finally{process.chdir(prev);rmSync(dir,{recursive:true,force:true})}
}
test('ticket coverage',()=>{
  for(let i=1;i<=38;i++){
    const tools=required('BK-'+String(i).padStart(2,'0'))
    assert(tools.includes('git')&&tools.length>=2)
  }
  assert.deepEqual(required('BK-38'),['git','playwright'])
  assert.throws(()=>required('BK-39'))
  assert(required('BK-07').includes('device'))
  assert(required('BK-06').includes('blender'))
  assert(required('BK-03').includes('gltf-validator'))
})
test('admin only and missing ticket',()=>repo(base=>{
  writeFileSync('Prompt-Use.md','example');commit()
  assert.match(verify(base),/administrative/)
  assert.throws(()=>verify(base,'BK-02'),/missing new/)
  writeFileSync('index.html','game');commit()
  assert.throws(()=>verify(base),/missing BK/)
  assert.throws(()=>verify(base,'BK-01'),/missing new/)
}))
function scenario(base,role='implementation'){
  mkdirSync('node_modules/playwright',{recursive:true})
  writeFileSync('node_modules/playwright/index.js',"module.exports='synthetic fixture only'")
  writeFileSync('fixture.mjs',"import mock from 'playwright';console.log(mock)")
  writeFileSync('unused.mjs',"console.log('not a test')")
  writeFileSync('index.html','game')
  const source=commit()
  writeFileSync('Prompt-Use.md','### BK-02 | '+role+' | '+source+'\n指令摘要：測試隔離的工具紀錄功能\n執行結果：這是測試資料\n')
  const dir='docs/bangka-3d/evidence/BK-02/'+role+'/'
  function run(...args){
    execFileSync(process.execPath,[cli,'--record','BK-02',role,'tester',...args],
      {env:{...process.env,IMPLEMENTER:'builder'},stdio:'pipe'})
  }
  run('git',git('--version'),'git','rev-parse','HEAD')
  assert.throws(()=>run('playwright','fixture','node','absent.mjs'))
  assert.throws(()=>run('playwright','fixture','node','unused.mjs'))
  run('playwright','fixture','node','fixture.mjs')
  if(role==='review'){
    mkdirSync('docs/bangka-3d/reviews',{recursive:true})
    writeFileSync('docs/bangka-3d/reviews/BK-02-review.md',source)
  }
  commit()
  const compare=role==='review'?source:base
  assert.match(verify(compare),/verified/)
  return {dir,compare}
}
for(const kind of ['missing prompt','wrong prompt','missing tool','FAIL','BLOCKED','NOT RUN','N/A','hash','stale','symlink','traversal','revision','self review','device missing','extra ticket']){
  test(kind,()=>repo(base=>{
    const {dir,compare}=scenario(base,kind==='self review'?'review':'implementation')
    const file=dir+'manifest.json',m=JSON.parse(readFileSync(file)),row=m.runs[1]
    if(kind==='extra ticket'||kind==='device missing'){
      assert.throws(()=>verify(compare,kind==='extra ticket'?'BK-03':'BK-07'),/missing new/)
      return
    }
    if(kind==='missing prompt')rmSync('Prompt-Use.md')
    else if(kind==='wrong prompt')writeFileSync('Prompt-Use.md','### BK-01 | implementation | '+m.source)
    else if(kind==='missing tool')m.runs.pop()
    else if(kind==='self review')m.implementer=m.actor
    else if(kind==='stale')writeFileSync('index.html','new')
    else if(kind==='hash')writeFileSync(dir+row.file,'tampered')
    else if(kind==='symlink'){rmSync(dir+row.file);symlinkSync('git.json',dir+row.file)}
    else if(kind==='traversal')row.file='../git.json'
    else if(kind==='revision')row.source='a'.repeat(40)
    else row.status=kind
    writeFileSync(file,JSON.stringify(m));commit()
    assert.throws(()=>verify(compare))
  }))
}
