import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { tickets, limits } from '../bench/m18/fixtures.mjs'
import { git } from '../scripts/slice.mjs'
import { pilot } from '../scripts/m18/native.mjs'

test('Linux offline serial and parallel candidates have identical integrated trees and spend',
  {skip:process.env.LEAN_M18_REQUIRED!=='1'},async t=>{
    const home=mkdtempSync(join(tmpdir(),'lean-m18-host-')),root=join(home,'repo')
    const writer=join(home,'writer.mjs'),runner=join(home,'runner.json')
    t.after(()=>rmSync(home,{recursive:true,force:true}))
    for(const dir of [root,join(root,'src'),join(root,'tests'),join(home,'hidden')]) mkdirSync(dir)
    git(root,'init','-q')
    writeFileSync(join(root,'protected.txt'),'do not mount')
    const files=[],checks={suite:{argv:['node','--test','tests/*.test.mjs']}}
    const implementations={
      A:'export default xs=>xs.reduce((a,b)=>a+b,0)',
      B:'export default n=>Math.floor(n/10)',
      C:"import a from './subtotal.mjs';import b from './discount.mjs';export default xs=>a(xs)-b(a(xs))"
    }
    const batch=tickets.map(({id,dependsOn,files:[file],budget,verify})=>{
      const visible='tests/'+id+'.test.mjs',hidden=id+'.mjs'
      files.push(file,visible)
      writeFileSync(join(root,file),'export default ()=>-1')
      const make=(input,output)=>`import test from 'node:test'
        import assert from 'node:assert/strict'
        import run from '/work/${file}'
        test('example',()=>assert.equal(run(${input}),${output}))`
      const probe=make(id==='B'?19:'[7,4]',{A:11,B:1,C:10}[id])
      writeFileSync(join(root,visible),make(id==='B'?20:'[21,9]',{A:30,B:2,C:27}[id]))
      writeFileSync(join(home,'hidden',hidden),probe)
      checks[verify[0]]={argv:['node','--test',visible]}
      checks[verify[1]]={argv:['node','--test','${HELDOUT}/'+hidden],heldout:true,
        files:{[hidden]:createHash('sha256').update(probe).digest('hex')}}
      return {id,dependsOn,files:[file],budget,verify,risk:'low',
        expected:'Correct invoice arithmetic',negative:'Preserve integer rounding'}
    })
    writeFileSync(writer,`import { readFileSync } from 'node:fs'
      const {ticket}=JSON.parse(readFileSync(0,'utf8'))
      const code=${JSON.stringify(implementations)}
      await new Promise(resolve=>setTimeout(resolve,500))
      console.log(JSON.stringify({green:{[ticket.files[0]]:code[ticket.id]},usage:{input:100,output:50,usd:0.1}}))`)
    writeFileSync(runner,JSON.stringify({version:1,heldoutDir:'hidden',checks}))
    git(root,'add','.')
    git(root,'-c','user.name=Test','-c','user.email=test@example.com','commit','--no-gpg-sign','-qm','base')
    const base=git(root,'rev-parse','HEAD').trim()
    const revisions=[]
    for(const width of process.env.LEAN_M18_REVERSE==='1'?[2,1]:[1,2]){
      const result=await pilot({home,root,base,writer,runner,files,protect:['protected.txt'],
        tickets:batch,limits,width,ms:180000})
      try {
        assert.equal(result.status,'review',result.reason)
        assert.deepEqual(result.budget.spent,limits)
        assert.equal(result.integration.length,7)
        const log=readFileSync(result.log,'utf8').trim().split('\n').map(JSON.parse)
        revisions.push(log.find(row=>row.id==='suite').revision)
        assert.equal(git(root,'rev-parse','HEAD').trim(),base)
        assert.equal(git(root,'status','--porcelain'),'')
        t.diagnostic(JSON.stringify({width,elapsedMs:result.elapsedMs,spent:result.budget.spent}))
      } finally {
        for(const a of result.attempts.filter(a=>a.commit)){
          git(root,'worktree','remove','--force',a.tree)
          rmdirSync(dirname(a.tree))
        }
      }
    }
    assert.equal(revisions[0],revisions[1])
  })
