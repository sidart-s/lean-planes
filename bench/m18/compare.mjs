import { replay } from './replay.mjs'

export async function compare(){
  const rows=[]
  for(let i=0;i<6;i++) for(const width of i%2?[2,1]:[1,2]){
    const {result,peak}=await replay({width,timed:true})
    const {status,elapsedMs,budget,integration,candidates}=result
    rows.push({width,peak,status,elapsedMs,spent:budget.spent,
      order:candidates.map(c=>c.id),integration})
  }
  const signature=({status,spent,order,integration})=>JSON.stringify([status,spent,order,integration])
  const equivalent=rows.every(r=>r.status==='review' && signature(r)===signature(rows[0]))
  return {synthetic:true,equivalent,rows,defaultWidth:1}
}
