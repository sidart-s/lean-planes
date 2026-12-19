import { searchRepo } from '../m9/index.mjs'
import { indexRepo, query } from './graph.mjs'
import { remember, recall } from './memory.mjs'

const usage = 'Expected search|search-docker|graph SYMBOL [LIMIT], or remember|recall term|decision KEY FILE LINE [--verified], or remember|recall command CHECK FILE CONFIG'
function main([action,kind,key,scope,arg,confirm,...extra]) {
  const dir = process.cwd()
  if (action === 'search' || action === 'search-docker' || action === 'graph') {
    if (!kind || scope !== undefined) throw Error(usage)
    const limit = Number(key ?? 24)
    if (action === 'search-docker') {
      const result = searchRepo(dir,[kind],{limit,native:'docker'})
      if (result.engine !== 'rust') console.error('Docker unavailable. Using JS:',result.reason)
      return result.value[0]
    }
    if (action === 'search') return searchRepo(dir, [kind], {limit}).value[0]
    return query(indexRepo(dir),kind,{limit})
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
