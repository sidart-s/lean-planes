import {execFileSync,spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const root=join(import.meta.dirname,'..')
const fixed='6eb951c519c26fa11b66bac2517de88bf8391334'
const candidate='46f1ce741e487627e5433d735dbb980434b1d7cb'
const git=(...args)=>execFileSync('git',args,{cwd:root})
export function replay(revisions,suites,flags,expected){
  const tests=suites.map(path=>git('show',revisions[1]+':'+path))
  const runs=[]
  for(const [i,revision] of revisions.entries()){
    const dir=mkdtempSync(join(tmpdir(),'lp-history-'))
    try {
      git('clone','-q','--local','--no-checkout',root,dir)
      git('-C',dir,'checkout','-q','--detach',revision)
      suites.forEach((path,j)=>writeFileSync(join(dir,path),tests[j]))
      const start=performance.now()
      const result=spawnSync(process.execPath,['--test','--test-reporter=tap',...flags,...suites],
        {cwd:dir,encoding:'utf8',timeout:120000})
      const ms=Math.round(performance.now()-start)
      const cases=[...result.stdout.matchAll(/^(not ok|ok) \d+ - (.+)$/gm)]
        .map(([,status,name])=>({name,pass:status==='ok'}))
      assert.equal(cases.length,expected,result.stderr+result.stdout)
      assert.equal(result.status,i===0?1:0,result.stdout)
      assert(cases.every(c=>c.pass===(i!==0)),result.stdout)
      assert.match(result.stdout,/# skipped 0\r?\n# todo 0/)
      if(!i){
        const pinError=result.stdout.includes('Check probe: every ${HELDOUT} file it runs must be pinned')
        assert.equal(result.stdout.match(/ERR_ASSERTION/g)?.length,expected-(pinError?1:0),result.stdout)
        if(pinError) cases.at(-1).error='original runner rejected the pinned filename with spaces before execution'
      }
      if(i) assert.deepEqual(cases.map(c=>c.name),runs[0].cases.map(c=>c.name))
      runs.push({revision:git('-C',dir,'rev-parse','HEAD').toString().trim(),ms,cases})
    } finally { rmSync(dir,{recursive:true,force:true}) }
  }
  return runs
}
if(import.meta.main){
  const history=replay([fixed+'^',fixed,candidate],['bench/m6-gaps.test.mjs'],[],9)
  const review=replay([candidate+'^',candidate],['bench/review.test.mjs','tests/acceptance.test.mjs'],
    ['--test-name-pattern=^(citation ranges reject|fractional counters cannot)'],2)
  console.log(JSON.stringify({node:process.version,platform:process.platform,history,review},null,2))
}
