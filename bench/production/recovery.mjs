import assert from 'node:assert/strict'
// Export only short error summaries. Never include test bodies or traceback paths.
export function diagnostic(stderr){
  return stderr.split(/\r?\n/).flatMap(line=>{
    const label=line.match(/^(FAIL|ERROR): \w+/)
    if(label)return [label[0]]
    if(!/^(AssertionError|IndexError|TypeError|ValueError|AttributeError|KeyError|NameError|RuntimeError|StopIteration): /.test(line))return []
    return [line.replace(/0x[0-9a-f]+/gi,'<address>').slice(0,180)]
  }).slice(0,8).join('\n')||'No usable diagnostic'
}
export const proposal=(digest,base,seen)=>digest!==base&&!seen.has(digest)
export const review=text=>text==='APPROVE'?'APPROVE':'REJECT'

export function contract(t){
  const scope=t.targets.join(' ')
  const issue=[t.title,...t.symptoms].join(' ')
  if(/window/i.test(scope+' '+issue)&&/size|invalid_n|index_protocol/i.test(issue))
    return 'Window widths must be strictly positive. Reject zero and negatives with ValueError. For index protocol requests use operator.index before comparisons, arithmetic or delegation at every public entry point, preserving optional defaults.'
  if(/chunk/i.test(scope))
    return 'For chunking, zero yields nothing without consuming input. Negative n raises ValueError("n must be at least 0"). Preserve lazy consumption for valid sizes.'
  if(/negative/i.test(issue)&&/index/i.test(scope))
    return 'Follow Python slice semantics for negative bounds, clamping to the input length. Preserve absolute result indices, positive-bound streaming and single-pass iterables.'
  return ''
}

export function brief(t){
  return [
    t.title, 'Affected behavior: '+t.symptoms.join(', '),
    'Preserve laziness, iterator consumption, documented boundaries and exception messages. Consider empty input, falsy callables and one-shot iterators.',
    contract(t),
    'Do not change any existing doctest, docstring or imports at module scope. Keep all edits inside these definitions: '+t.targets.join(', ')+'. Use local imports if needed. No new top-level definitions.',
    'If a generator must validate immediately, keep its docstring and put iteration in a nested generator. Normalize integer-like parameters before any use or delegation.',
    'When repeating an input, avoid aliasing a single-use iterator. Preserve normal repeat=1 behavior. For cache lookups preserve all real keys, including values delivered directly.',
    'Return only a JSON array of edits, each with target (exact top-level function or class name), old (unique verbatim substring within that target), new (replacement). Apply sequentially to the ORIGINAL source. Keep replacements minimal and preserve indentation. No fences.'
  ].join('\n')
}

export function followup(id,attempts,events){
  const runs=attempts.filter(row=>row.id===id)
  const finals=events.filter(row=>row.id===id&&row.reason)
  assert.equal(finals.length,1)
  assert.deepEqual(finals[0],runs.at(-1))
  assert.equal(finals[0].focusedPass,false)
  return new Set(runs.map(r=>r.digest))
}
export function validateAttempts(t,attempts,calls,outcome,prior=[]){
  assert.ok(attempts.length>=1&&attempts.length<=3)
  const digests=new Set(prior),expectedCalls=[]
  let time=0
  for(const [index,a] of attempts.entries()){
    assert.equal(a.id,t.id)
    assert.equal(a.attempt,index+1)
    assert.match(a.digest,/^[a-f0-9]{64}$/)
    assert.ok(Number.isSafeInteger(a.ms)&&a.ms>time)
    time=a.ms
    assert.equal(typeof a.passed,'boolean')
    assert.equal(a.expected,t.count)
    assert.equal(a.correct,a.passed?t.count:0)
    assert.equal(a.focusedPass,a.passed&&a.verdict==='APPROVE')
    expectedCalls.push([a.id,a.attempt,'writer'])
    if(a.passed){
      expectedCalls.push([a.id,a.attempt,'reviewer'])
      assert.ok(['APPROVE','REJECT'].includes(a.verdict))
      assert.equal(typeof a.reviewFormat,'boolean')
      if(a.focusedPass)assert.ok(a.reviewFormat)
      assert.equal(a.reason,a.focusedPass?'passed':a.reviewFormat?'review':'invalid verdict')
    }else{
      assert.equal(a.verdict,undefined)
      assert.ok(['tests','invalid patch','duplicate'].includes(a.reason))
    }
    if(a.reason==='invalid patch')assert.equal(a.digest,t.hashes[t.file])
    else if(a.reason==='duplicate')assert.ok(digests.has(a.digest))
    else{
      assert.ok(proposal(a.digest,t.hashes[t.file],digests))
      digests.add(a.digest)
    }
    if(index<attempts.length-1)assert.ok(!a.focusedPass&&a.reason!=='invalid verdict')
  }
  assert.deepEqual(calls.map(r=>[r.id,r.attempt,r.role]),expectedCalls)
  assert.deepEqual(outcome,attempts.at(-1))
}
