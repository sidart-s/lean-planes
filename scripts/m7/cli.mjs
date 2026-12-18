import { indexRepo, query } from './graph.mjs'
import { remember, recall } from './memory.mjs'

const usage = 'Expected search|graph SYMBOL [LIMIT], or remember|recall term|decision KEY FILE LINE [--verified], or remember|recall command CHECK FILE CONFIG'
function main([action,kind,key,scope,arg,confirm,...extra]) {
  const dir = process.cwd()
  if (action === 'search' || action === 'graph') {
    if (!kind || scope !== undefined) throw Error(usage)
    return query(indexRepo(dir,{search:action==='search'}),kind,{limit:Number(key ?? 24)})
  }
  if (!['remember','recall'].includes(action) || !['term','decision','command'].includes(kind) || !arg || extra.length) throw Error(usage)
  const command = kind === 'command'
  if (confirm !== (action === 'remember' && !command ? '--verified' : undefined)) throw Error(usage)
  const item = command ? {kind,key,scope,config:arg} : {kind,key,scope,line:Number(arg),verified:!!confirm}
  return action === 'remember' ? remember(dir,item) : recall(dir,item)
}
try {
  const result = main(process.argv.slice(2))
  console.log(JSON.stringify(result))
  if (!result) process.exitCode = 1
} catch (err) {
  console.error(err.message === usage ? usage : 'Evidence unavailable. Check the repository root, arguments and verification source.')
  process.exitCode = 2
}
