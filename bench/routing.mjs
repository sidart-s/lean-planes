import { execFileSync } from 'node:child_process'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, existsSync, appendFileSync, rmSync } from 'node:fs'
import { runTicket } from '../scripts/ticket.mjs'
import { claudeHost, models } from '../scripts/claude.mjs'
import { stage } from './stage.mjs'
import { root, source, verify } from './verify.mjs'
import { sha } from './protocol.mjs'
import { tickets } from './tickets.mjs'

const version=execFileSync('claude',['--version'],{encoding:'utf8'}).trim()
if (!version.startsWith('2.1.337 ')) throw Error('Expected Claude Code 2.1.337')
const log=join(root,process.argv.includes('--save')?'evidence/m5-routing.jsonl':'bench/local-routing.jsonl')
const saved=existsSync(log)?readFileSync(log,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[]

function replay({c,text,protectedPaths,retry},policy) {
  const temp=process.platform==='win32'?join(homedir(),'AppData','Local','Temp'):tmpdir()
  const base=mkdtempSync(join(temp,'lean-m5-'))
  try {
    const cwd=join(base,'task'), plugin=join(base,'plugin')
    mkdirSync(cwd)
    stage(plugin,'P1')
    const input=source(c), file=join(cwd,'lib.ts')
    writeFileSync(file,input)
    const original=sha(input)
    let checked
    const host=claudeHost({cwd,plugin,verify:()=>{
      const output=readFileSync(file,'utf8')
      checked=sha(output)
      const changed=checked===original?[]:readdirSync(cwd)
      const result=verify(c,output)
      return {changed,passed:result==='pass',hypothesis:retry,failures:result==='pass'?[]:[
        {location:'lib.ts',test:c.id,diagnostic:'acceptance '+result}
      ]}
    }})
    const config={policy,protectedPaths,limits:{usd:0.50,retries:1}}
    const outcome=runTicket(text,config,host)
    const output=readFileSync(file,'utf8')
    if (outcome.status==='verified' && (checked!==sha(output) || readdirSync(cwd).join()!=='lib.ts'))
      throw Error('Workspace drift after verification')
    const hidden=verify({id:'holdout-'+c.id},output)
    return {case:c.id,version,models,ticket:sha(text),snapshot:original,patch:sha(output),policy,hidden,...outcome}
  } finally { rmSync(base,{recursive:true,force:true}) }
}

for (const [i,ticket] of tickets.entries()) {
  for(const policy of i%2?['adaptive','fixed']:['fixed','adaptive']) {
    if(saved.some(row=>row.case===ticket.c.id && row.policy===policy)) continue
    const row=replay(ticket,policy)
    appendFileSync(log,JSON.stringify(row)+'\n')
    console.log(row.case,policy,row.reason,row.hidden,row.spent.usd,row.calls.map(c=>c.role))
    if(row.reason==='usage' || row.calls.some(c=>!c.ok && !c.usage?.output))
      throw Error('Incomplete CLI usage, inspect before continuing')
  }
}
