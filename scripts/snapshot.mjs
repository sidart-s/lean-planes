import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'

export function manifest(extra,files,protect){
  if(!Array.isArray(extra)) throw Error('invalid worker profile')
  const paths=[...new Set([...files,...extra])]
  if(!paths.length || paths.length>512 || paths.some(f=>
    typeof f!=='string' || !f.split('/').every(p=>/^[\w-][\w.-]*$/.test(p)) ||
    /(^|\/)(secrets?|credentials?|node_modules)(\/|$)|\.(pem|key|p12)$/i.test(f) ||
    protect.some(p=>f===p || f.startsWith(p+'/')))) throw Error('unsafe worker input')
  return paths
}

// Only a fresh private copy is mounted. No repository metadata or host directories.
export function withSnapshot(root,paths,run){
  const checked=manifest([],paths,[])
  const dir=mkdtempSync(join(tmpdir(),'lean-check-'))
  try {
    let bytes=0
    for(const f of checked){
      let src=root
      for(const part of f.split('/')){
        src=join(src,part)
        if(lstatSync(src).isSymbolicLink()) throw Error('linked worker input')
      }
      const stat=lstatSync(src)
      bytes+=stat.size
      if(!stat.isFile() || stat.nlink!==1 || bytes>32*1024*1024)
        throw Error('invalid worker file')
      const dest=join(dir,f)
      mkdirSync(dirname(dest),{recursive:true})
      copyFileSync(src,dest)
    }
    return run(dir)
  } finally {rmSync(dir,{recursive:true,force:true})}
}
