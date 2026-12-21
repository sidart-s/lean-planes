import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {files} from './workload.mjs'
import {compare} from '../m17/release.mjs'
import {choose,accounting} from '../../scripts/automatic.mjs'
const rows=readFileSync(new URL('./worktrees.jsonl',import.meta.url),'utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x))
assert.equal(rows.length,57)
const arms={}
for(const arm of ['fixed','auto','parallel']){
  const events=rows.filter(r=>r.arm===arm)
  const calls=events.filter(r=>r.role)
  const sum=k=>calls.reduce((s,c)=>s+c[k],0)
  let wallMs=0,correct=0
  for(let i=0;i<3;i++){
    const pair=events.filter(r=>r.pair===i)
    assert.equal(pair.length,1)
    assert.ok(Number.isSafeInteger(pair[0].wallMs)&&pair[0].wallMs>0)
    wallMs+=pair[0].wallMs
  }
  arms[arm]=files.map(id=>{
    const group=events.filter(r=>r.file===id)
    const row=group.pop()
    const plan=choose({files:[id],risk:'low',scope:'small'},{},[],arm==='fixed'?'fixed':'auto')
    assert.deepEqual(group.map(r=>r.role),plan.steps)
    assert.ok(Number.isInteger(row.correct)&&row.correct>=0&&row.correct<=5)
    assert.equal(typeof row.approved,'boolean')
    assert.equal(row.verified,row.correct===5&&row.approved)
    correct+=row.correct
    const total=accounting(group.map(r=>{
      for(const k of ['input','write','read'])assert.ok(Number.isSafeInteger(r[k])&&r[k]>=0)
      return {usage:{input:r.input+r.write+r.read,output:r.output,usd:r.usd}}
    }))
    assert.ok(total)
    return {id,...total,experiment:'reconstruct',elapsedMs:row.ms,verified:row.verified,firstPass:row.verified,critical:false}
  })
  const result=compare(arms[arm],arms[arm])
  assert.ok(result.matched)
  console.log({arm,correct,wallMs,calls:calls.length,uncached:sum('input'),write:sum('write'),read:sum('read'),...result.baseline})
}
for(const [a,b] of [['fixed','auto'],['auto','parallel']])console.log(a,b,compare(arms[a],arms[b]).losses)
