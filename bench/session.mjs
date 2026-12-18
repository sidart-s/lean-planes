// Shadow evaluation only. The live 45% setting and its cooldown are unchanged.
export function warning(current, previous, threshold, adaptive) {
  if (current >= threshold) return true
  const growth = current - previous
  return adaptive && previous > 0 && current >= threshold * 0.75 && growth >= 10 && current + growth >= threshold
}

export function warnAt(trace, threshold, adaptive) {
  return trace.find((value,i)=>warning(value,trace[i-1] ?? 0,threshold,adaptive)) ?? null
}

// Several assistant content blocks can describe one API message. Keep its final counters.
export function usageFor(events) {
  const messages = new Map()
  for (const e of events) {
    if (e.type !== 'assistant') continue
    if (!e.message?.id || !e.message.usage) return null
    messages.set(e.message.id,e.message.usage)
  }
  const calls = [...messages.values()]
  if (!calls.length) return null
  function total(get) {
    const values = calls.map(get)
    return values.every(Number.isFinite) ? values.reduce((a,b)=>a+b,0) : null
  }
  return {
    input:total(u=>u.input_tokens), output:total(u=>u.output_tokens),
    read:total(u=>u.cache_read_input_tokens), write:total(u=>u.cache_creation_input_tokens),
    short:total(u=>u.cache_creation?.ephemeral_5m_input_tokens),
    long:total(u=>u.cache_creation?.ephemeral_1h_input_tokens),
    context:calls.map(u=>u.input_tokens+u.cache_read_input_tokens+u.cache_creation_input_tokens),
  }
}
