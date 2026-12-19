import test from 'node:test'
import assert from 'node:assert/strict'
import { compare } from '../bench/m17/release.mjs'
const rows=(cost=1)=>[true,false].map((verified,i)=>({
  id:String(i),experiment:'pilot',verified,firstPass:verified,critical:false,
  elapsedMs:10,input:4,output:2,usd:cost
}))
test('include failed attempts in cost per distinct verified task',()=>{
  const a=rows(),b=rows(.5)
  const result=compare(a,b)
  assert.equal(result.baseline.perSuccess,2)
  assert.equal(result.candidate.perSuccess,1)
  assert.equal(result.decision,'eligible for review')
})
test('no baseline change on incomplete, losing or unsafe comparisons',()=>{
  for(const edit of [r=>r.pop(),r=>r[0].verified=false,r=>r[1].critical=true,
    r=>r[1].usd=null,r=>r[0].elapsedMs=null,r=>r[0].experiment='other',r=>r[1].id='0',
    r=>r[0].usd=3,r=>r[1].input=undefined]){
    const b=rows(.5)
    edit(b)
    assert.equal(compare(rows(),b).decision,'retain baseline')
  }
  assert.equal(compare([],[]).decision,'retain baseline')
  assert.equal(compare(rows(),rows()).decision,'retain baseline')
})

test('aggregate improvement keeps individual losses visible',()=>{
  const trial=rows(.5).reverse().map((r,i)=>({...r,id:String(i)}))
  assert.deepEqual(compare(rows(),trial).losses,['0'])
})
