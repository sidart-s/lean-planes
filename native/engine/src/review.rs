use serde_json::Value;

fn printable(s: &str) -> bool {
    s.len() <= 240 && !s.trim().is_empty() && s.bytes().all(|b| (32..=126).contains(&b))
}

fn validate(v: &Value) -> Option<&str> {
    let verdict = v["verdict"].as_str()?;
    let findings = v["findings"].as_array()?;
    if v.as_object()?.len() != 3
        || !matches!(verdict, "APPROVE" | "REVISE" | "BLOCK")
        || !matches!(v["risk"].as_str()?, "low" | "medium" | "high")
        || !(1..=3).contains(&findings.len())
    {
        return None;
    }
    for f in findings {
        let file = f["file"].as_str()?;
        let line = f["line"].as_f64()?;
        if f.as_object()?.len() != 3
            || !printable(file)
            || !printable(f["reason"].as_str()?)
            || file.contains([':', '\\'])
            || file.split('/').any(|p| p.trim().is_empty() || matches!(p, "." | ".."))
            || line.fract() != 0.0
            || !(1.0..=9_007_199_254_740_991.0).contains(&line)
        {
            return None;
        }
    }
    Some(verdict)
}

pub fn decision(raw: &str) -> String {
    if raw.encode_utf16().count() > 8192 {
        return "INVALID".into();
    }
    let v = serde_json::from_str(raw).unwrap_or(Value::Null);
    validate(&v).unwrap_or("INVALID").into()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn requires_citation() {
        let raw = r#"{"verdict":"APPROVE","risk":"low","findings":[{"file":"a.rs","line":2,"reason":"checked"}]}"#;
        assert_eq!(decision(raw), "APPROVE");
        assert_eq!(decision(&raw.replace("a.rs", "../a.rs")), "INVALID");
        assert_eq!(decision("APPROVE"), "INVALID");
    }
}
