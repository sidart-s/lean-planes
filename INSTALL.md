# Installing lean-planes on a new laptop

lean-planes is a Claude Code plugin. It is installed per user, from the public GitHub marketplace `sidart-s/lean-planes`. Setup takes about five minutes.

## 1. Before you start

| You need | Check with | Notes |
|---|---|---|
| Claude Code 2.1.293 or later | `claude --version` | Update with `claude update`. Tested on 2.1.352. |
| Signed in to Claude Code | `claude` opens without asking you to log in | Use your enterprise account. |
| Git | `git --version` | Claude Code clones the marketplace with git. |
| Access to github.com | open https://github.com/sidart-s/lean-planes | The repository is public: no GitHub account or key needed. |
| (Optional) PowerShell | `powershell` on Windows, `pwsh` on macOS/Linux | Only for the grader script, see section 6. |

**Company policy.** If your organization restricts plugins or marketplaces, the install in step 2 is refused. Ask your Claude admin to allow the marketplace `sidart-s/lean-planes`, or to add it for everyone (section 8).

## 2. Install

Pick one way. All three install the same plugin at the **user** scope, so it loads in every session on this laptop.

**A. From a terminal (Windows, macOS, Linux)**

```
claude plugin install lean-planes --marketplace sidart-s/lean-planes
```

Answer `y` to add the marketplace, then choose the **user** scope.

If your Claude Code version does not accept `--marketplace`, use the two-step form:

```
claude plugin marketplace add sidart-s/lean-planes
claude plugin install lean-planes@lean-planes
```

**B. Inside a Claude Code terminal session**

```
/plugin install lean-planes --marketplace sidart-s/lean-planes
```

**C. In the Claude desktop app (Code tab)**

Click **+** next to the prompt box → **Plugins** → **Add marketplace** → enter `sidart-s/lean-planes` → **Add plugin** → lean-planes.

After installing, start a **new** session (or restart the app) so the plugin loads.

## 3. Check that it works

In a new session:

1. The **lean-planes dashboard** pane opens by itself beside the chat.
2. Type `/lean status`. The reply starts with `lean-planes · P1-baseline`.
3. After your first message, a status row appears above the prompt: `haiku [idle] subagents [0/0] opus [...] rules [0 acted]`.

You may see a notice that some settings are not set and a hint to run `/plugin configure`. The defaults work; you can ignore it.

## 4. Enable independent reviews

Run `/lean phase P2` and start a new session. Check `/lean status` or `/lean pane`. P2 through P4 offer the read-only Opus reviewer. The reviewer needs model access and the Agent tool. Old P2 preferences migrate on session start. No built-in Advisor setting is required. Turn off any separately configured Advisor in Claude Code to avoid duplicate charges.

## 5. Settings (optional)

Run `/plugin configure lean-planes@lean-planes`, or set them under `pluginConfigs` in `~/.claude/settings.json`:

| Setting | Default | What it does |
|---|---|---|
| `openPaneOnStart` | true | Open the dashboard when a session starts |
| `contextBudgetTokens` | 200000 | Context % is measured against this |
| `warnPercent` | 45 | Ask for a STATE.md handoff at this share |
| `loopLimit` | 3 | Block a command after this many failures in a row |
| `maxReviewsPerTask` | 3 | Review attempts per task session, clamped to 1–10 |
| `cockpitSkin` | midnight | midnight, stealth, blueprint, amber, glacier or aviation |
| `bigReadBytes` | 120000 | Redirect whole-file reads larger than this |
| `mergeBase` | origin/main | Branch `/lean report` checks merges against |

## 6. The grader script

Replace both example ID arguments with the values from `/lean status`. Omitting them creates a legacy grade that cannot verify a new attempt.

`scripts/grade.ps1` checks a bug-fix branch (reproducer passes, suite passes, no new skips, small diff). Find the installed copy with `claude plugin list`, or in `~/.claude/plugins/cache/lean-planes/lean-planes/<version>/scripts/grade.ps1`.

**Windows:**

```
powershell -NoProfile -ExecutionPolicy Bypass -File "<path>\grade.ps1" -ExperimentId P1-baseline -AttemptId "<attempt-id>" -Target "<reproducer test command>" -Suite "<suite command>" -Base origin/main
```

