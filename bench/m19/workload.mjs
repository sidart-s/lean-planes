export const files=['automatic','context17','journal','m18-ledger','acceptance','route-replay'].map(n=>'tests/'+n+'.test.mjs')
export function mask(source){
  const expected=[]
  const text=source.replace(/(assert\.equal\(.+,\s*)('[^']+'|true|false|\d+)(\)\r?$)/gm,(all,prefix,value,end)=>{
    if(expected.length===5)return all
    expected.push(value.startsWith("'")?value.slice(1,-1):JSON.parse(value))
    return prefix+'MISSING_'+expected.length+end
  })
  if(expected.length!==5)throw Error('fixture drift')
  return {expected,text}
}
export function grade(expected,text){
  let answers
  try{answers=JSON.parse(text)}catch{return 0}
  if(!Array.isArray(answers)||answers.length!==5)return 0
  return answers.filter((a,i)=>a===expected[i]).length
}
