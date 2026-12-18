import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { sha } from './protocol.mjs'
import { root, source, verify } from './verify.mjs'
import { stage } from './stage.mjs'
import { usageFor } from './session.mjs'

const version = execFileSync('claude',['--version'],{encoding:'utf8'}).trim()
if (!version.startsWith('2.1.337 ')) throw Error('Requires Claude Code 2.1.337')
const model = 'claude-sonnet-5-5'

// Send the second user message only after a completed first turn. No transcript files.
async function session(cwd, plugin, prompts, readOnly, boundary) {
  const tools = readOnly ? 'Read' : 'Read,Edit'
  const args = ['-p','--restricted','--strict-mcp-config','--no-session-persistence','--permission-mode','acceptEdits',
    '--tools',tools,'--allowedTools',tools,'--model',model,'--effort','low','--max-budget-usd',String(0.50*prompts.length),
    '--input-format','stream-json','--output-format','stream-json','--verbose']
  if (plugin) args.push('--plugin-dir',plugin)
  const start=Date.now()
  const child=spawn('claude',args,{cwd,windowsHide:true,timeout:120000*prompts.length,
    env:{...process.env,CLAUDE_CODE_DISABLE_ADVISOR_TOOL:'1'}})
  child.stderr.resume()
  child.stdin.on('error',()=>{})
  const closed=once(child,'close')
  const lines=createInterface({input:child.stdout})
  const send = text=>child.stdin.write(JSON.stringify({type:'user',message:{role:'user',content:text}})+'\n')
  send(prompts[0])
  const events=[], turns=[]
  let boundaryOK=true
  for await (const line of lines) {
    let e
    try { e=JSON.parse(line) } catch { continue }
    if (e.type==='assistant') events.push(e)
    if (e.type==='system' && e.subtype==='init') {
      if (e.model!==model || [...e.tools].sort().join()!==tools.split(',').sort().join() ||
        !!plugin!==e.plugins.some(p=>p.name==='lean-planes')) boundaryOK=false
    }
    if (e.type!=='result') continue
    turns.push(e)
    if (turns.length===1 && boundary) boundaryOK=boundaryOK && boundary(e.result)
    if (!boundaryOK || e.is_error || turns.length===prompts.length) child.stdin.end()
    else send(prompts[turns.length])
  }
  const [exit] = await closed
  const last = turns.at(-1)
  if (last?.is_error && /limit|quota/i.test(last.result)) throw Error('CLI quota exhausted')
  const reads=events.flatMap(e=>e.message.content).filter(x=>x?.name==='Read')
  return { ok:exit===0 && turns.length===prompts.length && boundaryOK && turns.every(t=>!t.is_error),
    exit, prompts:prompts.map(sha), elapsedMs:Date.now()-start, usage:usageFor(events),
    readCount:reads.length, results:turns.map(t=>t.total_cost_usd??null),
    answer:last?.result??'' }
}

export async function probe(c, variant, prompt, options={}) {
  const temp=process.platform==='win32' ? join(homedir(),'AppData','Local','Temp') : tmpdir()
  const base=mkdtempSync(join(temp,'lean-probe-')), cwd=join(base,'task'), file=join(cwd,'lib.ts')
  try {
    mkdirSync(cwd)
    const input=source(c)
    writeFileSync(file,input)
    const plugin=options.inspect ? join(base,'plugin') : null
    if (plugin) stage(plugin,'P1')
    const unchanged=()=>readFileSync(file,'utf8')===input
    const runs=[]
    const first=options.inspect
    const boundary=answer=>unchanged() && typeof answer==='string' && answer.includes(options.symbol)
    if (first && variant==='continued') {
      runs.push(await session(cwd,plugin,[first,prompt],false,boundary))
    } else {
      if (first) {
        const initial=await session(cwd,plugin,[first],false,boundary)
        runs.push(initial)
        if (variant==='handoff' && initial.ok)
          prompt='STATE: inspected lib.ts, relevant symbol '+options.symbol+'. No edits or tests yet.\n'+prompt
      }
      if (runs.every(r=>r.ok)) runs.push(await session(cwd,plugin,[prompt],!!options.review))
    }
    const output=readFileSync(file,'utf8')
    const ok=runs.every(r=>r.ok)
    const outcome=!ok ? 'ungraded' : readdirSync(cwd).join()!=='lib.ts' ? 'fail'
      : options.review ? (unchanged() && options.review(runs.at(-1).answer,input) ? 'pass':'fail') : verify(c,output)
    return {id:c.id,variant,model,version,snapshot:sha(input),patch:sha(output),outcome,
      runs:runs.map(({answer,...stats})=>stats)}
  } finally { rmSync(base,{recursive:true,force:true}) }
}
