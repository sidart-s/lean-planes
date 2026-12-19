// Called under the M8 job transaction. Totals are cumulative across accepted slices.
export function advance(spec,history,after,integrated) {
  const rows=history.filter(r=>r.request?.id===spec.id)
  const last=rows.at(-1)
  if(rows.some(r=>JSON.stringify(r.request)!==JSON.stringify(spec))) throw Error('request id conflict')
  if(after!==undefined && !rows.some(r=>r.id===after)) throw Error('unknown continuation')
  if(last && (after!==last.id || last.status!=='accepted')) return {result:last}

  const done=new Set()
  for(const row of rows) {
    if(row.status!=='accepted' || !integrated(row.head)) throw Error('integration required')
    done.add(row.ticket.id)
  }
  const remaining=spec.slices.filter(s=>!done.has(s.ticket))
  const next=remaining.find(s=>!spec.paused.includes(s.ticket) && s.dependencies.every(d=>done.has(d)))
  if(!next) {
    const result={spec,completed:[...done],total:last?.total}
    return {result:remaining.length
      ? {...result,status:'blocked',reason:'decision or risk review required'}
      : {...result,status:'complete'}}
  }
  if(last) {
    for(const k of ['attempts','input','output','ms','usd']) {
      const n=last.total?.[k]
      if(!Number.isFinite(n)||n<0||n>=spec.budget[k]||(k!=='usd'&&!Number.isSafeInteger(n)))
        throw Error('budget exhausted or unknown')
    }
  }
  return {ticket:next.ticket,total:last && {...last.total},rows}
}

// Only the caller that claimed the new job drives it. Replays are read-only.
export function drive(controller,state) {
  for(const expected of ['prepared','written']) {
    if(state.status===expected) state=controller.act(state.id,'step')
  }
  return state
}
