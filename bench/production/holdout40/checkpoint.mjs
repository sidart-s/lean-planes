import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {validateAttempts} from './recovery.mjs'
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8')
const rows=f=>read(f+'.jsonl').trim().split(/\r?\n/).map(JSON.parse)
const manifest=read('tasks.json')
assert.equal(createHash('sha256').update(manifest).digest('hex'),'0542e4dd8fc4fa83866cb07fb03e88b6090e0e5b999cb21559bf3f043f27b804')
const tasks=JSON.parse(manifest),controls=rows('controls'),events=rows('main/receipts'),attempts=rows('main/attempts'),replay=rows('replay')
assert.equal(new Set(tasks.map(t=>t.id)).size,40)
let completed=0,verified=0,checks=0
for(const t of tasks){
 const same=r=>r.id===t.id
 const c=controls.find(same)
 assert.equal(c.base.status,'fail')
 assert.equal(c.reference.status,'pass')
 for(const k of ['base','reference'])assert.equal(c[k].tests,t.count)
 const history=attempts.filter(same)
 const calls=events.filter(r=>same(r)&&r.role)
 const finals=events.filter(r=>same(r)&&r.reason)
 if(!finals.length)continue
 assert.equal(finals.length,1)
 assert.ok(history.every(a=>a.assisted===false))
 validateAttempts(t,history,calls,finals[0])
 completed++
 if(!finals[0].focusedPass)continue
 const r=replay.find(same)
 assert.ok(r.passed&&r.checksPreserved&&r.digest===finals[0].digest&&r.summary.startsWith(t.count+' passed'))
 verified++
 checks+=t.count
}
assert.equal(replay.length,verified)
console.log({assigned:tasks.length,completed,verified,checks})
