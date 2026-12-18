import { fixtures } from './fixtures.mjs'
import { packet, measureKey, model } from './codec.ts'
import { read } from './live.mjs'

export const ids=['uniform','small']
export const tool={
  name:'summary',description:'Read one public Lean Planes benchmark summary by fixture ID.',
  inputSchema:{type:'object',properties:{fixture:{type:'string',enum:ids}},required:['fixture'],additionalProperties:false},
  annotations:{readOnlyHint:true,openWorldHint:false}
}

export function summary(id) {
  if (!ids.includes(id)) throw Error('Unsupported fixture')
  const {data}=fixtures.find(c=>c.id===id)
  if (id==='small') return packet('data',data)
  const key=measureKey(data)
  const rows=read('inbound.jsonl').filter(r=>r.id===id && r.key===key && r.model===model)
  const evidence=rows.find(r=>r.format==='json'), toon=rows.find(r=>r.format==='toon')
  return packet('runs',data,{key,model,json:evidence?.first,toon:toon?.first,
    verified:evidence?.pass===true && toon?.pass===true})
}

export function respond(req) {
  const rpc={jsonrpc:'2.0',id:req?.id??null}
  const error=(code,message)=>({...rpc,error:{code,message}})
  if (req?.jsonrpc!=='2.0' || typeof req.method!=='string') return error(-32600,'Invalid request')
  if (!Object.hasOwn(req,'id')) return null
  switch(req.method) {
    case 'initialize': return {...rpc,result:{protocolVersion:'2025-11-25',capabilities:{tools:{}},
      serverInfo:{name:'lean-fixture',version:'1.0.0'}}}
    case 'ping': return {...rpc,result:{}}
    case 'tools/list': return {...rpc,result:{tools:[tool]}}
    case 'tools/call': {
      const args=req.params?.arguments
      if(req.params?.name!=='summary' || !args || Object.keys(args).join()!=='fixture' || !ids.includes(args.fixture))
        return error(-32602,'Invalid fixture request')
      return {...rpc,result:{content:[{type:'text',text:summary(args.fixture).text}]}}
    }
    default: return error(-32601,'Unknown method')
  }
}
