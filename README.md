# lean-planes

A Claude Code mod for measuring and reducing cost per verified task. The [paired pilot](evidence/m2-results.md) found higher P1 costs on small tasks, so measure your workload before choosing a phase. The three planes work together as follows.

| Plane | Model | Role |
|---|---|---|
| Execution | Sonnet 5.5 (your session) | The only writer |
| Judgment | Opus reviewer | Read-only review for risky decisions and repeated failures |
| Exploration | Haiku 5.5 subagents | Read-only search, sweeps and docs; findings must carry evidence |

It also measures every phase, so you keep only what lowers **cost per passed (or merged) task** without lowering the pass rate.

## Independent review

Run `/lean phase P2` once and start a new session. Saved P2-advisor preferences migrate automatically. Old attempts retain their experiment IDs. P1 remains the baseline. No Advisor setup is required.

The lead handles routine checks. Ask for review before planning and finishing high-risk changes, after the same error twice or for unresolved acceptance checks. Give the read-only reviewer a short brief and label the description `plan`, `retry` or `final`. The default budget is three starts per one-task session, with one active review and up to six turns each. A failed start after permission checks consumes budget.

The reviewer returns `APPROVE`, `REVISE` or `BLOCK` with risk and cited findings. Invalid reports block approval. Verify each citation and rerun affected checks. Interactive escalation is prompt-driven. The headless loop requires approval for mandatory reviews and checks citations against successful Read requests. Neither path authorizes publication. The cockpit tracks the last verdict separately from the grade. Observed edits invalidate approvals. External edits can escape detection.

## Optional native engine

The [M9 adapter](scripts/m9/index.mjs) supports incremental search frames, telemetry summaries and review validation. The M7 search command and headless reviewer use a local package when available. The interactive hook runs TypeScript. Missing, incompatible or corrupt packages fall back to JavaScript. Install only trusted builds. A colocated checksum detects corruption but cannot authenticate a publisher.

From the checkout, build on the target platform with `cargo build --locked --release --manifest-path native/Cargo.toml` and package with `node scripts/m9/pack.mjs native/target/release/lean-engine` (append `.exe` on Windows). Use Node 24. Set `LEAN_M9_REQUIRED=1` for native verification with `node --test bench/m9.test.mjs bench/review.test.mjs`. Run `node bench/m9/measure.mjs` on Linux with GNU time. Never disable OS controls to load an unsigned package.

### Native Rust on Windows

The [M12 Windows build and SignPath guide](signpath/README.md) covers the local MSVC build, manual signing workflow, required environment protections and signed-package checks. Signing is off by default. No release or publication step is configured.

Use a trusted x64 Windows build. If Smart App Control rejects the unsigned executable, obtain a build signed by an approved publisher. See [Microsoft’s signing guidance](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/code-signing-for-smart-app-control). Signing changes the file hash. Package the signed file in a separate staging directory before testing it.

In PowerShell from the checkout, use Node 24 and an independently verified publisher certificate thumbprint. The example assumes the signed executable is already available at the specified location.

```powershell
$engine = 'C:/trusted-release/lean-engine.exe'
$staging = Join-Path $PWD 'native/dist/windows-candidate'
node scripts/m9/pack.mjs $engine $staging
if ($LASTEXITCODE -ne 0) { throw 'Packaging failed' }
./scripts/m9/check-windows.ps1 -PackageDir $staging -RunParity -SignerThumbprint $expectedPublisherThumbprint
```

The script checks package integrity, Authenticode and the expected signer before running four native checks. A JavaScript fallback fails the test. Only after successful checks, install the verified candidate with `node scripts/m9/pack.mjs native/dist/windows-candidate/lean-engine.exe`. Default search discovers the resulting win32-x64 package. No Docker service is involved. Run `./scripts/m9/check-windows.ps1` without arguments to inspect the original local windows-build package without executing it.

### Rust on Windows with Docker Desktop

