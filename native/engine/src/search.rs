use serde::Deserialize;
use serde_json::{json,Value};
use std::collections::{BTreeMap,HashMap,HashSet};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Frame {
    previous: Option<String>,
    stamp:String,
    skipped:usize,
    changes:Vec<(String,Option<String>)>,
}

fn word(c:char)->bool { c.is_ascii_alphanumeric() || c=='_' || c=='$' }

fn is_test(file:&str)->bool {
    let lower=file.to_ascii_lowercase();
    let mut parts=lower.rsplit('/');
    let name=parts.next().unwrap();
    if parts.any(|s|matches!(s,"tests"|"test"|"spec"|"__tests__")) {return true}
    let Some((stem,ext))=name.rsplit_once('.') else {return false};
    matches!(ext,"js"|"mjs"|"cjs") && ["test","spec"].iter().any(|s|
        stem.strip_suffix(s).is_some_and(|p|p.ends_with(['.','_','-'])))
}

struct File {
    name:String,
    test:bool,
    lines:HashMap<usize,Vec<usize>>,
}

// Keep at most limit+1 distinct lines per symbol per file. Unchanged files
// retain their postings across edits. Source and postings die with the process.
fn index(name:String, text:&str, ids:&HashMap<&str,usize>, limit:usize)->File {
    let mut lines:HashMap<usize,Vec<usize>>=HashMap::new();
    for (i,line) in text.replace("\r\n","\n").split(['\r','\n']).enumerate() {
        for token in line.split(|c|!word(c)) {
            if let Some(id)=ids.get(token) {
                let hits=lines.entry(*id).or_default();
                let line=i+1;
                if hits.len()<=limit && hits.last()!=Some(&line) {hits.push(line)}
            }
        }
    }
    File {test:is_test(&name),name,lines}
}

pub fn run(symbols:Vec<String>,limit:usize,frames:Vec<Frame>)->Option<Value>{
    if !(1..=100).contains(&limit) || symbols.is_empty() || symbols.len()>128 ||
        frames.is_empty() || frames.len()>128 || symbols.len()*frames.len()*limit>100_000 {return None}
    let mut ids=HashMap::new();
    for (i,s) in symbols.iter().enumerate() {
        if s.is_empty() || s.len()>96 || s.as_bytes()[0].is_ascii_digit() || !s.chars().all(word) ||
            ids.insert(s.as_str(),i).is_some() {return None}
    }
    let mut files=BTreeMap::new();
    let mut stamp=None;
    let mut answers=Vec::new();
    for f in frames {
        if f.previous!=stamp || f.stamp.is_empty() {return None}
        let mut touched=HashSet::new();
        for (name,text) in f.changes {
            if !touched.insert(name.clone()) || name.contains(['\\',':']) || name.chars().any(|c|c.is_ascii_control()) ||
                name.split('/').any(|s|matches!(s,""|"."|"..")) {return None}
            // Match Array.sort on JS strings, including non-BMP file names.
            let key:Vec<u16>=name.encode_utf16().collect();
            if let Some(src)=text {
                files.insert(key,index(name,&src,&ids,limit));
            } else {files.remove(&key)?;}
        }
        stamp=Some(f.stamp);
        let mut results=Vec::new();
        for id in 0..symbols.len() {
            let mut hits=Vec::new();
            let mut warnings=Vec::new();
            if f.skipped>0 {warnings.push("skipped sources")}
            let mut long=false;
            let mut truncated=false;
            for test in [true,false] {
                for (path,file) in &files {
                    if test!=file.test {continue}
                    if let Some(lines)=file.lines.get(&id) {
                        if path.len()>300 {long=true;continue}
                        for &line in lines {
                            if hits.len()==limit {truncated=true;break}
                            hits.push(json!({"file":file.name,"line":line,"kind":if test{"test"}else{"search"}}));
                        }
                    }
                }
            }
            if long {warnings.push("long path")}
            results.push(json!({"mode":"search","warnings":warnings,"hits":hits,"truncated":truncated}));
        }
        answers.push(Value::Array(results));
    }
    Some(Value::Array(answers))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn boundaries() {
        let ids=HashMap::from([("$a",0)]);
        let f=index("dir/a.TEST.mjs".into(),"a$a $a $a\r\n$a\r$a",&ids,1);
        assert!(f.test);
        assert_eq!(f.lines[&0],vec![1,2]);
        assert!(!is_test("contest.js"));
    }
}
