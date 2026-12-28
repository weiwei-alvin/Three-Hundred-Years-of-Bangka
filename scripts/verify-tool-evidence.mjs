import {execFileSync as exec} from 'node:child_process'
import {createHash} from 'node:crypto'
import {tmpdir} from "node:os"
import {readdirSync,mkdtempSync,rmSync,readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const modules={playwright:["playwright","playwright-core","@playwright/test"],"gltf-validator":["gltf-validator"],"gltf-transform":["@gltf-transform/core"]}
const rules=JSON.parse(readFileSync(new URL('./tool-requirements.json',import.meta.url)))
const root='docs/bangka-3d/evidence/'
const git=(...args)=>exec('git',args,{maxBuffer:64*1024*1024})
const lines=(...args)=>git(...args).toString().split('\0').filter(Boolean)
const hash=b=>createHash('sha256').update(b).digest('hex')
const ticket=/^BK-(0[1-9]|[12]\d|3[0-7])$/
const full=/^[0-9a-f]{40}$/
const text=x=>typeof x==='string' && x.trim().length>0
const manual=['device','provenance','spector']
export function required(id){
  assert(ticket.test(id),'Invalid ticket '+id)
  const n=Number(id.slice(3))
  return Object.keys(rules).filter(k=>rules[k].some(r=>{
    const [a,b=a]=r.split('-').map(Number)
    return n>=a && n<=b
  }))
}
function probe(id){
  let failed=false
  for(const k of required(id)){
    if(manual.includes(k)){console.log('Manual evidence needed:',k);continue}
    try{
      const v=k==='gltf-validator'?exec('node',['-p',"require('gltf-validator').version()"]):exec(k,['--version'])
      console.log(k,v.toString().split('\n')[0])
    }catch{failed=true;console.error('BLOCKED',k)}
  }
  if(failed)process.exitCode=1
}
const changes=(from,to)=>lines('diff','--no-renames','--name-only','-z',from,to,'--')
const review=/^docs\/bangka-3d\/reviews\/(BK-\d\d)[^/]*\.md$/
const admin=p=>/^(AGENTS|README|Prompt-Use|LICENSE|CONTRIBUTING)\.md$/.test(p)||
 /^docs\/bangka-3d\/[^/]+\.md$/.test(p)||
 /^scripts\/(verify-environment\.sh|tool-requirements\.json|verify-tool-evidence\.mjs|tool-evidence\.test\.mjs)$/.test(p)||
 p==='.github/workflows/tool-evidence.yml'
const isRecord=p=>p==="Prompt-Use.md"||p.startsWith(root)||review.test(p)
function blob(p){
  assert(/^[\w./-]+$/.test(p)&&!p.split('/').some(s=>!s||s==='.'||s==='..'),'unsafe path '+p)
  assert(/^100(644|755) blob /.test(git('ls-tree','HEAD','--',p).toString()),'missing or nonregular '+p)
  return git('show','HEAD:'+p)
}
function checkRow(row,dir,tool,local=false){
  assert(row.status==='PASS' && text(row.version)&&text(row.command),tool+' missing version, command or PASS')
  assert(text(row.file)&&!row.file.includes('/')&&row.file!=='manifest.json','bad artifact name')
  const raw=local?readFileSync(dir+row.file):blob(dir+row.file)
  assert(raw.toString().trim() && hash(raw)===row.sha256,'empty or mismatched '+row.file)
  if(manual.includes(tool)){
    assert(text(row.operator)&&text(row.observation),tool+' needs operator and observation')
    if(tool==='device')assert(row.physical===true&&['model','os','browser','orientation'].every(k=>text(row[k])),'physical device required')
  }else{
    assert(allowed(tool,row.command.split(' ')),'unsupported command')
    const log=JSON.parse(raw)
    if(row.command.startsWith('node '))assert(modules[tool].includes(log.loaded),'tool module not loaded')
    assert(log.tool===tool&&log.command===row.command&&log.version===row.version&&
      log.exitCode===0&&text(log.output)&&log.source===row.source,tool+' invalid run')
    assert(!/(^|\s)(--version|--help|-V)(\s|$)/.test(row.command),'probe only')
    if(tool==='git')assert(log.output.trim()===row.source,'incorrect git revision')
  }
}
export function verify(base,label=''){
  assert(text(base)&&!base.startsWith('-'),'provide base ref')
  const start=git('merge-base',base,'HEAD').toString().trim()
  const paths=changes(start,'HEAD')
  const prompt='Prompt-Use.md'
  const prior=lines('ls-tree','--name-only','-z',start,'--',prompt).length?git('show',start+':'+prompt).toString():''
  const current=paths.includes(prompt)?blob(prompt).toString():prior
  assert(current.startsWith(prior.trimEnd()),'preserve existing Prompt-Use.md entries')
  const additions=current.slice(prior.trimEnd().length).split(/^### /m).slice(1)
  const work=paths.filter(p=>!admin(p)&&!isRecord(p))
  const ids=new Set(label.toUpperCase().match(/BK-\d{2}(?!\d)/g)||[])
  const roles=new Map()
  for(const match of label.matchAll(/(?:^|\s)review\/(bk-\d{2})/ig))need(match[1].toUpperCase(),'review')
  function need(id,r){required(id);ids.add(id);roles.set(id,new Set([...(roles.get(id)||[]),r]))}
  for(const p of paths){
    if(p.startsWith('docs/bangka-3d/reviews/')&&!review.test(p)&&p.endsWith('.md'))throw Error('use BK-XX-review.md')
    const match=p.match(review)
    if(match){need(match[1],'review');continue}
    if(p.startsWith(root)){
      const [id,r]=p.slice(root.length).split('/')
      assert(['implementation','review'].includes(r),'invalid role')
      need(id,r)
    }else if(!admin(p)){
      for(const id of p.toUpperCase().match(/BK-?\d{2}(?!\d)/g)||[])ids.add('BK-'+id.slice(-2))
    }
  }
  if(!ids.size){assert(!work.length,'missing BK-XX ticket and evidence');return 'administrative changes only'}
  for(const id of ids){
    if(work.length||!roles.has(id))need(id,'implementation')
    for(const role of roles.get(id)){
      const dir=root+id+'/'+role+'/'
      const path=dir+'manifest.json'
      assert(paths.includes(path),'missing new '+path)
      const m=JSON.parse(blob(path))
      assert(m.ticket===id&&m.role===role&&full.test(m.source)&&text(m.actor),'invalid manifest '+path)
      const header=[id,role,m.source].join(' | ')
      assert(additions.some(block=>{
        const [title,request,result]=block.trim().split(/\r?\n/)
        return title===header && /^指令摘要：[^<\s].{7,}$/u.test(request)&&/^執行結果：[^<\s].{4,}$/u.test(result)
      }),'missing new Prompt-Use.md entry for '+header)
      git('merge-base','--is-ancestor',m.source,'HEAD')
      assert(!changes(m.source,'HEAD').some(p=>!isRecord(p)),'stale evidence '+id)
      assert(Array.isArray(m.runs),'runs required')
      const files=new Set()
      const tools=new Set(required(id))
      if(work.some(p=>/\.(glb|gltf)$/i.test(p)))tools.add('gltf-validator')
      if(work.some(p=>/\.blend$/i.test(p)))tools.add('blender')
      if(work.some(p=>/\.(html?|js|mjs|css|ts)$/i.test(p)&&!p.startsWith('pipeline/')))tools.add('playwright')
      for(const row of m.runs){
        assert(row.source===m.source&&tools.delete(row.tool)&&!files.has(row.file),'duplicate, unknown or mismatched run '+row.tool)
        files.add(row.file)
        checkRow(row,dir,row.tool)
      }
      assert(!tools.size,'missing '+[...tools].join(','))
      if(role==='review'){
        const report=paths.find(p=>p.match(review)?.[1]===id)
        assert(report&&blob(report).toString().includes(m.source),'review must cite source SHA')
        assert(text(m.implementer)&&m.actor.trim().toLowerCase()!==m.implementer.trim().toLowerCase(),'independent reviewer required')
      }
    }
  }
  return 'verified '+[...ids].join(', ')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [base,label,...rest]=process.argv.slice(2)
  if(base==='--probe')probe(label)
  else if(base==='--record')record(label,...rest)
  else console.log(verify(base,label))
}

// Only the local operator supplies executable arguments. CI never executes manifest text.
function record(id,role,actor,tool,version,...args){
  assert(ticket.test(id)&&['implementation','review'].includes(role)&&text(actor))
  assert(Object.hasOwn(rules,tool)&&text(version)&&args.length)
  const source=git('rev-parse','HEAD').toString().trim()
  const dir=root+id+'/'+role+'/'
  const path=dir+'manifest.json'
  mkdirSync(dir,{recursive:true})
  const old=existsSync(path)?JSON.parse(readFileSync(path)):null
  const manifest=old?.source===source?old:{ticket:id,role,actor,source,runs:[]}
  assert(manifest.actor===actor)
  const row={tool,version,source,status:'PASS'}
  let raw
  if(manual.includes(tool)){
    const [input,operator,observation,model,os,browser,orientation]=args
    Object.assign(row,{operator,observation,command:'manual '+tool,file:tool+'.artifact'})
    if(tool==='device'){
      assert(process.env.PHYSICAL_DEVICE==='yes','explicit PHYSICAL_DEVICE=yes attestation required')
      Object.assign(row,{model,os,browser,orientation,physical:true})
    }
    raw=readFileSync(input)
  }else{
    assert(allowed(tool,args),'unsupported command')
    row.command=args.join(' ')
    row.file=tool+'.json'
    const cov=mkdtempSync(tmpdir()+'/bk-cov-')
    try{
      const env={...process.env}
      if(args[0]==='node')env.NODE_V8_COVERAGE=cov
      const output=exec(args[0],args.slice(1),{env,encoding:'utf8',maxBuffer:32*1024*1024})
      let loaded
      if(args[0]==='node'){
        for(const file of readdirSync(cov)){
          const {result}=JSON.parse(readFileSync(cov+'/'+file))
          loaded=modules[tool].find(pkg=>result.some(x=>x.url.includes('/node_modules/'+pkg+'/')&&
            x.functions.some(f=>f.ranges.some(r=>r.count>0))))
          if(loaded)break
        }
        assert(loaded,'tool module not loaded')
      }
      raw=Buffer.from(JSON.stringify({tool,source,version,command:row.command,exitCode:0,output,loaded},null,2))
    }finally{rmSync(cov,{recursive:true,force:true})}
  }
  row.sha256=hash(raw)
  writeFileSync(dir+row.file,raw)
  checkRow(row,dir,tool,true)
  manifest.runs=manifest.runs.filter(r=>r.tool!==tool).concat(row)
  if(role==='review'&&process.env.IMPLEMENTER)manifest.implementer=process.env.IMPLEMENTER
  writeFileSync(path,JSON.stringify(manifest,null,2)+'\n')
  console.log(path,tool)
}
function allowed(tool,args){
  const [exe,cmd]=args
  if(tool==='git')return args.join(' ')==='git rev-parse HEAD'
  if(exe==='node')return Object.hasOwn(modules,tool)&&/\.(mjs|cjs|js)$/.test(cmd||'')
  return exe===tool&&text(cmd)&&!['--help','--version','-V'].includes(cmd)
}