Leave Windows App Control enabled. When the unsigned executable is blocked, the default search uses JavaScript. To opt into Rust for one search from PowerShell, run the following commands from this trusted checkout with Docker Desktop running in Linux container mode.

```powershell
node bench/m9/windows.mjs
node scripts/m7/cli.mjs search-docker searchRepo 2
```

The smoke test requires Rust and checks results against JavaScript. The CLI warns and falls back if Docker is unavailable. Both require the locally built `lean-planes-m9:local` image and the matching Linux x64 package under `native/dist/linux-x64`. Those local artifacts are excluded from Git. The [offline test record](evidence/review-windows.md) describes this machine’s setup and limitations.

The adapter accepts `{native:'docker'}` for search, summary and review validation. It uses the local Docker Desktop named pipe, with image pulls and container networking disabled. Only the Linux engine file is mounted, read-only. JSON passes over stdin. A fresh container costs roughly 260–300 ms here, so batch work when possible. Interactive Claude hooks stay on TypeScript.

## Lean Cockpit preview

Set `cockpitSkin` in plugin settings to a bundled slug, then restart the session. The pane loads `themes/lean-<slug>.json` once and falls back to built-in colors. Claude’s theme, the pane and the optional status line have independent settings. The status line drops the model and bar first when `COLUMNS` indicates a narrow terminal.


After the first main request, the plugin shows activity above the prompt. It tracks up to 12 recent agents. Starts without a completion report for ten minutes show as stale on the next render. Stopped agents count as failed.

At the end of each main turn the plugin checks the local grade log for the same repository, branch, task, phase and attempt. Use `/lean grader` for the command. Missing, conflicting or partial evidence shows as unknown. A subsequent Claude Edit, MultiEdit, NotebookEdit or Write marks the result stale. Shell and external changes can go undetected. Treat the grade as the last observed result and rerun checks before merging. This row works independently of the optional status line.

From this checkout, run `claude --plugin-dir .` in a terminal and open `/theme`. Choose **Lean Midnight**, **Lean Stealth**, **Lean Blueprint**, **Lean Amber**, **Lean Glacier** (light) or **Lean Aviation**. Your terminal controls the overall background. The [theme files](themes) set Claude's accent, plan mode, success, error and user message colors.

The optional [status line](scripts/statusline.mjs) reads Claude's JSON on stdin. Use Node 24 and keep the checkout’s `hooks/` and `themes/` directories alongside `scripts/`. Preview it from the repository root in PowerShell:

```powershell
'{"model":{"display_name":"Sonnet"},"context_window":{"used_percentage":48},"cost":{"total_cost_usd":1.42}}' | node scripts/statusline.mjs midnight
```

```text
LP | Sonnet | ctx [####------] 48% | ~$1.42
```

To enable it, save your previous `statusLine` value and merge this entry into `~/.claude/settings.json`. Replace the sample path with the absolute path to your trusted checkout. Use forward slashes on Windows. If Node is unavailable on PATH, replace `node` with a quoted absolute path to the executable.

```json
{
  "statusLine": {
    "type": "command",
    "command": "node \"C:/Projects/Lean Plane/lean-planes/scripts/statusline.mjs\" midnight"
  }
}
```

Choose the status palette separately by changing the last argument to `midnight`, `stealth`, `blueprint`, `amber`, `glacier` or `aviation`. Set `NO_COLOR=1` for plain text. The bar uses Claude's context window, which can differ from the plugin's configured warning budget. The dollar figure estimates session cost at API prices. Missing metrics display as `--`. To undo, restore the previous entry or remove the new one and select your previous theme in `/theme`.

See Claude Code's [theme guide](https://code.claude.com/docs/en/terminal-config) and [status line reference](https://code.claude.com/docs/en/statusline).

### Make a skin pack

For a shareable, versioned mod, follow the [v1 skin pack specification](scripts/m12/SKINS.md) and try the [Orchid example](themes/packs/orchid.json). The following instructions cover plain native themes.

