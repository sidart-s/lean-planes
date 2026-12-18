import test from 'node:test'
import assert from 'node:assert/strict'
import { policy, template, feature, review, acceptsReview } from './prompts.mjs'
import { source, verify } from './verify.mjs'

test('policy and task acceptance survive every template', () => {
  for (const [kind,required] of [['bug','reproducer'],['feature','boundary'],['review','read-only']]) {
    const full=template(kind,'given request',true)
    const lean=template(kind,'given request',false)
    for (const text of [full,lean]) {
      assert(text.startsWith(policy))
      assert(text.endsWith('given request'))
      for (const word of [required,'secret','permission','evidence','unverified','acceptance','scope','twice'])
        assert(text.includes(word),word)
    }
    assert(lean.length<full.length)
    if(kind!=='review') assert(!lean.includes('read-only'))
  }
  assert.throws(()=>template('unknown','x'))
})

test('feature acceptance distinguishes a missing helper, a broken boundary and a valid implementation', () => {
  const input=source(feature)
  assert.equal(verify(feature,input),'fail')
  assert.equal(verify(feature,input+'\nexport function remainingBudget(limit, used){return limit-used}'),'fail')
  assert.equal(verify(feature,input+'\nexport function remainingBudget(limit, used){return Math.max(0,limit-used)}'),'pass')
})

test('review needs the actual line, failure reason and correction', () => {
  const input=source(review)
  const line=input.split('\n').findIndex(x=>x.includes('b[1].at - a[1].at'))+1
  const finding='lib.ts:'+line+' descending sort takes newest instead of oldest. Sort ascending.'
  assert(acceptsReview(finding,input))
  assert(!acceptsReview(finding.replace(':'+line,':5'),input))
  assert(!acceptsReview('lib.ts:'+line+' sorting',input))
})
