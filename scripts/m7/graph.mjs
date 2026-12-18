import { posix } from 'node:path'
import { createRequire } from 'node:module'
import { snapshot } from './repo.mjs'

const require = createRequire(import.meta.url)
const isTest = f => /(^|\/)(?:__tests__|tests?|spec)\/|[._-](test|spec)\.[cm]?js$/i.test(f)
const name = n => n?.name ?? n?.value
function walk(node, visit) {
  if (!node?.type) return
  visit(node)
  for (const child of Object.values(node)) {
    if (Array.isArray(child)) for (const n of child) walk(n,visit)
    else if (child?.type) walk(child,visit)
  }
}
function parseFile(g,file,text,parse) {
  const warn = reason => g.warnings.add(reason)
  const info = {defs:[],calls:[],edges:[],aliases:[]}
  const at = n => n.loc.start.line
  function dependency(node,source,pairs) {
    if (typeof source !== 'string') return warn('computed import')
    if (!source.startsWith('.')) {
      if (!source.startsWith('node:')) warn('package or alias')
      return
    }
    const path = posix.join(posix.dirname(file),source)
    const matches = [path,...['.js','.mjs','.cjs','/index.js','/index.mjs','/index.cjs'].map(s=>path+s)].filter(f=>g.files.has(f))
    if (matches.length !== 1) return warn('unresolved import')
    info.edges.push({file,target:matches[0],line:at(node),pairs})
  }
  const ast = parse(text,{sourceType:'module',ecmaVersion:'latest',locations:true,allowHashBang:true})
  for (const stmt of ast.body) {
    const n = stmt.declaration ?? stmt
    const define = id => {
      if (id?.type !== 'Identifier') return warn('destructuring or anonymous export')
      info.defs.push({symbol:id.name,line:at(id)})
    }
    if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') define(n.id)
    if (n.type === 'VariableDeclaration') for (const d of n.declarations) define(d.id)
    if (stmt.type === 'ExportDefaultDeclaration') info.aliases.push([name(n.id ?? n),'default'])
    if (stmt.type === 'ImportDeclaration') dependency(stmt,n.source.value,n.specifiers.map(s=>[
      name(s.imported) ?? (s.type === 'ImportDefaultSpecifier' ? 'default' : '*'),s.local.name]))
    if (stmt.type === 'ExportNamedDeclaration') {
      const pairs = stmt.specifiers.map(s=>[name(s.local),name(s.exported)])
      if (stmt.source) dependency(stmt,stmt.source.value,pairs)
      else info.aliases.push(...pairs)
    }
    if (stmt.type === 'ExportAllDeclaration') dependency(stmt,stmt.source.value,[['*',name(stmt.exported) ?? '*']])
  }
  walk(ast,n=>{
    if (n.type === 'ImportExpression') {
      warn('dynamic import')
      dependency(n,n.source.value,[])
    }
    if (n.type !== 'CallExpression' && n.type !== 'NewExpression') return
    const c = n.callee
    if (isTest(file) && /^(?:spawn|execFile)(?:Sync)?$/.test(c.name)) {
      const [exe,argv] = n.arguments
      if (exe?.value === 'node' || (exe?.object?.name === 'process' && exe.property?.name === 'execPath')) {
        const script = argv?.elements?.[0]?.value
        const target = typeof script === 'string' && posix.normalize(script)
        if (g.files.has(target)) info.edges.push({file,target,line:at(n),pairs:[]})
        else warn('unresolved CLI')
      }
    }
    if (c.name === 'require') {
      warn('CommonJS')
      dependency(n,n.arguments[0]?.value,[])
    }
    if (c.type === 'Identifier') info.calls.push({symbol:c.name,line:at(n)})
    if (c.type === 'MemberExpression') {
      if (c.computed && c.property.type !== 'Literal') warn('computed call')
      else info.calls.push({symbol:name(c.property),owner:name(c.object),line:at(n)})
    }
  })
  return info
}

export function indexRepo(dir,{search=false}={}) {
  const {root,files,skipped,stamp} = snapshot(dir,true)
  const g = {root,stamp,files,modules:new Map(),reverse:new Map(),warnings:new Set(),search}
  if (skipped) g.warnings.add('skipped sources')
  if (search) return g
  let parse
  try { parse = require('acorn').parse } catch { g.warnings.add('parser unavailable'); return g }
  for (const [file,text] of files) {
    try {
      const info = parseFile(g,file,text,parse)
      g.modules.set(file,info)
      for (const e of info.edges) {
        if (!g.reverse.has(e.target)) g.reverse.set(e.target,[])
        g.reverse.get(e.target).push(e)
      }
    } catch { g.warnings.add('parse error') }
  }
  return g
}

// Over-approximate impact at module boundaries. Keep direct symbol evidence separate
// from possible transitive dependencies. Never treat missing edges as proof of safety.
export function query(g,symbol,{limit=24,search=g.search}={}) {
  if (!/^[A-Za-z_$][\w$]{0,95}$/.test(symbol) || typeof symbol !== 'string') throw Error('Expected a JavaScript identifier')
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw Error('Expected limit 1..100')
  if (snapshot(g.root,true).stamp !== g.stamp) throw Error('Stale index, rebuild before querying')
  const warnings = new Set(search && !g.search ? [] : g.warnings)
  const rows = new Map(), queue = [], seen = new Set()
  function add(kind,file,line) {
    if (file.length > 300) { warnings.add('long path'); return }
    rows.set(JSON.stringify([kind,file,line]),{file,line,kind})
  }
  if (!search) {
    for (const [f,m] of g.modules) for (const d of m.defs) if (d.symbol === symbol) {
      add('definition',f,d.line)
      queue.push([f,symbol])
    }
    if (queue.length !== 1) warnings.add(queue.length ? 'multiple definitions' : 'definition unavailable')
    for (const [file,local,member] of queue) {
      const id = JSON.stringify([file,local,member])
      if (seen.has(id)) continue
      seen.add(id)
      const m = g.modules.get(file)
      if (local && m) {
        for (const [from,to] of m.aliases) if (from === local) queue.push([file,to,member])
        for (const c of m.calls) if (member ? c.owner === local && c.symbol === member : !c.owner && c.symbol === local)
          add('call',file,c.line)
      }
      for (const e of g.reverse.get(file) ?? []) {
        const matches = e.pairs.filter(([from])=>local && (from === local || from === '*'))
        add(isTest(e.file) ? 'test' : matches.length ? 'import' : 'dependent',e.file,e.line)
        if (!matches.length) queue.push([e.file,null])
        for (const [from,to] of matches) {
          const namespace = from === '*' && to !== '*'
          if (namespace && member) warnings.add('nested namespace')
          queue.push([e.file,to === '*' ? local : to,namespace ? local : member])
        }
      }
    }
  }
  if (search || warnings.size) {
    const literal = new RegExp('(?<![\\w$])'+symbol.replaceAll('$','\\$&')+'(?![\\w$])')
    const existing = new Set([...rows.values()].map(r=>r.file+':'+r.line))
    for (const [file,text] of g.files) {
      let line = 0
      for (const s of text.split(/\r\n?|\n/)) {
        line++
        if (literal.test(s) && !existing.has(file+':'+line)) add(isTest(file)?'test':'search',file,line)
      }
    }
  }
  const priority = ['definition','test','call','import','search','dependent']
  const sorted = [...rows.values()].sort((a,b)=>priority.indexOf(a.kind)-priority.indexOf(b.kind))
  return {mode:search?'search':warnings.size?'fallback':'graph',warnings:[...warnings],hits:sorted.slice(0,limit),truncated:sorted.length>limit}
}
