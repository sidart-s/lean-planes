import { compare } from './compare.mjs'
const report=await compare()
console.log(JSON.stringify(report,null,2))
if(!report.equivalent) process.exitCode=1
