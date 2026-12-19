use serde::Deserialize;
use serde_json::{json,Value};
use std::collections::{HashMap,HashSet};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Group {
    phase:String,
    rows:Vec<Row>,
}
#[derive(Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct Row {
    task:String,
    passed:bool,
    merged:bool,
    tokens:[u64;6],
    unknown_write_tokens:u64,
    estimate:Option<f64>,
    engine:Option<f64>,
    gaps:Vec<String>,
    families:Vec<(String,f64)>,
    advisor_calls:u64,
    #[serde(default)]
    review_calls:u64,
    repeat_failures:u64,
    peak_context:u64,
    haiku_over100k:u64,
}
fn sum(a:Option<f64>,b:Option<f64>)->Option<f64>{
    let total=a?+b?;
    total.is_finite().then_some(total)
}

pub fn run(groups:Vec<Group>)->Option<Value>{
    let mut summary=Vec::new();
    for group in groups {
        let sessions=group.rows.len();
        if sessions==0 {return None}
        let mut tasks=HashSet::new();
        let mut passed=HashSet::new();
        let mut merged=HashSet::new();
        let mut gaps=Vec::new();
        let mut seen=HashSet::new();
        let mut tokens=[0u64;6];
        let mut peaks=Vec::new();
        let mut counters=[0u64;5];
        let mut families:HashMap<String,f64>=HashMap::new();
        let mut engine=Some(0.0);
        let mut estimate=Some(0.0);
        for r in &group.rows {
            tasks.insert(&r.task);
            if r.passed {passed.insert(&r.task);}
            if r.merged {merged.insert(&r.task);}
            for (v,n) in tokens.iter_mut().zip(r.tokens) {*v=v.checked_add(n)?;}
            for (v,n) in counters.iter_mut().zip([r.unknown_write_tokens,r.advisor_calls,r.repeat_failures,r.haiku_over100k,r.review_calls]) {
                *v=v.checked_add(n)?;
            }
            peaks.push(r.peak_context);
            for gap in &r.gaps {
                if seen.insert(gap) {gaps.push(gap)}
            }
            if r.estimate.is_some_and(|n|n<0.0) || r.engine.is_some_and(|n|n<0.0) {return None}
            estimate=sum(estimate,r.estimate);
            engine=sum(engine,r.engine);
            for (model,cost) in &r.families {
                *families.entry(model.clone()).or_default()+=cost;
            }
        }
        if estimate.is_none(){families.clear()}
        if tokens.iter().chain(counters.iter()).chain(peaks.iter()).any(|n|*n>9007199254740991) {return None}
        peaks.sort_unstable();
        let p90=peaks[(0.9*(sessions-1) as f64).floor() as usize];
        let count=tasks.len();
        let per=|n:usize| if n==0 {None} else {estimate.map(|v|v/n as f64)};
        let [requests,input,output,cache_read,short,long]=tokens;
        summary.push(json!({
            "phase":group.phase,"sessions":sessions,"tasks":count,"passed":passed.len(),"merged":merged.len(),
            "tokens":{"requests":requests,"input":input,"output":output,"cacheRead":cache_read,"cacheWrite5m":short,"cacheWrite1h":long},
            "unknownWriteTokens":counters[0],"estimate":estimate,"engine":engine,
            "delta":engine.zip(estimate).map(|(e,a)|e-a),"gaps":gaps,"families":families,
            "costPerPassed":per(passed.len()),"costPerMerged":per(merged.len()),
            "reviewsPerTask":counters[4] as f64/count as f64,
            "advisorPerTask":counters[1] as f64/count as f64,"retriesPerTask":(sessions-count) as f64/count as f64,
            "repeatFailures":counters[2],"p90Peak":p90,"haikuOver100k":counters[3]
        }));
    }
    Some(Value::Array(summary))
}