One native Claude theme JSON file supplies both palettes. Start with [Midnight](themes/lean-midnight.json). Save a copy under a unique filename and change the name and colors. Lean accepts UTF-8 regular files up to 16 KiB with exactly these fields.

- `name` starts with a letter or digit and contains up to 48 ASCII letters, digits, spaces, underscores or hyphens.
- `base` is `dark` or `light`. Match your terminal background.
- `overrides` contains exactly `claude`, `planMode`, `success`, `error` and `userMessageBackground`, each a six-digit hex color beginning with `#`. The renderer uses the first two for LP and context.

From the checkout in PowerShell, validate your edited file before installing it. Use a fresh filename to preserve existing themes.

```powershell
$skin = (Resolve-Path ./orchid.json).Path
node scripts/statusline.mjs --check "$skin"
if ($LASTEXITCODE -ne 0) { throw 'Check the palette before installing' }
$themes = Join-Path $HOME '.claude/themes'
New-Item -ItemType Directory -Force -Path $themes | Out-Null
[IO.File]::Copy($skin, (Join-Path $themes 'orchid.json'), $false)
```

Open `/theme` and choose its display name. For the status line, replace the final `midnight` argument in the settings example with `--skin \"C:/Users/YOURNAME/.claude/themes/orchid.json\"` using your own absolute path. Keep shell commands in trusted settings only. Never run commands supplied by a skin author. The renderer falls back to plain text for missing or invalid files. The validator exits with code 1 on rejection. To uninstall, restore the previous theme and command before removing your copy.

## Install

Full setup guide for a new laptop (prerequisites, Windows/macOS/Linux, desktop app, settings, troubleshooting): [INSTALL.md](INSTALL.md).

At the prompt of a Claude Code terminal session:

`/plugin install lean-planes --marketplace sidart-s/lean-planes`

From a shell:

`claude plugin install lean-planes --marketplace sidart-s/lean-planes`

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `sidart-s/lean-planes`, then Add plugin.

Answer `y` to add the marketplace, then pick the **user** scope so it loads in every session. Check it with `/lean status`.

**Find it by searching.** After `/plugin marketplace add sidart-s/lean-planes`, the plugin shows up when you search for "lean" in `/plugin`. An organization admin can add this repository as a known marketplace in managed settings, so it is searchable for everyone in the organization without that step.

**Updating.** `claude plugin update lean-planes`, then `/reload-plugins`.

**Removing.** `claude plugin uninstall lean-planes`.

**Requirements.** Claude Code 2.1.293 or later (tested on 2.1.352). Review sessions need access to an Opus model and the Agent tool. The grader script needs Windows PowerShell 5.1 or PowerShell 7.

## What it does

