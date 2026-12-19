import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {cpSync,existsSync,mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {sample,telemetry} from '../m9/fixtures.ts'

const root=fileURLToPath(new URL('../../',import.meta.url))
const dir=mkdtempSync(join(tmpdir(),'lp-distribution-'))
const config=join(dir,'.claude'),source=join(dir,'market'),plugin=join(source,'plugin')
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const write=(file,value)=>writeFileSync(file,JSON.stringify(value,null,2))
const env={HOME:dir,USERPROFILE:dir,CLAUDE_CONFIG_DIR:config,CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1',
  DISABLE_AUTOUPDATER:'1',PATH:process.env.PATH,NO_COLOR:'1',TEMP:dir,TMP:dir,TMPDIR:dir}
for(const k of ['SystemRoot','ComSpec','PATHEXT','WINDIR']) if(process.env[k])env[k]=process.env[k]
const run=(cmd,args,input='')=>execFileSync(cmd,args,{cwd:dir,env,input,encoding:'utf8',timeout:60000,stdio:'pipe'})
const claude=(...args)=>run(process.env.LP_TEST_CLAUDE||'claude',['plugin',...args])
const id='lean-planes@lp-local-test'
const settings=join(config,'settings.json')
const mode=process.argv[2]??'js'
assert.ok(['js','rust'].includes(mode))
const installed=()=>read(join(config,'plugins','installed_plugins.json')).plugins[id]?.[0]
const platform=process.platform+'-'+process.arch
try{
  mkdirSync(config)
  write(settings,{theme:'dark',env:{LP_TEST_PRESERVE:'keep'}})
  mkdirSync(join(source,'.claude-plugin'),{recursive:true})
  for(const name of ['.claude-plugin','agents','hooks','scripts','skills','themes','types','LICENSE','README.md']){
    cpSync(join(root,name),join(plugin,name),{recursive:true})
  }
  if(mode!=='js'){
    const from=resolve(process.argv[3]??join(root,'native','dist',platform))
    cpSync(from,join(plugin,'native','dist',platform),{recursive:true})
  }
  const metadata=join(plugin,'.claude-plugin','plugin.json')
  const current=read(metadata)
  function publish(version){
    write(metadata,{...current,version})
    write(join(plugin,'scripts/m12/version-fixture.json'),{version})
    write(join(source,'.claude-plugin','marketplace.json'),{name:'lp-local-test',owner:{name:'Offline tests'},
      plugins:[{name:'lean-planes',source:'./plugin',version,description:current.description}]})
  }
  const skin=join(config,'themes','orchid.json')
  function preserved(){
    assert.equal(read(settings).theme,'dark')
    assert.equal(read(settings).env.LP_TEST_PRESERVE,'keep')
    assert.deepEqual(read(skin),read(join(plugin,'themes/packs/orchid.json')).skin)
  }
  async function verify(version,first=false){
    const item=installed()
    assert.equal(item.version,version)
    const base=item.installPath
    assert.equal(read(join(base,'scripts/m12/version-fixture.json')).version,version)
    assert.equal(existsSync(join(base,'native','dist',platform,'manifest.json')),mode==='rust')
    assert.equal(read(join(base,'.claude-plugin/plugin.json')).version,version)
    const mod=await import(pathToFileURL(join(base,'scripts/m9/index.mjs')))
    for(const [fn,data] of [[mod.searchBatch,sample],[mod.summary,telemetry(10)],[mod.reviewDecision,'invalid']]){
      const result=fn(data)
      assert.equal(result.engine,mode==='rust'?'rust':'js',result.reason)
      assert.deepEqual(result.value,fn(data,{native:false}).value)
    }
    if(first) {
      assert.equal(existsSync(skin),false)
      assert.equal(version,current.version)
      run(process.execPath,[join(base,'scripts/m12/skins.mjs'),'install',join(base,'themes/packs/orchid.json')])
    }
    run(process.execPath,[join(base,'scripts/statusline.mjs'),'--check',skin])
    assert.match(run(process.execPath,[join(base,'scripts/statusline.mjs'),'--skin',skin],'{}'),/LP .*ctx --/)
    preserved()
    console.log(platform,mode,version,'verified')
  }
  publish(current.version)
  claude('marketplace','add',source)
  claude('install',id)
  await verify(current.version,true)
  const [major,minor,patch]=current.version.split('.').map(Number)
  const next=[major,minor,patch+1].join('.')+'-test.1'
  for(const version of [next,current.version]){
    publish(version)
    claude('marketplace','update','lp-local-test')
    claude('update',id)
    await verify(version)
  }
  claude('uninstall',id,'--keep-data')
  assert.equal(installed(),undefined)
  preserved()
  claude('marketplace','remove','lp-local-test')
  preserved()
  console.log('Uninstalled and preserved custom theme and settings')
}finally{
  rmSync(dir,{recursive:true,force:true,maxRetries:3})
}
