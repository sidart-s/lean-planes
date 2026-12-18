import { ask,read,save } from './live.mjs'
import { grade,outputPrompt,instructions } from './output.mjs'
import { sha } from '../protocol.mjs'

const log='outbound.jsonl'
const saved=read(log)
for(const [id,order] of [['A',['json','toon']],['B',['toon','json']]]) {
  for(const format of order) {
    if (saved.some(r=>r.id===id && r.format===format)) continue
    const attempts=[]
    for(let i=0;i<2;i++) {
      const repair=i?'Prior answer failed the '+attempts[0].status+' check. Regenerate the entire report carefully.':''
      const {answer,stats}=ask(outputPrompt(format,repair))
      if(stats.tools.length || stats.turns!==1) throw Error('Unexpected tool or turn')
      const {status}=grade(format,answer)
      attempts.push({...stats,status,repair,hash:sha(answer),...(status==='pass'?{answer}:{})})
      if(status==='pass') break
    }
    save(log,{id,format,pass:attempts.at(-1).status==='pass',instructionBytes:Buffer.byteLength(instructions[format]),
      first:attempts[0].first,output:attempts.reduce((n,r)=>n+r.output,0),ms:attempts.reduce((n,r)=>n+r.ms,0),attempts})
  }
}