| Piece | How |
|---|---|
| Working rules | Added to the system prompt per phase (`prompt.compose`), so your CLAUDE.md stays short |
| Guards (fail open) | Asks before secrets files, force-push, `reset --hard`/`clean -f`, deleting files that existed before the session |
| Read-before-act | Denies test/build/push while git-changed files haven't been read since they last changed (`git diff` counts as reading them) |
| Loop detection | Blocks a command after it fails 3 times in a row and points at the reviewer or a handoff |
| Decision layer | Settles routine calls in code, at no token cost: *which file* (read-before-act), *which tool* (a whole-file Read over 120 KB is redirected to Grep or a ranged Read), *retry or stop* (the loop block). Each is tallied as acted in code or left to Sonnet |
| Dashboard | Opens by itself when a session starts (setting `openPaneOnStart`); `/lean pane` reopens it. A pane inside Claude Code: the Opus reviewer (budget, verdicts and last duration), the Sonnet lead, the decision-layer bars, the Haiku workers with running/done status, and a timestamped session log |
| Context guard | Status line shows the context %; at 45% of a 200k budget it asks for a STATE.md handoff, then `/clear` |
| Evidence gate | Explorer findings without `path:line`, a URL or `NOT FOUND` are dropped; a report with none is rejected |
| Usage log | Per session: tokens by model, review attempts, legacy calls, repeat failures, peak context, Haiku >100k requests, engine cost estimate |
| Alerts | Unexpected legacy Advisor use by a subagent; a Haiku request over 100k tokens (5x price) |
| Phase gating | Explorers are offered from P3; P2 and above offer `opus-reviewer` while budget remains |
| Spec flow | Skills `spec` (grill, SPEC.md with glossary, decisions and thin slices, structured tickets), `ticket` (red, minimal, refactor, independent grade), `handoff` (STATE.md). `scripts/spec.mjs` and `scripts/tickets.mjs` lint the shape and the dependency graph |
| Grader | `scripts/grade.ps1`: reproducer passes, suite passes, lint, a test was touched, no new skips, no deleted tests, diff size; `-ProveRed` also checks the test fails on the base |
| Independent grader | `scripts/grade.mjs` (portable Node): reproducer red on the red commit and green now, suite, held-out scenarios and property tests, weakened-test analysis, protected fixtures. Commands come only from a trusted runner configuration outside the working tree |

## Commands

- `/lean` or `/lean status`: this session's numbers.
- `/lean report`: one row per phase: tasks, passed, merged, est. cost, cost per passed/merged task, review attempts, legacy calls and retries per task, p90 peak context.
- `/lean phase P2`: set the phase. It applies from the next session, so the current prompt cache stays intact.
- `/lean pane`: open the dashboard pane.
- `/lean export`: write all runs and grades to `~/.claude/lean-planes/runs.json`.
- `/lean reset`: delete the recorded runs, for example after trying the plugin out. Grades are kept.

Settings (config menu, or `pluginConfigs.lean-planes` in settings): `contextBudgetTokens` (200000), `warnPercent` (45), `loopLimit` (3), `maxReviewsPerTask` (3), `cockpitSkin` (midnight), `mergeBase` (origin/main), `bigReadBytes` (120000), `openPaneOnStart` (true).

## Rollout: one phase at a time

Work the same kind of task in every phase: a bug fix with a reproducer test, one branch per task. Best of all is a replay set: take 10 past merged bug-fix PRs, branch from each fix's parent, add only its test, and ask Claude to make it pass. The same 10 tasks then run in every phase.

1. **P1-baseline**: `/lean phase P1`. Work 10+ tasks. Grade each one on its branch.
2. **P2-review**. Run `/lean phase P2` and open a fresh session. Routine tasks may have zero reviews. Compare high-risk tasks against P1 using identical checks.
3. **P3-explorers**: `/lean phase P3`. Watch the explorers' share of tokens and the main session's peak context.
4. **P4-executors**: `/lean phase P4`. For tickets marked `parallel-safe: yes`, one worktree and one Haiku session each:

```powershell
git worktree add ..\t-003 -b t-003
```
```powershell
claude --model haiku --autocompact 100000 "Use the lean-planes:ticket skill on tickets/T-003.md"
```

Review and explorer permissions follow the active phase. Keep risk and test coverage constant across comparisons.

Keep a phase only if `/lean report` shows cost per passed task down by 10% or more and no fewer passes than the previous phase on the same tasks. With 10 to 20 tasks a one-task swing is noise: rerun any task the two phases disagree on.

## Compact session rules

Set the optional `compactRules` plugin setting to `true` before opening a fresh session to try the shorter policy. It defaults to `false`. In compact mode, run `/lean grader` on a bug-fix task to get the current grader command, including experiment and attempt IDs. Replace the command placeholders before running it. `/lean grader` only displays the command. Existing tool guards, evidence checks and phase-specific instructions stay active.

## Local test summaries

