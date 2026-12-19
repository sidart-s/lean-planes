import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { git } from '../scripts/slice.mjs'
import { worktrees } from '../scripts/m18/worktrees.mjs'

const base='a'.repeat(40)
const one='b'.repeat(40), two='c'.repeat(40)

function simulation(){
  let head=base, dirty='', conflict=false
  const calls=[]
  const run=(dir,cmd,...args)=>{
    if(cmd==='rev-parse') return head+'\n'
    if(cmd==='status') return dirty
    if(cmd==='worktree') return ''
    if(args.includes('cherry-pick')){
      calls.push(args.at(-1))
      if(conflict) throw Error('private conflict')
      return ''
    }
    throw Error('unexpected command')
  }
  return {trees:worktrees('/repo',base,run),calls,move:()=>head=one,
    dirty:()=>dirty='?? file',conflict:()=>conflict=true}
}

test('ordered combination, independent directories and restricted cleanup',()=>{
  const {trees,calls}=simulation()
  const tree=trees.open('combo',[one,two])
  const sibling=trees.open('other')
  assert.deepEqual(calls,[one,two])
  assert.notEqual(tree,sibling)
  try {
    assert.throws(()=>trees.close('/repo'))
    assert.throws(()=>trees.open('combo'))
  } finally {
    trees.close(tree)
    trees.close(sibling)
  }
})
test('unsafe names and arbitrary revisions are rejected before worktree creation',()=>{
  const {trees}=simulation()
  for(const id of ['../x','/tmp','--flag','a/b','a\\b','.',''])
    assert.throws(()=>trees.open(id))
  for(const commit of ['HEAD','--abort',one+'~1','abc'])
    assert.throws(()=>trees.open('ok',[commit]))
})
test('stale base and dirty parent block work',()=>{
  for(const field of ['dirty','move']){
    const s=simulation()
    s[field]()
    assert.equal(s.trees.fresh(),false)
    assert.throws(()=>s.trees.open('stale'),/stale base/)
  }
})
test('integration conflict leaves sibling owned',()=>{
  const s=simulation(), sibling=s.trees.open('writer')
  s.conflict()
  try {assert.throws(()=>s.trees.open('combo',[one]),/integration conflict/)}
  finally {s.trees.close(sibling)}
})

test('Linux detached integration preserves candidate commits and original checkout',
  {skip:process.platform!=='linux'},t=>{
    const root=mkdtempSync(join(tmpdir(),'lean-m18-test-'))
    t.after(()=>rmSync(root,{recursive:true,force:true}))
    git(root,'init','-q')
    function commit(dir,text){
      writeFileSync(join(dir,'item'),text+'\n')
      git(dir,'add','item')
      git(dir,'-c','user.name=Test','-c','user.email=test@example.com','commit','--no-gpg-sign','-qm',text)
      return git(dir,'rev-parse','HEAD').trim()
    }
    const start=commit(root,'initial')
    const trees=worktrees(root,start,git)
    const a=trees.open('writer-a'), b=trees.open('writer-b')
    try {
      const first=commit(a,'first'),second=commit(a,'second'),rival=commit(b,'conflicting')
      const integration=trees.open('merged',[first,second])
      try {assert.equal(readFileSync(join(integration,'item'),'utf8').trim(),'second')}
      finally {trees.close(integration)}
      assert.equal(existsSync(integration),false)
      assert.throws(()=>trees.open('conflicted',[first,rival]),/integration conflict/)
      assert.equal(git(a,'rev-parse','HEAD').trim(),second)
      assert.equal(git(b,'rev-parse','HEAD').trim(),rival)
      assert.ok(trees.fresh())
      commit(root,'moved')
      assert.equal(trees.fresh(),false)
    } finally {trees.close(a);trees.close(b)}
  })
