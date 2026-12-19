import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'

const cwd=fileURLToPath(new URL('../',import.meta.url))
const baseline=JSON.parse(readFileSync(new URL('../bench/m19/supervised-v1.json',import.meta.url)))
test('v1 supervised baseline covers each required decision',()=>{
  assert.deepEqual(baseline.cases.map(c=>c.id),['routine','ambiguous','sensitive','invalid','budget','interruption','conflict'])
  for(const [file,digest] of Object.entries(baseline.fixtures)){
    assert.equal(createHash('sha256').update(readFileSync(cwd+file,'utf8').replaceAll('\r\n','\n')).digest('hex'),digest,file)
  }
})
for(const {id,file,name,expected,human} of baseline.cases){
  test('supervised v1 '+id+' — '+expected,()=>{
    assert.ok(baseline.fixtures[file] && human && name)
    const env={...process.env}
    delete env.NODE_TEST_CONTEXT
    const r=spawnSync(process.execPath,['--test','--test-reporter=tap','--test-name-pattern=^'+name+'$',file],{cwd,env,encoding:'utf8',timeout:60000})
    assert.equal(r.status,0,r.stdout+r.stderr)
    assert.match(r.stdout,/^# pass 1$/m)
    assert.ok(r.stdout.split(/\r?\n/).includes('ok 1 - '+name),r.stdout)
  })
}