With Node 24, use `node scripts/check.mjs -- claude plugin test .` or `node scripts/check.mjs -- node --test bench/protocol.test.mjs`. Pass an executable and individual arguments. The wrapper never starts a shell. Use `--detail` before `--` to show more failures and their diagnostic lines.

The JSON summary includes the child exit code, recognized counts, distinct failures, locations, omitted count and a temporary local log. Require both exit 0 and status `passed`. A zero exit with incomplete or unfamiliar counts stays unverified. Claude Code, Node and TAP summaries are supported. The wrapper leaves the original exit code intact even if the text contradicts it.

Common credentials, authorization headers and private key blocks are redacted before writing logs. Arbitrary secrets may evade pattern matching. Keep logs local, avoid running commands that print secrets and remove logs when you no longer need them.

## Grading a task

Copy both ID arguments from `/lean status` for the active session. The example uses P1. Set `LEAN_PLANES_TASK_ID` before starting Claude and keep it set when grading to group retries across branch names. Otherwise the starting branch identifies the task. Use a fresh session for each attempt. Linked worktrees share a Git repository ID.

`/lean export` retains raw runs and grades and adds `attempts` and `summary`. Each experiment counts a task as passed if any attempt passed. All attempts contribute cost. Conflicting grades for one attempt are unknown. Historical grades without IDs only match a unique legacy session. With zero passes the ratio is `n/a`. Missing measurements display as `unknown`. Both export as `null`, distinguished by `passed` and `gaps`.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "<this folder>\scripts\grade.ps1" -ExperimentId P1-baseline -AttemptId "<attempt-id>" -Target "pytest tests/test_x.py::test_bug" -Suite "pytest -q" -Lint "ruff check ." -Base origin/main
```

## Facts this rests on (checked in Anthropic docs, 2026-12-18)

- Prices per million input/output tokens: Opus 5.5 $4/$20, Sonnet 5.5 $2/$10, Haiku 5.5 $0.10/$0.50 up to a 100k-token prompt and $0.50/$2.50 above it (the 100k counts cache reads).

## Tested live (Claude Code 2.1.352, 2026-12-18)

On a small Node repo, in headless sessions loading this plugin:
- Refused or asked: force-push, `cat .env`, deleting a pre-existing file, and `npm test` with a changed file not yet read. `git diff` cleared the last one.
- The 4th run of a command that had really failed 3 times was blocked. Permission refusals don't count as failures.
- A bug-fix task finished with evidence. `grade.ps1 -ProveRed` passed all 8 checks. `/lean report` priced the phase.
- P3: `haiku-grep` ran on claude-haiku-5-5 and returned path:line findings.
- P2: one advisor consultation was counted. Engine cost rose about $0.24 for it, which the estimate column leaves out.

## Known limits
- A separate global Advisor configuration can still generate legacy calls. The plugin never edits account settings. Disable that feature separately when comparing costs.
- Each session starts with its tool definitions in context (about 54k tokens in the test setup, mostly MCP servers). Fewer connected MCP servers lower every request.
- The grader diffs the working tree against the merge base. Untracked new files aren't size-checked until they are added.

- The estimate uses [standard Claude API rates](https://platform.claude.com/docs/en/about-claude/pricing) for exact Claude 5.5 IDs. Opus and Sonnet cache hits cost 0.05 times input. Other models, missing request usage, unknown write durations, advisor calls and detected gaps in subagent usage make the estimate incomplete. The engine estimate is independent. Neither figure measures a subscription bill.
- Loop detection counts a command as failed when its tool result is an error. Read-before-act uses file times and is skipped outside a git repo.
- The status line text uses `$.ui.status`, which each surface shows in its own place.
- The phase is global (`$.store`), not per repository.

## Optional ticket routing

With Node 24, run `node scripts/ticket.mjs tickets/T-003.md adaptive` to inspect the route and shared allowance without calling Claude. Use the [spec template](skills/spec/SKILL.md) with one value per field. Exit code 2 requests clarification. The interactive plugin keeps its existing workflow.

The separate runner defaults to `fixed` (explore, write, independently check, review). In `adaptive`, a small low-risk edit goes directly to the writer and independent checks. Broad changes or more than three files retain all stages. High risk or protected paths always require approval before success. See [the live replay](bench/routing.mjs) for a working host.

```js
import { runTicket } from './scripts/ticket.mjs'
import { claudeHost } from './scripts/claude.mjs'

