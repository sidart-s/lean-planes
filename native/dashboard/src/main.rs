use crossterm::event::{self, Event, KeyCode as K, KeyEventKind, KeyModifiers};
use ratatui::{
    prelude::*,
    widgets::{Paragraph, Wrap},
};
#[cfg(test)]
use serde_json::json;
use serde_json::Value as V;
use std::{
    env, fs, io,
    process::Command,
    time::{Duration, Instant},
};

const THEMES: [(&str, &str); 6] = [
    (
        "midnight",
        include_str!("../../../themes/lean-midnight.json"),
    ),
    ("stealth", include_str!("../../../themes/lean-stealth.json")),
    (
        "blueprint",
        include_str!("../../../themes/lean-blueprint.json"),
    ),
    ("amber", include_str!("../../../themes/lean-amber.json")),
    ("glacier", include_str!("../../../themes/lean-glacier.json")),
    (
        "aviation",
        include_str!("../../../themes/lean-aviation.json"),
    ),
];
fn clean(v: &V) -> String {
    v.as_str()
        .unwrap_or("-")
        .chars()
        .filter(|c| {
            !c.is_control() && !matches!(*c,'\u{202a}'..='\u{202e}'|'\u{2066}'..='\u{2069}')
        })
        .take(512)
        .collect()
}
fn num(v: &V) -> String {
    v.as_u64().map(|n| n.to_string()).unwrap_or("-".into())
}
fn rows(v: &V) -> &[V] {
    v.as_array().map(Vec::as_slice).unwrap_or(&[])
}
fn metric(runs: &[V], key: &str, title: &str, n: usize) -> String {
    let series: Vec<_> = runs
        .iter()
        .rev()
        .take(n)
        .rev()
        .map(|r| r[key].as_f64().filter(|x| *x >= 0.))
        .collect();
    let peak = series.iter().flatten().copied().fold(0., f64::max);
    let chart: String = series
        .iter()
        .map(|v| match v {
            None => '·',
            Some(0.) => '_',
            Some(x) => "▁▂▃▄▅▆▇█"
                .chars()
                .nth((7. * x / peak).round() as usize)
                .unwrap_or('█'),
        })
        .collect();
    let val = series
        .last()
        .copied()
        .flatten()
        .map(|x| {
            if key == "usd" {
                format!("{x:.4}")
            } else {
                format!("{x:.0}")
            }
        })
        .unwrap_or("-".into());
    format!("{title} {val}  {chart}")
}
#[derive(Default)]
struct App {
    data: V,
    selected: usize,
    scroll: u16,
    theme: usize,
    notice: String,
    detail: bool,
}
impl App {
    fn job(&self) -> &V {
        &self.data["jobs"][self.selected]
    }
    fn update(&mut self, data: V) {
        let id = self.job()["id"].clone();
        self.selected = rows(&data["jobs"])
            .iter()
            .position(|j| j["id"] == id)
            .unwrap_or(0);
        self.data = data;
    }
    fn draw(&self, f: &mut Frame, confirm: Option<&str>, replay: bool) {
        let area = f.area();
        if area.width == 0 || area.height == 0 {
            return;
        }
        let (name, theme) = THEMES[self.theme];
        let palette: V = serde_json::from_str(theme).unwrap();
        let color = |k: &str| {
            palette["overrides"][k]
                .as_str()
                .unwrap()
                .parse::<Color>()
                .unwrap()
        };
        let bg = if name == "glacier" {
            Color::White
        } else {
            Color::Rgb(13, 18, 29)
        };
        let fg = if name == "glacier" {
            Color::Black
        } else {
            Color::Rgb(219, 226, 240)
        };
        let accent = color("claude");
        let muted = color("planMode");
        let [head, body, foot] = Layout::vertical([
            Constraint::Length(1),
            Constraint::Min(0),
            Constraint::Length(if area.height > 9 { 3 } else { 1 }),
        ])
        .areas(area);
        let jobs = rows(&self.data["jobs"]);
        let job = self.job();
        let runs = rows(&self.data["runs"]);
        let last = runs.last().unwrap_or(&V::Null);
        f.render_widget(
            Paragraph::new(format!(
                " LEAN / {}   {}   {}/{}  {}",
                if self.detail { "TICKET" } else { "COCKPIT" },
                name,
                if jobs.is_empty() {
                    0
                } else {
                    self.selected + 1
                },
                jobs.len(),
                clean(&job["status"])
            ))
            .bold()
            .bg(accent)
            .fg(bg),
            head,
        );
        let mut lines: Vec<Line> = vec![];
        if !self.detail {
            lines.push(Line::styled(
                " ACTIVITY   /   latest export",
                Style::new().fg(accent).bold(),
            ));
            if runs.is_empty() {
                lines.push(" No runs yet. Use /lean export".into())
            } else {
                lines.push(
                    format!(
                        " {}   {}   /   {} reviews",
                        clean(&last["task"]),
                        clean(&last["phase"]),
                        num(&last["reviews"])
                    )
                    .into(),
                );
                for (label, key, model) in [
                    ("Execution", "execution", "Sonnet"),
                    ("Judgment", "judgment", "Opus"),
                    ("Exploration", "exploration", "Haiku"),
                ] {
                    lines.push(Line::from(vec![
                        format!(" {label:<12}").fg(muted),
                        format!("{} requests  /  {model}", num(&last[key])).into(),
                    ]))
                }
                lines.push(Line::styled(
                    " HISTORY   /   oldest to latest",
                    Style::new().fg(accent).bold(),
                ));
                for (key, title) in [
                    ("usd", " Est. USD"),
                    ("context", " Peak ctx tokens"),
                    ("cache", " Cache read tokens"),
                ] {
                    lines.push(
                        metric(
                            runs,
                            key,
                            title,
                            (area.width as usize).saturating_sub(29).max(3),
                        )
                        .into(),
                    )
                }
                lines.push(" · missing   _ zero   scaled per row".fg(muted).into());
            }
            lines.push(Line::styled(
                " FACTORY   /   newest first",
                Style::new().fg(accent).bold(),
            ));
            for (i, j) in jobs
                .iter()
                .enumerate()
                .skip(self.selected.saturating_sub(2))
                .take(6)
            {
                let text = format!(
                    "{} {}  {}  {}",
                    if i == self.selected { "›" } else { " " },
                    clean(&j["ticket"]),
                    clean(&j["status"]),
                    clean(&j["id"]).chars().take(8).collect::<String>()
                );
                lines.push(if i == self.selected {
                    text.bg(color("userMessageBackground"))
                        .fg(accent)
                        .bold()
                        .into()
                } else {
                    text.into()
                })
            }
        } else if !jobs.is_empty() {
            lines.push(
                format!(" {}  {}", clean(&job["ticket"]), clean(&job["id"]))
                    .bold()
                    .fg(accent)
                    .into(),
            );
            let usd = job["usd"]
                .as_f64()
                .map(|x| format!("{x:.4}"))
                .unwrap_or("-".into());
            lines.push(format!(" {}   /   reported USD {}", clean(&job["status"]), usd).into());
            for key in ["history", "checks", "package", "patch", "diff"] {
                lines.push(format!(" {}", key.to_uppercase()).fg(muted).bold().into());
                if key == "package" || key == "patch" {
                    lines.push(clean(&job[key]).into());
                    continue;
                }
                for v in rows(&job[key]) {
                    let s = clean(v);
                    let c = if s.starts_with('-') || s.starts_with("FAIL") || s.ends_with("failed")
                    {
                        color("error")
                    } else if s.starts_with('+') || s.starts_with("PASS") {
                        color("success")
                    } else {
                        fg
                    };
                    lines.push(s.fg(c).into())
                }
            }
        }
        if jobs.is_empty() {
            lines.push(" No jobs in this repository".into())
        }
        f.render_widget(
            Paragraph::new(lines)
                .wrap(Wrap { trim: false })
                .scroll((self.scroll, 0))
                .bg(bg)
                .fg(fg),
            body,
        );
        let msg = if let Some(a) = confirm {
            format!(
                "Y: {} {} [{}]? Esc: back",
                a,
                clean(&job["ticket"]),
                clean(&job["id"]).chars().take(8).collect::<String>()
            )
        } else if !self.notice.is_empty() {
            self.notice.clone()
        } else if !clean(&self.data["notice"]).is_empty() {
            clean(&self.data["notice"])
        } else {
            if area.width < 54 {
                "↑↓ job  Tab view  q quit".into()
            } else {
                "↑↓ job  Tab details  PgUp/Dn scroll  T theme  Q quit".into()
            }
        };
        f.render_widget(
            Paragraph::new(vec![
                msg.bold().fg(accent).into(),
                if replay {
                    " REPLAY / read only".into()
                } else {
                    if area.width < 44 {
                        "p/r pause/resume x stop".into()
                    } else {
                        " P pause   R resume   X cancel   I recover".into()
                    }
                },
                if area.width < 54 {
                    "i recover t theme f sync".into()
                } else {
                    " F refresh   Esc back   /   approvals stay in factory".into()
                },
            ])
            .bg(bg)
            .fg(fg),
            foot,
        )
    }
}
enum Source {
    Replay(String),
    Live(String),
}
impl Source {
    fn read(&self, action: Option<(&str, &V)>) -> io::Result<V> {
        let bytes = match self {
            Source::Replay(file) => fs::read(file)?,
            Source::Live(script) => {
                let mut cmd =
                    Command::new(env::var_os("LEAN_DASH_NODE").unwrap_or_else(|| "node".into()));
                cmd.arg(script);
                if let Some((verb, j)) = action {
                    cmd.args([verb, &clean(&j["id"]), &num(&j["revision"])]);
                }
                cmd.stdin(std::process::Stdio::null());
                let result = cmd.output()?;
                if !result.status.success() {
                    return Err(io::Error::other("Node 24 bridge unavailable"));
                }
                result.stdout
            }
        };
        Ok(serde_json::from_slice(&bytes)?)
    }
}
fn run(terminal: &mut ratatui::DefaultTerminal, src: Source, mut app: App) -> io::Result<()> {
    let replay = matches!(src, Source::Replay(_));
    let mut confirm = None;
    let mut tick = Instant::now();
    loop {
        terminal.draw(|f| app.draw(f, confirm, replay))?;
        if confirm.is_none()
            && tick.elapsed() > Duration::from_secs(3)
            && matches!(src, Source::Live(_))
        {
            app.update(src.read(None)?);
            tick = Instant::now();
        }
        if !event::poll(Duration::from_millis(250))? {
            continue;
        }
        let Event::Key(k) = event::read()? else {
            continue;
        };
        if k.kind == KeyEventKind::Release {
            continue;
        }
        if k.code == K::Char('q')
            || (k.code == K::Char('c') && k.modifiers.contains(KeyModifiers::CONTROL))
        {
            break;
        }
        app.notice.clear();
        if let Some(action) = confirm.take() {
            if k.code == K::Char('Y') && k.kind == KeyEventKind::Press {
                let result = src.read(Some((action, app.job())))?;
                app.notice = clean(&result["notice"]);
                app.update(result)
            }
            continue;
        }
        let count = rows(&app.data["jobs"]).len();
        match k.code {
            K::Char('p' | 'r' | 'x' | 'i') if count > 0 && matches!(src, Source::Live(_)) => {
                confirm = Some(match k.code {
                    K::Char('p') => "pause",
                    K::Char('r') => "resume",
                    K::Char('x') => "cancel",
                    _ => "recover",
                });
            }
            K::Char('t') => app.theme = (app.theme + 1) % THEMES.len(),
            K::Char('f') => app.update(src.read(None)?),
            K::Tab | K::Enter => {
                app.detail = !app.detail;
                app.scroll = 0
            }
            K::Esc => {
                app.detail = false;
                app.scroll = 0
            }
            K::Down | K::Up => {
                app.selected = if k.code == K::Up {
                    app.selected.saturating_sub(1)
                } else {
                    (app.selected + 1).min(count.saturating_sub(1))
                };
                app.scroll = 0
            }
            K::PageDown => app.scroll = app.scroll.saturating_add(4),
            K::PageUp => app.scroll = app.scroll.saturating_sub(4),
            K::Home => app.scroll = 0,
            _ => {}
        }
    }
    Ok(())
}
fn main() -> io::Result<()> {
    let args: Vec<_> = env::args().skip(1).collect();
    let src = match args.as_slice() {
        [flag, file] if flag == "--replay" => Source::Replay(file.clone()),
        [flag, file] if flag == "--bridge" => Source::Live(file.clone()),
        _ => {
            return Err(io::Error::other(
                "use --bridge /trusted/scripts/dashboard.mjs or --replay snapshot.json",
            ))
        }
    };
    let app = App {
        data: src.read(None)?,
        ..Default::default()
    };
    let mut term = ratatui::init();
    let result = run(&mut term, src, app);
    ratatui::restore();
    result
}
#[cfg(test)]
mod tests {
    use super::*;
    use ratatui::backend::TestBackend;
    #[test]
    fn gaps() {
        assert_eq!(
            metric(&[json!({"v":0}), V::Null, json!({"v":23})], "v", "tok", 3),
            "tok 23  _·█"
        );
        assert_eq!(clean(&json!("x\u{1b}\ny")), "xy");
    }
    #[test]
    fn resize() {
        let mut t = Terminal::new(TestBackend::new(90, 26)).unwrap();
        let mut a = App::default();
        a.update(json!({"jobs":[{"id":"abc","ticket":"T-001","status":"failed","checks":["FAIL suite"]}],"runs":[{"task":"sample","execution":1,"context":300}]}));
        for theme in 0..6 {
            a.theme = theme;
            for w in [90, 24, 1, 80] {
                t.backend_mut().resize(w, 24);
                t.autoresize().unwrap();
                for detail in [true, false] {
                    a.detail = detail;
                    t.draw(|f| a.draw(f, None, true)).unwrap();
                    let screen = t
                        .backend()
                        .buffer()
                        .content
                        .iter()
                        .map(|c| c.symbol())
                        .collect::<String>();
                    if w >= 80 {
                        assert!(screen.contains(if detail { "FAIL suite" } else { "Execution" }));
                    }
                }
            }
        }
    }
}
