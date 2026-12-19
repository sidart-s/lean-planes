// Data only. The status line and pane share the same validation.
export function skinTokens(raw: string) {
  if (raw.length > 16384) throw Error('Oversized palette')
  const pack = JSON.parse(raw.replace(/^\uFEFF/, ''))
  const keys = ['claude', 'planMode', 'success', 'error', 'userMessageBackground']
  if (!pack || Object.keys(pack).length !== 3 ||
      typeof pack.name !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 _-]{0,47}$/.test(pack.name) ||
      !['light', 'dark'].includes(pack.base) || !pack.overrides ||
      Object.keys(pack.overrides).length !== keys.length ||
      !keys.every(k => typeof pack.overrides[k] === 'string' && /^#[0-9a-f]{6}$/i.test(pack.overrides[k])))
    throw Error('Invalid Lean skin. Check name, base and five #RRGGBB overrides.')
  return pack.overrides as Record<'claude' | 'planMode' | 'success' | 'error' | 'userMessageBackground', string>
}

export function paneColors(raw: string) {
  try {
    const p = skinTokens(raw)
    return {sonnet:p.claude, opus:p.planMode, rules:p.success, haiku:p.claude, error:p.error}
  } catch {
    return {sonnet:'#E8915B', opus:'#B39DDB', rules:'#6FCF8E', haiku:'#7FB3F5', error:'#FF8295'}
  }
}
