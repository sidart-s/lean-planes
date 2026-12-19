import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { choose } from '../../scripts/automatic.mjs'
import { models } from '../../scripts/claude.mjs'

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line))
const tasks=['sum','search','repeat','product']
const signals={search:{search:true},repeat:{failures:2}}
function summarize(arm,groups){
  assert.deepEqual(groups.flatMap(g=>g.ids).sort(),[...tasks].sort())
  const rows=groups.flatMap(g=>g.rows)
  const sum=k=>rows.reduce((n,r)=>{
    assert.ok(Number.isFinite(r[k]) && r[k]>=0,k)
    return n+r[k]
  },0)
  const passed=groups.reduce((n,g)=>n+g.passed,0)
  const estimate=sum('estimate')
  return {arm,calls:rows.length,assigned:tasks.length,passed,uncached:sum('uncached'),write:sum('write'),
    read:sum('read'),input:sum('uncached')+sum('write')+sum('read'),output:sum('output'),
    ms:groups.reduce((n,g)=>n+g.wallMs,0),estimate,perSuccess:passed?estimate/passed:null}
}
const outcomes=read('pilot-v2.jsonl')
const pairs=read('width-v2.jsonl')
assert.equal(outcomes.length,28)
assert.equal(pairs.length,4)
const results=[]
for(const arm of ['fixed','auto','full','scoped']){
  results.push(summarize(arm,tasks.map(id=>{
    const rows=outcomes.filter(r=>r.arm===arm && r.id===id)
    const route=['fixed','auto'].includes(arm)?choose({scope:'small',risk:'low',files:['src/'+id+'.js']},
      signals[id]??{},[],arm).steps:['writer']
    assert.deepEqual(rows.map(r=>r.role),route)
    for(const r of rows)assert.equal(r.model,models[r.role])
    return {rows,ids:[id],wallMs:rows.reduce((n,r)=>n+r.ms,0),
      passed:Number(rows.filter(r=>r.role!=='explorer').every(r=>r.correct===true))}
  })))
}
for(const width of [1,2]){
  const runs=pairs.filter(g=>g.width===width)
  assert.equal(runs.length,2)
  results.push(summarize('width '+width,runs.map(({rows,wallMs,pair})=>{
    assert.deepEqual(rows.map(r=>r.id).sort(),tasks.slice(pair*2,pair*2+2).sort())
    return {rows,wallMs,ids:rows.map(r=>r.id),passed:rows.filter(r=>r.correct===true).length}
  })))
}
console.table(results)
