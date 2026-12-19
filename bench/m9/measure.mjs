// Linux container, Node 24. Each sample runs a separate process.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {performance} from 'node:perf_hooks'
import {createHash} from 'node:crypto'
import {searchBatch,summary} from '../../scripts/m9/index.mjs'
import {workload,telemetry} from './fixtures.ts'

const [, , kind, engine] = process.argv
if (kind) {
  const [fn,input] = kind === 'search' ? [searchBatch,workload()] : [summary,telemetry(600)]
  const start = performance.now()
  const result = fn(input,{native:engine==='rust'})
  const ms = performance.now()-start
  assert.equal(result.engine,engine,result.reason)
  const digest=createHash('sha256').update(JSON.stringify(result.value,(_,v)=>
    v && typeof v==='object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))) : v)).digest('hex')
  console.log(JSON.stringify({ms,digest}))
} else {
  for (const op of ['search','summary']) {
    const samples = {js:[],rust:[]}
    const digests = new Set()
    for (let i=0;i<5;i++) for (const mode of i%2 ? ['rust','js'] : ['js','rust']) {
      const start=performance.now()
      const run=spawnSync('/usr/bin/time',['-f','%M',process.execPath,fileURLToPath(import.meta.url),op,mode],{encoding:'utf8'})
      const cold=performance.now()-start
      assert.equal(run.status,0,run.stderr)
      const {ms,digest}=JSON.parse(run.stdout)
      digests.add(digest)
      samples[mode].push({cold,ms,rssKiB:Number(run.stderr.trim().split('\n').at(-1))})
    }
    assert.equal(digests.size,1,'result parity')
    for (const [mode,rows] of Object.entries(samples)) {
      const median=k=>rows.map(r=>r[k]).sort((a,b)=>a-b)[2].toFixed(1)
      console.log(op,mode,'median of 5: cold ms',median('cold'),'operation ms',median('ms'),'max RSS KiB',median('rssKiB'))
    }
  }
}
