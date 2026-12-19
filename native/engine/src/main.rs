use serde::Deserialize;
use serde_json::{json, Value};
use std::io::{self, Read};

mod review;
mod search;
mod summary;

#[derive(Deserialize)]
#[serde(tag="op",rename_all="lowercase",deny_unknown_fields)]
enum Request {
    Review { version: u32, raw: String },
    Search { version: u32, symbols: Vec<String>, limit: usize, frames: Vec<search::Frame> },
    Summary { version: u32, groups: Vec<summary::Group> },
}

fn run(bytes: &[u8]) -> Option<Value> {
    let value = match serde_json::from_slice(bytes).ok()? {
        Request::Review {version:1,raw} => json!(review::decision(&raw)),
        Request::Search{version:1,symbols,limit,frames} => search::run(symbols,limit,frames)?,
        Request::Summary{version:1,groups} => summary::run(groups)?,
        _ => return None,
    };
    Some(json!({"version":1,"value":value}))
}

fn main() {
    const MAX:u64=32*1024*1024;
    let mut buf=Vec::new();
    if io::stdin().take(MAX+1).read_to_end(&mut buf).is_ok() && buf.len() as u64<=MAX {
        if let Some(v)=run(&buf) {
            println!("{v}");
            return;
        }
    }
    eprintln!("invalid or unsupported request");
    std::process::exit(2)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reject_invalid_protocol() {
        for input in [r#"{}"#, r#"{"version":2,"op":"summary","groups":[]}"#,
            r#"{"version":1,"op":"summary","groups":[],"execute":true}"#,
            r#"{"version":1,"op":"search","symbols":["x"],"limit":1,"frames":[{"previous":"old","stamp":"a","skipped":0,"changes":[]}]}"#] {
            assert!(run(input.as_bytes()).is_none());
        }
    }
}
