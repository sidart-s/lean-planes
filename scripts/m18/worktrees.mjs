import { mkdtempSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'

// Only handles issued by this adapter may be removed. Writer worktrees and
// their detached commits remain available until the controller releases them.
export function worktrees(root,base,git){
  const revision=x=>typeof x==='string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(x)
  if(!isAbsolute(root) || !isAbsolute(tmpdir()) || !revision(base)) throw Error('invalid worktree root or base')
  const owned=new Map()
  function fresh(){
    return git(root,'rev-parse','HEAD').trim()===base &&
      !git(root,'status','--porcelain','--untracked-files=all','--ignore-submodules=none')
  }
  function close(tree){
    const entry=owned.get(tree)
    if(!entry) throw Error('unowned worktree')
    git(root,'worktree','remove','--force',tree)
    owned.delete(tree)
    rmdirSync(entry.dir)
  }
  function open(id,commits=[]){
    if(typeof id!=='string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(id) ||
      [...owned.values()].some(entry=>entry.id===id) || !Array.isArray(commits) ||
      !Array.from(commits).every(c=>revision(c) && c.length===base.length))
      throw Error('invalid worktree request')
    if(!fresh()) throw Error('stale base')
    const dir=mkdtempSync(join(tmpdir(),'lean-m18-'))
    const tree=join(dir,'tree')
    try {
      git(root,'worktree','add','--detach','-q',tree,base)
      owned.set(tree,{id,dir})
      for(const commit of commits){
        try {
          git(tree,'-c','user.name=Local integration','-c','user.email=local@localhost',
            '-c','rerere.enabled=false','cherry-pick','--no-gpg-sign',commit)
        } catch {throw Error('integration conflict')}
      }
      if(!fresh()) throw Error('stale base')
      return tree
    } catch(error){
      if(owned.has(tree)) close(tree)
      else {
        // Never recursively delete a partially registered Git worktree.
        try {rmdirSync(dir)} catch {throw Error('incomplete worktree requires inspection')}
      }
      throw error
    }
  }
  return {fresh,open,close}
}
