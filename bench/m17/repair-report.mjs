// Offline validation of the frozen live receipts.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {compare} from './release.mjs'
import {accounting} from '../../scripts/automatic.mjs'

for(const [experiment,ids] of Object.entries({
  'method-repair':['pages','clamp','debt','whole'],
  'fixture-repair':['sum','limit','boundary','refund']
})){
  const rows=readFileSync(new URL('./'+experiment+'.jsonl',import.meta.url),'utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line))
  const arms={fixed:[],auto:[]},calls={fixed:[],auto:[]}
  for(const [i,id] of ids.entries()){
    for(const policy of i%2?['auto','fixed']:['fixed','auto']){
      const group=[]
      for(const role of policy==='fixed'?['explorer','writer','reviewer']:['writer']){
        const receipt=rows.shift()
        assert.deepEqual([receipt.id,receipt.policy,receipt.role],[id,policy,role])
        for(const k of ['input','read','write','output']) assert.ok(Number.isSafeInteger(receipt[k])&&receipt[k]>=0)
        group.push({usage:{...receipt,input:receipt.input+receipt.read+receipt.write}})
        calls[policy].push(receipt)
      }
      const row=rows.shift()
      assert.deepEqual([row.experiment,row.id,row.policy,row.retries,row.firstPass],[experiment,id,policy,0,row.verified])
      if(experiment==='fixture-repair') assert.equal(row.verified,row.approved&&row.exact)
      assert.deepEqual(accounting(group),{input:row.input,output:row.output,usd:row.usd})
      arms[policy].push(row)
    }
  }
  const result=compare(arms.fixed,arms.auto)
  assert.equal(result.matched,true)
  assert.deepEqual(rows,[result])
  for(const [policy,receipts] of Object.entries(calls)){
    const sum=k=>receipts.reduce((s,r)=>s+r[k],0)
    console.log(experiment,policy,{calls:receipts.length,uncached:sum('input'),writes:sum('write'),reads:sum('read'),
      ...result[policy==='fixed'?'baseline':'candidate']})
  }
}
