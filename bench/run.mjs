import { artifact } from './artifacts.mjs'
import { spawnSync } from 'node:child_process'
import { request, sha, needsRepeat } from './protocol.mjs'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, appendFileSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { cases } from './cases.mjs'
import { stage } from './stage.mjs'
import { source, verify, root } from './verify.mjs'

const m3 = process.argv.includes('--m3')
const log = m3 ? artifact('runs.jsonl') : join(root, process.argv.includes('--local') ? 'bench/local.jsonl' : 'evidence/m2-runs.jsonl')
const save = m3 || process.argv.includes('--local') || process.argv.includes('--save')
const arms = ['stock','P1','P2','P3','P4','P4-haiku']
const version = spawnSync('claude',['--version'],{encoding:'utf8'}).stdout?.trim()
if (!version?.startsWith('2.1.337 ')) throw Error('Requires Claude Code 2.1.337')
function run(c,arm,trial) {
  const model=arm==='P4-haiku'?'claude-haiku-5-5':'claude-sonnet-5-5'
  const temp=process.platform==='win32' ? join(homedir(),'AppData','Local','Temp') : tmpdir()
  const base=mkdtempSync(join(temp,'lean-m2-')), cwd=join(base,'task'), plugin=join(base,'plugin')
  try {
    mkdirSync(cwd)
    const file=join(cwd,'lib.ts'), input=source(c)
    writeFileSync(file,input)
    const prompt=request(c)
    const args=['-p','--restricted','--strict-mcp-config','--no-session-persistence','--permission-mode','acceptEdits',
      '--tools','Read,Edit','--allowedTools','Read,Edit','--model',model,'--effort','low','--max-budget-usd','0.50',
      '--output-format','stream-json','--verbose']
    if (arm!=='stock') {
      stage(plugin,arm)
      args.push('--plugin-dir',plugin)
    }
    const start=Date.now()
    const p=spawnSync('claude',args,{cwd,input:prompt,encoding:'utf8',timeout:120000,windowsHide:true,
      maxBuffer:8*1024*1024,env:{...process.env,CLAUDE_CODE_DISABLE_ADVISOR_TOOL:'1'}})
    const elapsedMs=Date.now()-start
    const events=(p.stdout||'').split('\n').flatMap(line=>{try{return [JSON.parse(line)]}catch{return []}})
    const init=events.find(e=>e.subtype==='init'), result=events.findLast(e=>e.type==='result')
    const plugins=init?.plugins?.map(x=>x.name) || []
    const tools=init?.tools || []
    const messages=events.filter(e=>e.type==='assistant').flatMap(e=>e.message?.content||[])
    const calls=messages.filter(m=>m.type==='tool_use')
    const results=events.filter(e=>e.type==='user').flatMap(e=>e.message?.content||[]).filter(m=>m.type==='tool_result')
    const output=existsSync(file) ? readFileSync(file,'utf8') : ''
    const usage=result?.usage
    const reads=calls.filter(m=>m.name==='Read').map(m=>JSON.stringify([m.input?.file_path,m.input?.offset,m.input?.limit]))
    const toolChars=results.reduce((n,m)=>n+JSON.stringify(m.content??'').length,0)
    const first = events.find(e=>e.type==='assistant')?.message?.usage
    const profile = m3 ? {first: first && [first.input_tokens,first.cache_creation_input_tokens,first.cache_read_input_tokens],
      skills:init?.skills?.length, mcp:init?.mcp_servers?.length} : {}
    const row={...profile,reads:reads.length,repeatReads:reads.length-new Set(reads).size,toolChars,id:c.id,arm,trial,snapshot:sha(input),prompt:sha(prompt),version,model:init?.model,plugins,tools,
      elapsedMs,exit:p.status,reason:p.error?.code || (result?.is_error ? 'cli-error' : result?.subtype) || 'no-result',
      changed:input!==output,patch:sha(output),calls:calls.map(m=>m.name),toolErrors:results.filter(m=>m.is_error).length,
      usage:usage && {input:usage.input_tokens,output:usage.output_tokens,read:usage.cache_read_input_tokens,
        write:usage.cache_creation_input_tokens,cache:usage.cache_creation},
      usd:result?.total_cost_usd ?? null,turns:result?.num_turns,models:Object.keys(result?.modelUsage||{}),
      outcome:result && !result.is_error && !p.status ? (readdirSync(cwd).join() === 'lib.ts' ? verify(c,output) : 'fail') : 'ungraded'}
    console.log(c.id,arm,trial,row.outcome,row.usd,row.toolErrors,row.reason)
    if (!result || result.is_error) console.error('No usable model result for', c.id, arm)
    if (save) appendFileSync(log,JSON.stringify(row)+'\n')
    if (/rate limit|usage limit|hit your .*limit|quota exceeded/i.test(result?.result||'') || (result?.is_error && !usage?.output_tokens)) throw Error('Quota stopped batch')
  } finally { rmSync(base,{recursive:true,force:true}) }
}
const [id,arm,trial='1']=process.argv.slice(2).filter(x=>!x.startsWith('--'))
function scheduled(c, arm, trial) {
  if (!Number.isSafeInteger(trial) || trial < 1) throw Error('Invalid trial number')
  if (!c || !(arms.includes(arm) || (m3 && arm==='compact'))) throw Error('Select a case and an arm')
  if (save && existsSync(log) && readFileSync(log,'utf8').trim().split('\n')
    .filter(Boolean).map(JSON.parse).some(r=>r.arm===arm && r.id===c.id && r.trial===trial)) return
  run(c,arm,trial)
}
if (id==='baseline') {
  for (const [i,c] of cases.entries())
    for (const a of (m3 ? [['stock','P1','compact'],['compact','P1','stock'],['P1','compact','stock']][i%3]
      : i%2 ? ['P1','stock'] : ['stock','P1'])) scheduled(c,a,1)
} else if (id==='phases') {
  const variants=arms.slice(2)
  for(const name of ['dashboard','cache']) {
    for(const a of variants) scheduled(cases.find(c=>c.id===name),a,1)
    variants.reverse()
  }
} else if (id==='repeat') {
  const rows=readFileSync(log,'utf8').trim().split('\n').map(JSON.parse)
  for (const [i,c] of cases.entries()) {
    const pair=['stock','P1'].map(a=>rows.find(r=>r.id===c.id && r.arm===a && r.trial===1))
    const compact=rows.find(r=>r.id===c.id && r.arm==='compact' && r.trial===1)
    if (m3 && compact && pair.every(Boolean)) {
      if (needsRepeat(...pair) || needsRepeat(pair[1],compact))
        for (const a of rows.filter(r=>r.id===c.id && r.trial===1).reverse()) scheduled(c,a.arm,2)
    } else if (pair.every(Boolean) && needsRepeat(...pair))
      for (const a of i%2 ? ['stock','P1'] : ['P1','stock']) scheduled(c,a,2)
  }
} else scheduled(cases.find(c=>c.id===id),arm,Number(trial))
