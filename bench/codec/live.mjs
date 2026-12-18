import { spawnSync } from 'node:child_process'
import { homedir, tmpdir } from 'node:os'
import { mkdtempSync, rmSync, existsSync, readFileSync, appendFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sha } from '../protocol.mjs'
import { model } from './codec.ts'

export const local=process.argv.includes('--local')
const base=new URL(local?'../local-m4/':'../../evidence/',import.meta.url)
if (local) mkdirSync(base,{recursive:true})
export const file=name=>fileURLToPath(new URL('m4-'+name,base))
export const read=name=>existsSync(file(name)) ? readFileSync(file(name),'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : []
export function save(name,row) {
  appendFileSync(file(name),JSON.stringify(row)+'\n')
  console.log(row.id,row.format,row.pass,row.first,row.output,row.ms)
}

// Never persist transcripts, user settings, dynamic IDs, or arbitrary tool results.
export function ask(prompt,{extra=[],tools='',cwd:provided}={}) {
  const temp=process.platform==='win32'?join(homedir(),'AppData','Local','Temp'):tmpdir()
  const cwd=provided??mkdtempSync(join(temp,'lean-codec-'))
  try {
    const version=spawnSync('claude',['--version'],{encoding:'utf8',windowsHide:true}).stdout.trim()
    if(!version.startsWith('2.1.337 ')) throw Error('Unexpected CLI version')
    const args=['-p','--restricted','--strict-mcp-config','--no-session-persistence','--permission-mode','dontAsk',
      '--tools',tools,'--model',model,'--effort','low','--max-budget-usd','0.50','--output-format','stream-json','--verbose',...extra]
    const start=Date.now()
    const p=spawnSync('claude',args,{cwd,input:prompt,encoding:'utf8',timeout:90000,windowsHide:true,
      env:{...process.env,CLAUDE_CODE_DISABLE_ADVISOR_TOOL:'1'},maxBuffer:4*1024*1024})
    const ms=Date.now()-start
    const events=(p.stdout??'').trim().split('\n').filter(Boolean).map(JSON.parse)
    const init=events.find(e=>e.subtype==='init')
    const result=events.findLast(e=>e.type==='result')
    if (p.status!==0 || !result || result.is_error) {
      if (/limit|quota/i.test(result?.result??'')) throw Error('CLI usage limit')
      throw Error('Incomplete Claude response: '+(p.error?.code??result?.subtype??p.status))
    }
    if (init?.model!==model || Object.keys(result.modelUsage).some(m=>m!==model)) throw Error('Model drift')
    const messages=events.filter(e=>e.type==='assistant').map(e=>e.message)
    const contexts=[...new Map(messages.map(m=>[m.id,m.usage])).values()].map(u=>
      u.input_tokens+u.cache_read_input_tokens+u.cache_creation_input_tokens)
    if(!contexts.length || contexts.some(n=>!Number.isSafeInteger(n)||n<=0)) throw Error('Missing usage')
    const u=result.usage
    const stats={version,model,request:sha(prompt),tools:init.tools,first:contexts[0],contexts,
      input:u.input_tokens,write:u.cache_creation_input_tokens,read:u.cache_read_input_tokens,
      output:u.output_tokens,turns:result.num_turns,ms,usd:result.total_cost_usd??null}
    return {answer:result.result.trim(),stats,events}
  } finally {
    if (!provided) rmSync(cwd,{recursive:true,force:true})
  }
}
