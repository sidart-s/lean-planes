// A model's vote cannot substitute for a complete controller-owned check.
// No decision here authorizes a merge or any external action.
export function adjudicate({required,verdict,passed,correct,expected}={}){
  const complete=passed===true && Number.isSafeInteger(expected) && expected>0 && correct===expected
  const approved=complete && required===true && verdict==='APPROVE'
  const verified=approved || (complete && required===false && verdict===undefined)
  return {approved,verified}
}
