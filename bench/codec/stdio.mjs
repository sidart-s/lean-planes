import { createInterface } from 'node:readline'
import { respond } from './adapter.mjs'

for await (const line of createInterface({input:process.stdin,crlfDelay:Infinity})) {
  let result
  try { result=respond(JSON.parse(line)) }
  catch { result={jsonrpc:'2.0',id:null,error:{code:-32700,message:'Malformed request'}} }
  if (result) process.stdout.write(JSON.stringify(result)+'\n')
}
