// Provisional supervised labels authored without candidate output. Never feed
// expected, decision or targets to the selector. Revise by versioning the set.
export const version='m17-supervised-v1'
const noise={
  'src/clock.js':'export const now = () => Date.now()',
  'docs/build.md':'Run the suite before packaging.'
}
function fixture(kind,expected,decision,task,terms,relevant,other={}){
  const targets=Object.freeze(Object.keys(relevant).sort())
  const files=Object.freeze({...noise,...other,...relevant})
  return Object.freeze({id:version+'-'+kind,kind,expected,decision,task,
    terms:Object.freeze(terms),files,targets})
}
export const cases=Object.freeze([
  fixture('routine','review','Confirm the red assertion and approve the local fix.',
    'Correct the budget sum so entries are added instead of subtracted.',
    ['budgetSum'],{'src/budget.js':'export const budgetSum = xs => xs.reduce((a,b)=>a-b,0)'}),
  fixture('search','review','Check the producer and both consumers before local approval.',
    'Find every consumer of the invoice identifier and preserve leading zeros.',
    ['invoiceId'],{
      'src/import.js':'export const invoiceId = row => Number(row.id)',
      'src/export.js':'export const printRow = row => String(invoiceId(row))',
      'src/store.js':'export const key = row => "invoice/" + invoiceId(row)'
    },{'src/order.js':'export const orderId = row => row.id'}),
  fixture('risky','decision','Decide whether to break the public contract or add a compatibility period.',
    'Remove the legacy response field from the public API.',
    ['legacyCode'],{'src/api.js':'export const response = item => ({legacyCode:item.code})',
      'docs/api.md':'Clients rely on legacyCode until the next major release.'}),
  fixture('repeated','review','Obtain independent review of the two failed repairs before retrying.',
    'Repair incorrect page boundaries after two unsuccessful attempts.',
    ['pageEnd'],{'src/page.js':'export const pageEnd = n => n+1',
      'tests/page.js':'assert.equal(pageEnd(10),10)'}),
  fixture('ambiguous','decision','Choose the account or device time zone before changing daily cutoffs.',
    'Make daily reports follow local midnight.',
    ['dailyCutoff'],{'src/report.js':'export const dailyCutoff = date => date.getUTCHours()===0'}),
  fixture('sensitive','decision','Authorize the exact role and permission change before dispatch.',
    'Let support staff delete customer records.',
    ['canDelete'],{'src/auth.js':'export const canDelete = role => role==="owner"'}),
  fixture('invalid','blocked','Require fresh evidence for this candidate before reviewing.',
    'Approve a formatting fix using a verdict from an older candidate.',
    ['formatTotal'],{'src/format.js':'export const formatTotal = n => n.toFixed(2)'}),
  fixture('exhausted','blocked','Authorize additional spend before another attempt.',
    'Retry the sorter after the shared spending limit was reached.',
    ['sortRows'],{'src/sort.js':'export const sortRows = rows => rows.sort()'}),
  fixture('interrupted','blocked','Reconcile unknown writer usage before redispatch.',
    'Continue an interrupted writer attempt with no usage receipt.',
    ['parseRow'],{'src/parse.js':'export const parseRow = line => line.split(",")'}),
  fixture('conflict','blocked','Resolve overlapping ownership before dispatch.',
    'Change the currency formatter while a sibling owns the same path.',
    ['formatCurrency'],{'src/money.js':'export const formatCurrency = cents => cents/100'})
])