**macOS and Linux:** the grader currently runs commands through `cmd /c`, so it works on Windows only. Everything else in the plugin works on all three systems.

## 7. Updating and removing

```
claude plugin marketplace update lean-planes
claude plugin update lean-planes@lean-planes
```

Then restart Claude Code. To remove it:

```
claude plugin uninstall lean-planes@lean-planes
claude plugin marketplace remove lean-planes
```

Your recorded runs stay in Claude Code's plugin store; run `/lean reset` before uninstalling if you want them gone. Grades live in `~/.claude/lean-planes/grades.jsonl`.

## 8. For admins: make it available to everyone

Add the marketplace to your organization's managed settings so it appears in every member's `/plugin` search, and optionally enable the plugin for everyone. The exact keys are in the Claude Code settings documentation (look for known marketplaces and enabled plugins in managed settings); use `sidart-s/lean-planes` as the GitHub source and `lean-planes@lean-planes` as the plugin.

## 9. Troubleshooting

| Problem | What to do |
|---|---|
| `/lean` is not recognized | Start a new session, or run `/reload-plugins`. Check `claude plugin list` shows lean-planes enabled. |
| Dashboard does not open | Check `openPaneOnStart` is true; open it with `/lean pane`. A very narrow window may have no room for a pane. |
| Install refused / marketplace not allowed | Your organization's policy blocks it: ask your admin (section 8). |
| `Marketplace file not found` | Check the address is exactly `sidart-s/lean-planes` and github.com is reachable from your network. |
| Reviewer unavailable | Check P2 or later in a fresh session, remaining review budget, Agent permissions and Opus access. Hand off if required evidence is missing. |
| A command you expected to run is refused | Read the reason: lean-planes guards ask before secrets files, force-push, `reset --hard` and deleting pre-existing files, and want changed files read before tests. |
| See what the plugin is doing | Start Claude Code with `claude --debug`; plugin lines start with `lean-planes:`. |

## What the plugin stores

Nothing leaves your machine. Per-session numbers go to Claude Code's local plugin store (`/lean export` writes them to `~/.claude/lean-planes/runs.json`), and grades to `~/.claude/lean-planes/grades.jsonl`. It reads no secrets and sends nothing to any service.

## Local distribution checks

Use these checks before promoting a build. They create a temporary local marketplace and Claude profile, install an isolated copy of the runtime files, change a package version and a marker file, roll back, uninstall with `--keep-data`, then remove the temporary profile. They check settings and a [v1 custom skin](scripts/m12/SKINS.md) at each stage. The temporary version is a test fixture. This does not publish a release or modify the active installation.

With Node 24, Git, Claude Code 2.1.353 and Rust 1.88 available, run from the source root on Linux or macOS. Use a clean checkout for the native build so an existing engine is never replaced.

```sh
node --test tests/mods.test.mjs tests/cockpit.test.mjs
node bench/m12/lifecycle.mjs js
cargo +1.88.0 test --locked --manifest-path native/Cargo.toml
cargo +1.88.0 build --release --locked --manifest-path native/Cargo.toml
node scripts/m9/pack.mjs native/target/release/lean-engine
LEAN_M9_REQUIRED=1 node --test bench/m9.test.mjs
node bench/m12/lifecycle.mjs rust
```

Use the [Windows signing guide](signpath/README.md) for the MSVC track. To test a previously built package, pass its directory explicitly, for example `node bench/m12/lifecycle.mjs rust native/dist/windows-build`. The native test requires the Rust engine at every stage. JavaScript fallback fails that case. The JS test copies no binary. The [manual OS matrix](.github/workflows/distribution.yml) runs the two cases on Windows, macOS and Linux without signing or releasing anything.

For an actual rollback, keep a known-good local marketplace checkout and its versioned plugin files. Restore that checkout at the same local marketplace path, run `claude plugin marketplace update MARKETPLACE` and `claude plugin update PLUGIN@MARKETPLACE`, then restart Claude Code and check the installed version. Use `claude plugin uninstall PLUGIN@MARKETPLACE --keep-data` to retain plugin data. These steps were tested with an isolated local marketplace. Hosted marketplace behavior remains unverified.
