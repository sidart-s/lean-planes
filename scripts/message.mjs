import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { isAbsolute } from 'node:path'
import { compile } from './intent.mjs'
import { freezeDesign } from './independent.mjs'
import { factory } from './factory.mjs'
import { loadRunnerConfig, outside } from './runner.mjs'
import { parseTicket, validateTickets } from './tickets.mjs'

const blocked=reason=>({status:'blocked',reason})

// Only the controller supplies root, storage and settings. User input is request alone.
export function submit(root,home,configPath,request,after) {
  const external=(path,label)=>{
    if (!path || typeof path!=='string' || !existsSync(path)) throw Error('missing '+label)
    if (!isAbsolute(path) || !outside(path,root) || !statSync(path).isFile()) throw Error('unsafe '+label)
    return realpathSync(path)
  }
  let controller,phase='configuration'
  try {
    const config=JSON.parse(readFileSync(external(configPath,'configuration'),'utf8'))
    if(config.acceptanceMode!==undefined && !['observe','supervised'].includes(config.acceptanceMode))
      return blocked('invalid acceptance mode')
    const writer=external(config.writer,'writer')
    const runner=external(config.runner,'runner')
    phase='runner'
    const {checks}=loadRunnerConfig(runner,{worktree:root})
    phase='request'
    const spec=compile(request,config,checks)
    const tickets=spec.documents.map(parseTicket)
    if(tickets.some(t=>t.errors.length)||!validateTickets(tickets,{checks}).ok) return blocked('invalid ticket graph')
    if(!spec.ready.length) return {...blocked('decision or risk review required'),spec}
    phase='independent design'
    for(const slice of spec.slices) if(!spec.paused.includes(slice.ticket))
      slice.design=freezeDesign(slice,config)
    phase='supervised dispatch'
    if(config.worker!==undefined){
      phase='Linux worker'
      if(process.platform!=='linux' || process.getuid()===0 || config.worker?.profile!=='linux-offline' ||
        !Array.isArray(config.worker.files)) return blocked('invalid or unavailable Linux worker')
      spec.worker=config.worker
    }
    controller=factory(root,home,config.acceptanceMode)
    return controller.start({writer,runner,limits:spec.budget,protect:config.protect},spec,after)
  } catch(error) {
    return blocked(/^(?:(?:missing|unsafe) (?:configuration|writer|runner)|request id conflict|factory busy|unsupported intent|missing dependency|dependency cycle|unknown continuation|integration required|budget exhausted or unknown)$/.test(error.message)
      ?error.message:'invalid or unavailable '+phase)
  } finally { controller?.close() }
}
