// Explicit integration check. Never silently count a JavaScript fallback as Rust.
import assert from 'node:assert/strict'
import {searchBatch, summary, reviewDecision} from '../../scripts/m9/index.mjs'
import {sample, telemetry} from './fixtures.ts'
assert.equal(process.platform,'win32')
const args = process.argv.slice(2)
if (args.length && (args.length !== 2 || args[0] !== '--native-dir' || !args[1]))
  throw Error('Expected --native-dir PATH, or no arguments for Docker Desktop')
const options = args.length ? {packageDir:args[1]} : {native:'docker'}
const label = args.length ? 'Windows native Rust' : 'Rust via Docker Desktop'
const review=JSON.stringify({verdict:'APPROVE',risk:'low',findings:[{file:'limit.js',line:1,reason:'Checked boundary'}]})
for (const [fn,data] of [[searchBatch,sample],[summary,telemetry(24)],[reviewDecision,review],[reviewDecision,'bad verdict']]) {
  const start=performance.now()
  const result=fn(data,options)
  assert.equal(result.engine,'rust',result.reason)
  assert.deepEqual(result.value,fn(data,{native:false}).value)
  console.log(fn.name, label, 'parity OK', Math.round(performance.now()-start),'ms')
}
