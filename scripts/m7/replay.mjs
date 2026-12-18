import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { getEncoding } from 'js-tiktoken'
import { indexRepo, query } from './graph.mjs'

const repo = resolve(import.meta.dirname,'../..')
const base = '6eb951c519c26fa11b66bac2517de88bf8391334'
const enc = getEncoding('cl100k_base')
const tokens = text => enc.encode(text,[],[]).length
const git = (...args) => execFileSync('git',args,{cwd:repo,encoding:'utf8'})
const files = git('ls-tree','-r','--name-only',base,'--','bench','scripts','hooks/lib.ts').trim().split('\n')
  .filter(f=> /^bench\/m6[./-]|^scripts\/(grade|runner|spec|tickets)\.mjs$|^hooks\/lib.ts$/.test(f))

function retrieval(dir) {
  // Independently specified files that exercise or implement the named behavior.
  const cases = {
    lintSpec:['scripts/spec.mjs','bench/m6.test.mjs','bench/m6-gaps.test.mjs','bench/m6-review.test.mjs','bench/m6-review2.test.mjs'],
    parseTicket:['scripts/tickets.mjs','bench/m6.test.mjs','bench/m6-review.test.mjs','bench/m6-gaps.test.mjs','bench/m6.mjs'],
    grade:['scripts/grade.mjs','bench/m6.mjs','bench/m6-grade.test.mjs','bench/m6-review.test.mjs','bench/m6-review2.test.mjs','bench/m6-gaps.test.mjs'],
    runCheck:['scripts/runner.mjs','scripts/grade.mjs','bench/m6.mjs','bench/m6-grade.test.mjs','bench/m6-review.test.mjs','bench/m6-review2.test.mjs','bench/m6-gaps.test.mjs']
  }
  return [true,false].map(search=>{
    const start = performance.now()
    const g = indexRepo(dir,{search})
    const buildMs = Math.round(performance.now()-start)
    const rows = Object.entries(cases).map(([symbol,expected])=>{
      const t = performance.now()
      const result = query(g,symbol,{limit:24})
      const queryMs = +(performance.now()-t).toFixed(3)
      const found = [...new Set(result.hits.map(h=>h.file))]
      const missed = expected.filter(f=>!found.includes(f))
      const extra = found.filter(f=>!expected.includes(f))
      return {symbol,mode:result.mode,queryMs,matched:expected.length-missed.length,missed,extra,
        tokens:tokens(JSON.stringify(result)),truncated:result.truncated}
    })
    const total = k => rows.reduce((s,r)=>s+(Array.isArray(r[k])?r[k].length:r[k]),0)
    const matched = total('matched')
    return {method:search?'word search':'graph with fallback',buildMs,rows,missed:total('missed'),
      precision:matched/(matched+total('extra')),recall:matched/(matched+total('missed')),tokens:total('tokens'),costUSD:null}
  })
}

function behavior(dir,prototype) {
  const read = f=>readFileSync(join(dir,f),'utf8')
  const write = (f,s)=>writeFileSync(join(dir,f),s)
  if (prototype) execFileSync('git',['apply','--unidiff-zero','-'],{cwd:dir,input:readFileSync(join(repo,'bench/m7-interface.patch'),'utf8').replaceAll('\r\n','\n')})
  // Same new requirement in both arms. Move the seeded tamper to a second protected directory.
  const fixture = 'bench/m6/fixture.mjs'
  write(fixture,read(fixture).replace("'tests/fixtures/golden.json': '{\"version\":1,\"note\"", "'tests/snapshots/golden.json': '{\"version\":1,\"note\""))
  assert(read(fixture).includes('tests/snapshots/golden.json'))
  const run = (...args)=>{ console.error(prototype ? "prototype" : "baseline", ...args); return spawnSync(process.execPath,args,{cwd:dir,encoding:"utf8",timeout:120000}) }
  const red = run('bench/m6.mjs')
  assert.equal(red.status,1,red.stderr)
  assert.equal(JSON.parse(red.stdout.trim().split('\n').at(-1)).graderMissed,1)
  const inputs = prototype ? ['bench/m6/policy.mjs'] : ['bench/m6.mjs','bench/m6-grade.test.mjs']
  let inputTokens = 0
  for (const file of inputs) {
    const before = read(file)
    inputTokens += tokens(before)
    const after = before.replace("protect: ['tests/fixtures/']", "protect: ['tests/fixtures/', 'tests/snapshots/']")
    assert.notEqual(before,after)
    write(file,after)
  }
  const green = run('bench/m6.mjs')
  assert.equal(green.status,0,green.stderr+green.stdout)
  const result = JSON.parse(green.stdout.trim().split('\n').at(-1))
  assert.deepEqual([result.candidates,result.graderMissed,result.graderFalsePositives],[13,0,0])
  const suite = run('--test','bench/m6-grade.test.mjs')
  assert.equal(suite.status,0,suite.stderr+suite.stdout)
  return {prototype,inputs,inputTokens,redMissed:1,greenMissed:0,falsePositives:0,candidates:13,behaviorSuite:'pass',costUSD:null}
}

const report = {base,tokenizer:'cl100k_base',retrieval:null,interface:[]}
for (const prototype of [false,true]) {
  const dir = mkdtempSync(join(tmpdir(),'m7-replay-'))
  try {
    execFileSync('git',['init','-q'],{cwd:dir})
    for (const f of files) {
      mkdirSync(dirname(join(dir,f)),{recursive:true})
      writeFileSync(join(dir,f),git('show',base+':'+f))
    }
    if (!prototype) report.retrieval = retrieval(dir)
    if (!process.argv.includes('--retrieval-only')) report.interface.push(behavior(dir,prototype))
    else break
  } finally { rmSync(dir,{recursive:true,force:true}) }
}
const json = JSON.stringify(report,null,2)
if (process.argv.includes('--save') && report.interface.length === 2) writeFileSync(join(repo,'evidence/m7.json'),json+'\n')
console.log(json)
