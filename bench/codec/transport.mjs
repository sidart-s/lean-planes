import { fileURLToPath } from 'node:url'
import { fixtures } from './fixtures.mjs'
import { summary,ids,tool } from './adapter.mjs'
import { ask,save,read,local } from './live.mjs'

const name='mcp__lean__summary'
const config={mcpServers:{lean:{type:'stdio',command:process.execPath,
  args:[fileURLToPath(new URL('stdio.mjs',import.meta.url)),...(local?['--local']:[])]}}}
const log='transport.jsonl'
const rows=read(log)
const order=['mcp','local','defined','empty','argument']
for (const id of ids) {
  const c=fixtures.find(c=>c.id===id)
  const packet=summary(id)
  const args=JSON.stringify({fixture:id})
  for (const format of order) {
    if (rows.some(r=>r.id===id && r.format===format)) continue
    const enabled=['mcp','defined'].includes(format)
    const inline=['local','defined'].includes(format)
    const prompt='Use the supplied summary. If missing, call the summary tool once for fixture "'+id+'" when available. If neither is available, reply NA. Reply only with the exact value.\n'+c.question+'\n'+
      (inline?packet.text:format==='argument'?args:'')
    const extra=enabled?['--mcp-config',JSON.stringify(config),'--allowedTools',name]:[]
    const {answer,stats,events}=ask(prompt,{extra})
    const blocks=events.filter(e=>['assistant','user'].includes(e.type)).flatMap(e=>e.message?.content??[])
    const calls=blocks.filter(b=>b.type==='tool_use')
    const results=blocks.filter(b=>b.type==='tool_result')
    if (stats.tools.some(t=>t!==name) || calls.some(b=>b.name!==name)) throw Error('Unexpected tool')
    const match=calls.length===1 && JSON.stringify(calls[0].input)===args &&
      results.length===1 && !results[0].is_error && (results[0].content===packet.text ||
        results[0].content?.[0]?.text===packet.text)
    const pass=(format==='mcp'?match:!calls.length) && answer===(inline || format==='mcp'?c.answer:'NA')
    save(log,{id,format,codec:packet.format,pass,definitionBytes:enabled?Buffer.byteLength(JSON.stringify(tool)):0,
      argumentsBytes:calls.length?Buffer.byteLength(args):0,resultBytes:Buffer.byteLength(packet.text),
      calls:calls.length,errors:results.filter(b=>b.is_error).length,...stats})
    if(!pass) console.log('Control failed',stats.tools,calls.map(b=>b.name),results.map(b=>b.is_error))
  }
  order.reverse()
}
