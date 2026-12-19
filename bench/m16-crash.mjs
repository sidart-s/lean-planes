// Native test child only. Abrupt exit at an exact SQLite transaction boundary.
import { DatabaseSync } from 'node:sqlite'
import { factory } from '../scripts/factory.mjs'

const [repo,home,target,json]=process.argv.slice(2)
const f=factory(repo,home)
const exec=DatabaseSync.prototype.exec
DatabaseSync.prototype.exec=function(sql){
  if(sql!=='COMMIT') return exec.call(this,sql)
  const row=this.prepare('SELECT data FROM jobs ORDER BY rowid DESC LIMIT 1').get()
  const status=row && JSON.parse(row.data).status
  if(target==='before-'+status) process.exit(86)
  const result=exec.call(this,sql)
  if(target==='after-'+status) process.exit(86)
  return result
}
let state=f.start(JSON.parse(json))
for(const action of ['step','step','approve']) state=f.act(state.id,action,state.digest)
throw Error('missed interruption: '+target)
