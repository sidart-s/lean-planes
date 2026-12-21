// Explicit opt-in only. Use subscription auth with paid extra usage disabled.
import {spawnSync} from 'node:child_process'
import {choose} from '../../scripts/automatic.mjs'
import {compare} from './release.mjs'
import {adjudicate} from '../../scripts/approval.mjs'
import {candidates,redS1,redS2} from '../m6/fixture.mjs'
import {mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
const reference=candidates.find(c=>c.name==='good'&&c.slice===2).files['src/budget.mjs']
const repairs=[
  ['sum','sum + x','sum - x','The total must sum all entries.'],
  ['limit','limit <= 0','limit < 0','Reject zero and negative limits.'],
  ['boundary','total(budget) > budget.limit','total(budget) >= budget.limit','Equality does not exceed a limit.'],
  ['refund','cents < 0','cents < -5','Allow zero cents but reject negatives.']
].map(([id,good,bad,goal])=>{
  const broken=reference.replace(good,bad)
  const expected=reference.split('\n').find(s=>s.includes(good)).trim()
  return [id,goal+' Replace the faulty line in this file:\n'+broken,expected,broken]
})
function check(source){
  const root=mkdtempSync(join(tmpdir(),'lp-repair-'))
  try{
    for(const dir of ['src','tests']) mkdirSync(join(root,dir))
    const files={...redS1,...redS2}
    for(const [path,text] of Object.entries({...files,'src/budget.mjs':source})) writeFileSync(join(root,path),text)
    const hidden=['t001','t002','prop1','prop2'].map(n=>fileURLToPath(new URL('../m6/heldout/'+n+'.heldout.mjs',import.meta.url)))
    const r=spawnSync(process.execPath,['--test',...Object.keys(files),...hidden],{cwd:root,env:{...process.env,LEAN_WORKTREE:root},encoding:'utf8',timeout:30000})
    if(r.error||![0,1].includes(r.status)) throw Error('verification unavailable')
    return r.status===0
  }finally{rmSync(root,{recursive:true,force:true})}
}
const fixture=process.argv.includes('--fixture')
if(fixture){
  if(!check(reference)) throw Error('reference failed')
  for(const [id,,,source] of repairs) if(check(source)) throw Error('missing red control '+id)
  if(process.argv[2]==='--offline') process.exit(0)
}
const tasks=[
  ['pages','Round up page count for n items, 8 per page: Math.floor(n/8). Replace floor.', 'ceil',[0,1,8,9,22],[0,1,1,2,3]],
  ['clamp','Clamp n to a minimum of 0: Math.min(0,n). Replace min.', 'max',[-4,0,2],[0,0,2]],
  ['debt','Return magnitude of signed n: Math.sign(n). Replace sign.', 'abs',[-7,0,4],[7,0,4]],
  ['whole','Drop fractional part toward zero: Math.floor(n). Replace floor.', 'trunc',[-1.8,0,2.9],[-1,0,2]]
]
if(process.argv[2]!=='--live-pro') throw Error('requires --live-pro and confirmed disabled overages')
if(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) throw Error('subscription only')
const arms={fixed:[],auto:[]}
let spend=0
for(const [i,[id,task,expected,inputs,outputs]] of (fixture?repairs:tasks).entries()){
  for(const policy of i%2?['auto','fixed']:['fixed','auto']){
    const ticket={scope:'small',risk:'low',files:[fixture?'src/budget.mjs':'src/math.js']}
    const start=Date.now(),calls=[]
    let answer,hint,verdict,passed=false
    const plan=choose(ticket,{},[],policy)
    for(const role of plan.steps){
      if(role==='reviewer'&&!passed)break
      if(spend+0.75>18) throw Error('budget')
      const model={explorer:'haiku',writer:'sonnet',reviewer:'opus'}[role]
      if(!model) throw Error('human required')
      const prompt=task+' '+(role==='explorer'?'Give a short hint.':role==='writer'?
        (fixture?'Return only the exact corrected source line, preserving formatting. No fences.':'Return only the replacement Math method name.')+(hint?' Hint: '+hint:''):
        'Proposed replacement: '+answer+'. Return only APPROVE or REJECT.')
      const r=spawnSync('claude.exe',['-p','--safe-mode','--strict-mcp-config','--tools','','--no-session-persistence',
        '--model',model,'--effort','low','--max-budget-usd','0.75','--output-format','json',
        '--system-prompt','Solve the synthetic JavaScript exercise concisely.',prompt],
        {encoding:'utf8',timeout:90000,windowsHide:true})
      if(r.status!==0) throw Error(r.error?.code||r.stderr?.slice(0,200)||'provider failure')
      const data=JSON.parse(r.stdout),u=data.usage
      const call={role,model,usd:data.total_cost_usd,input:u.input_tokens,write:u.cache_creation_input_tokens,
        read:u.cache_read_input_tokens,output:u.output_tokens}
      console.log(JSON.stringify({id,policy,...call}))
      if(data.is_error||data.num_turns!==1||![call.usd,call.input,call.read,call.write,call.output].every(n=>Number.isFinite(n)&&n>=0)) throw Error('stop on incomplete receipt')
      spend+=call.usd
      calls.push(call)
      const text=data.result.trim()
      if(role==='explorer') hint=text
      if(role==='writer'){
        answer=text
        // Never execute an unrecognized replacement.
        const patched=fixture&&inputs.split('\n').map((line,j)=>
          line===reference.split('\n')[j]?line:'  '+answer).join('\n')
        passed=answer===expected&&(fixture?patched===reference&&check(patched):inputs.every((n,j)=>
          (i===1?Math[expected](0,n):Math[expected](i===0?n/8:n))===outputs[j]))
      }
      if(role==='reviewer') verdict=text
    }
    const {approved,verified}=adjudicate({required:plan.steps.includes('reviewer'),verdict,
      passed,correct:Number(answer===expected),expected:1})
    const sum=k=>calls.reduce((s,c)=>s+c[k],0)
    const row={id,experiment:fixture?'fixture-repair':'method-repair',verified,approved,exact:answer===expected,firstPass:verified,critical:false,retries:0,
      elapsedMs:Date.now()-start,usd:sum('usd'),input:sum('input')+sum('write')+sum('read'),output:sum('output')}
    arms[policy].push(row)
    console.log(JSON.stringify({policy,...row}))
  }
}
console.log(JSON.stringify(compare(arms.fixed,arms.auto)))
