import {readFileSync,existsSync,appendFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const run=promisify(execFile)
const image='python@sha256:d53230baf257e695b3d3096b8bfe47bb24ebde171eb74b9d3c5164cf017849cf'
const tasks=JSON.parse(readFileSync(join(import.meta.dirname,'tasks.json')))
const [src,dest]=process.argv.slice(2)
const lines=file=>readFileSync(file,'utf8').trim().split(/\r?\n/).filter(Boolean).map(l=>JSON.parse(l))
const report=join(dest,'modules.jsonl')
const done=new Set(existsSync(report)?lines(report).map(r=>r.id):[])
const sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex')
let cursor=0
async function check(t,dir,digest){
  for(const [f,hash] of Object.entries(t.hashes))assert.equal(sha(join(dir,f)),f===t.file?digest:hash)
  const args=['run','--rm','--read-only','--network','none','--cap-drop','ALL','--security-opt','no-new-privileges',
    '--user','65534:65534','--pids-limit','256','--cpus','1','--memory','512m','-v',resolve(dir)+':/task:ro','-w','/task',
    image,'timeout','35','python','-B','-s','-m','unittest',t.suites[0].split('.').slice(0,2).join('.')]
  const r=await run('docker',args,{windowsHide:true,timeout:90000}).catch(e=>e)
  if(![undefined,1,124,137].includes(r.code))throw Error('Docker unavailable')
  const count=Number(r.stderr.match(/^Ran (\d+) tests? in /m)?.[1]??0)
  if(r.code===1&&!count&&!r.stderr.includes('Traceback (most recent call last)'))throw Error('Container did not start unittest')
  const failed=[...r.stderr.matchAll(/^(?:FAIL|ERROR): ([^\r\n]+)/gm)].map(m=>m[1])
  const skipped=Number(r.stderr.match(/skipped=(\d+)/)?.[1]??0)
  return {digest,count,passed:r.code===undefined&&count>=t.count&&/\nOK\s*$/.test(r.stderr),failed,skipped}
}
async function worker(){
  while(cursor<tasks.length){
    const t=tasks[cursor++],id=t.id
    if(done.has(id))continue
    const file=join(dest,'receipts.jsonl')
    const final=()=>lines(file).find(r=>r.id===id&&r.reason)
    let receipt=final()
    const deadline=Date.now()+300000
    while(!receipt&&process.argv.includes('--follow')){
      if(Date.now()>deadline)throw Error('Timed out waiting for '+id)
      await new Promise(resolve=>setTimeout(resolve,2500))
      receipt=final()
    }
    if(!receipt?.passed)continue
    const ref=join(src,id,'reference')
    const candidate=await check(t,join(dest,id),receipt.digest)
    const reference=await check(t,ref,sha(join(ref,t.file)))
    appendFileSync(report,JSON.stringify({id,candidate,reference})+'\n')
  }
}
await Promise.all([worker(),worker()])
