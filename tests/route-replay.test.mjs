import test from 'node:test'
import assert from 'node:assert/strict'
import { preflight,runTicket } from '../scripts/ticket.mjs'
import { replay } from '../bench/m17/replay.mjs'

const task=`# T-001: fix arithmetic
Scope: small
Risk: low
Files likely touched: src/budget.js
Hypothesis: change subtraction
Done when:
- Sum is correct`
function fake(failures=0){
  const calls=[]
  return {calls,models:{writer:'w',explorer:'e',reviewer:'r'},now:()=>1,
    call(role,context){
      calls.push({role,context})
      return {ok:true,note:'src/budget.js:1',approved:true,usage:{input:5,output:2,usd:0.01}}
    },
    verify(){
      const passed=failures--<=0
      return {passed,changed:['src/budget.js'],hypothesis:'next '+failures,
        failures:passed?[]:[{test:'sum',location:'line 1',diagnostic:'wrong'}]}
    }}
}
test('fixed stays default and explicit adaptive is independent',()=>{
  assert.equal(preflight(task).config.policy,'fixed')
  assert.deepEqual(preflight(task,{policy:'adaptive'}).plan.steps,['writer'])
})
test('two failures require review and count all calls',()=>{
  const result=runTicket(task,{policy:'auto',limits:{retries:2}},fake(2))
  assert.deepEqual(result.calls.map(c=>c.model),['w','w','w','r'])
  assert.ok(result.plan.reason.includes('repeated failure'))
  assert.equal(result.total.input,20)
  assert.equal(result.status,'verified')
})
test('one prior failure and one new failure also escalate',()=>{
  const result=runTicket(task,{policy:'auto',signals:{failures:1}},fake(1))
  assert.deepEqual(result.calls.map(c=>c.model),['w','w','r'])
})
test('rediscovers before spending and withholds unrelated evidence',()=>{
  const host=fake()
  const evidence={files:{},required:['sum'],discover:()=>({'src/a.js':'sum','src/b.js':'other'})}
  const result=runTicket(task,{policy:'auto',evidence},host)
  assert.equal(result.retrieval.retried,true)
  assert.deepEqual(host.calls[0].context.evidence,{'src/a.js':'sum'})
  const blocked=runTicket(task,{policy:'auto',evidence:{...evidence,discover:()=>({})}},host)
  assert.equal(blocked.status,'handoff')
  assert.equal(host.calls.length,1)
})
test('rejected reviewer, risk and missing usage cannot verify',()=>{
  const host=fake()
  const call=host.call.bind(host)
  host.call=(...args)=>({...call(...args),approved:false})
  assert.equal(runTicket(task,{policy:'auto',signals:{requireReview:true}},host).reason,'review')
  assert.equal(runTicket(task.replace('Risk: low','Risk: high'),{policy:'auto'},host).calls.length,0)
  host.call=()=>({ok:true,usage:null})
  assert.equal(runTicket(task,{policy:'auto'},host).total,null)
})
test('both plans match all labels and both retrieval arms cover all targets',()=>{
  const result=replay(()=>0)
  assert.equal(result.rows.length,10)
  for(const row of result.rows){
    assert.ok(row.plans.every(p=>p.correct))
    assert.ok(row.retrieval.every(r=>r.complete))
  }
})