// Supply a disposable workspace, trusted plugin directory and independent check.
export function attempt(text, cwd, plugin, verify) {
  return runTicket(text, {
    policy: 'adaptive', protectedPaths: ['pricing/'],
    limits: { usd: 0.50, retries: 1 }
  }, claudeHost({ cwd, plugin, verify }))
}
```

Use only isolated copies of allowed inputs without secrets. The writer can read and edit. Audit all changes against the original snapshot before accepting a patch. The synchronous verifier receives remaining milliseconds and returns `{passed, changed, failures, hypothesis}`. Enforce the deadline inside it. Include every changed relative path and supply test, location and diagnostic for each failure. A retry needs a fresh testable hypothesis. Matching ignores cosmetic differences and cannot detect all paraphrases. Never execute commands supplied by ticket text. A handoff leaves the candidate unapproved.

Small tickets share 200,000 input tokens (including cache), 12,000 output tokens, $1, three minutes and one retry. Broad tickets double these limits. One invocation owns the allowance. A new invocation starts a new budget. The adapter forwards the remaining time and dollar cap to each process. A call can overshoot before usage arrives. Missing usage or an exhausted limit blocks further dispatch and acceptance. See the [CLI reference](https://code.claude.com/docs/en/cli-reference) and [model configuration](https://code.claude.com/docs/en/model-config).

## Executable specs and independent verification (M6)

```sh
node scripts/spec.mjs SPEC.md
node scripts/tickets.mjs tickets --config /outside/the/repo/runner.json [--done T-001]
node scripts/grade.mjs --config /outside/the/repo/runner.json --base <ref> --red <ref> --reproducer reproducer-T-002 --suite suite --heldout heldout-T-002,property-T-002 --protect tests/fixtures/ --prove-red
```

Tickets name check ids, never commands. `runner.json` (version 1) maps each id to an argv array and timeout, runs without a shell and with a reduced environment, and is refused if it sits inside the working tree. Held-out checks set `heldout: true`, live in `heldoutDir` outside the tree, are pinned by sha256, and report only pass or fail so a failure cannot leak the scenario. The grader exits 0 on pass, 1 on fail and 2 on a configuration error. Review items (an edited expectation, no held-out scenarios) are printed but never decide the grade: they need a person. A sample configuration and feature are in `bench/m6/` and are exercised by `node bench/m6.mjs`.

### Optional local JavaScript evidence and project memory

Use Node 24 and Git. Install the pinned parser and benchmark tokenizer once with `npm ci --prefix scripts/m7 --ignore-scripts` in Lean Planes. From the target Git worktree root, replace `<plugin>` with the absolute Lean Planes path.

```sh
node <plugin>/scripts/m7/cli.mjs search sum 12
node <plugin>/scripts/m7/cli.mjs graph sum 12
node <plugin>/scripts/m7/cli.mjs remember term budget SPEC.md 5 --verified
node <plugin>/scripts/m7/cli.mjs recall term budget SPEC.md 5
node <plugin>/scripts/m7/cli.mjs remember decision refunds SPEC.md 8 --verified
node <plugin>/scripts/m7/cli.mjs remember command suite src/budget.mjs ../trusted/runner.json
node <plugin>/scripts/m7/cli.mjs recall command suite src/budget.mjs ../trusted/runner.json
```

Use ordinary search by default. Request the graph for JavaScript impact analysis when indirect tests matter. It parses top-level declarations, local module imports, re-exports and likely call sites without loading project code. A test that invokes a literal Node script can also appear. Results include repository-relative paths, one-based lines, a truncation flag and at most 24 hits by default (1–100). Check the source before editing. An import or dependent marks possible impact. Shadowing, runtime dispatch, package resolution, other languages and computed paths can produce misses or unrelated results. Uncertain coverage adds literal word search over eligible JS sources and labels the result `fallback`. Use repository-wide search for other languages and omitted files. Missing parser support still permits word search. No hooks, background indexing or automatic routing changes are enabled.

Use `--verified` only after confirming the exact non-sensitive term or decision line. Remembering a command **executes** a visible check from an external trusted M6 configuration. Recall never executes it. A hit returns the check ID and provenance. Rerun checks for current acceptance. Exit 1 with JSON null means a miss. Exit 2 indicates an invalid request or verification failure.

Records live in the worktree Git metadata directory as `lean-m7-*.json`. They hold revision, line and digests. Values are reconstructed from current evidence. Branch, revision, source or scope mismatches invalidate a record. Commands also bind the check and eligible worktree contents. External services, environment variables and excluded inputs can change independently. The inventory uses tracked and non-ignored untracked files, excluding known secret paths, generated output, held-out directories, links, binary data and files above 1 MiB. Secret detection is heuristic. Keep private material outside project sources and never confirm a sensitive line.

## Terminal dashboard

The optional Ratatui companion reads local data and leaves approval in the supervised factory. Build from the plugin root with Rust 1.88+ using `cargo build --locked --release --manifest-path native/dashboard/Cargo.toml`. Live mode also needs Git and Node 24. The Windows launcher supports the local build in `native/dist/dashboard` and the Cargo release build.

From PowerShell in this checkout, try the read-only sample, then connect to the current repository.

```powershell
.\scripts\dashboard.ps1 -Replay
.\scripts\dashboard.ps1
```

On Linux or macOS, set LP to the absolute path of your trusted installation. Run live mode from the repository that owns the factory jobs.

```sh
"$LP/native/dashboard/target/release/lean-dashboard" --replay "$LP/native/dashboard/replay.json"
"$LP/native/dashboard/target/release/lean-dashboard" --bridge "$LP/scripts/dashboard.mjs"
```

Use `/lean export` in Claude Code to populate the activity charts. The dashboard rereads `~/.claude/lean-planes/runs.json` every three seconds. Set `LEAN_DASH_EXPORT` to another trusted export if needed. The charts show up to 80 recorded runs across the export, oldest first, with independent scales. Dots indicate missing values and underscores mark zero. Request counts group the latest run by model family. Estimated USD comes from the plugin price table. A new export updates this snapshot. Factory status updates independently from `~/.lean-planes/factory/factory.db` for the current repository.

| Key | Action |
|---|---|
| ↑ / ↓ | Select a job from the latest 80 |
| Tab or Enter | Toggle ticket history, checks, package paths and diff preview |
| Page Up / Page Down / Home | Scroll or return to the top |
| t / f | Cycle six palettes or refresh data |
| p / r / x / i | Request pause, resume, cancellation or recovery of an interrupted job |
| Shift+Y / Esc | Confirm a pending action or back out |
| q or Ctrl+C | Close without changing the job |

Busy workers process queued pause or cancellation at a checkpoint. Recovery checks the original owner and journal. Resume returns control to the factory checkpoint. The companion cannot approve, merge or publish. Read the full patch before approving through the existing factory. The preview verifies stored digests and shows at most 60 lines of 200 characters from packages up to 1 MiB per file.

For development, run `cargo test --locked --manifest-path native/dashboard/Cargo.toml`. On Linux build the debug binary, then run `sh terminal-test.sh` from native/dashboard. For the live integration test set LEAN_DASH_BIN to the absolute binary path and run `node --test tests/dashboard.test.mjs` from the plugin root. The PTY checks require util-linux script.
