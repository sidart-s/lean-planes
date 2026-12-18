import { encode } from '@toon-format/toon'
import { plain,fixtures,question } from './fixtures.mjs'
import { ask,read,save } from './live.mjs'
import { measureKey } from './codec.ts'

const log='inbound.jsonl'
const formats={json:JSON.stringify,toon:encode,plain}
const order=Object.keys(formats)
const rows=read(log)
for(const c of fixtures) {
  for (const format of order) {
    const key=measureKey(c.data)
    if (rows.some(r=>r.id===c.id && r.key===key && r.format===format)) continue
    const payload=formats[format](c.data)
    const prompt=question(c,payload)
    const {answer,stats}=ask(prompt)
    if (stats.tools.length || stats.turns!==1) throw Error('Unexpected tool or turn')
    save(log,{id:c.id,format,key,pass:answer===c.answer,...stats})
  }
  order.push(order.shift())
}
