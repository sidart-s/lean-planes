# lean-planes

A Claude Code mod for measuring and reducing cost per verified task. The [paired pilot](evidence/m2-results.md) found higher P1 costs on small tasks, so measure your workload before choosing a phase. The three planes work together as follows.

| Plane | Model | Role |
|---|---|---|
| Execution | Sonnet 5.5 (your session) | The only writer |
| Judgment | Opus 5.5 as advisor | Consulted at exactly 3 checkpoints, read-only by design |
| Exploration | Haiku 5.5 subagents | Read-only search, sweeps and docs; findings must carry evidence |

It also measures every phase, so you keep only what lowers **cost per passed (or merged) task** without lowering the pass rate.

## Milestone guide

M1–M8 track development. P1–P4 are the settings you compare on your own tasks. Start with a baseline and keep the acceptance checks fixed across runs.

| Milestone | What you can do | Evidence |
|---|---|---|
| M1 | Group retries by task and identify missing token prices. | [Measurement report](evidence/m1-report.md) |
| M2 | Compare baseline and P1 on paired tasks. | [Pilot results](evidence/m2-results.md) |
| M3 | Measure startup context and compare session strategies. | [Context experiments](evidence/m3-results.md) |
| M4 | Compare projected JSON and TOON on verified tasks. | [Codec replay](evidence/m4-replay.md) |
| M5 | Route tickets by budget and use failure details to guide retries. | [Routing replay](evidence/m5-replay.md) |
| M6 | Turn a spec into tickets and grade changes independently. | [Verification results](evidence/m6-results.md) |
| M7 | Trace JavaScript dependencies and recheck saved repository facts. | [Search and memory replay](evidence/m7.json) |
| M8 | Run low-risk tickets one at a time in the [supervised local factory](FACTORY.md). | [Factory trial](evidence/m8-trial.json) |

The factory is opt-in. It leaves promotion to a human reviewer. The M8 trial recorded no model usage data, so cost per verified task remains unknown.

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

**Requirements.** Claude Code 2.1.293 or later (tested on 2.1.352). The advisor plane needs the Anthropic API, Claude Platform on AWS or Claude Models on Google Cloud (Anthropic managed). The grader script needs Windows PowerShell 5.1 or PowerShell 7.

## What it does

| Piece | How |
|---|---|
| Working rules | Added to the system prompt per phase (`prompt.compose`), so your CLAUDE.md stays short |
| Guards (fail open) | Asks before secrets files, force-push, `reset --hard`/`clean -f`, deleting files that existed before the session |
| Read-before-act | Denies test/build/push while git-changed files haven't been read since they last changed (`git diff` counts as reading them) |
| Loop detection | Blocks a command after it fails 3 times in a row and points at the advisor or a handoff |
| Decision layer | Settles routine calls in code, at no token cost: *which file* (read-before-act), *which tool* (a whole-file Read over 120 KB is redirected to Grep or a ranged Read), *retry or stop* (the loop block). Each is tallied as acted in code or left to Sonnet |
| Dashboard | Opens by itself when a session starts (setting `openPaneOnStart`); `/lean pane` reopens it. A pane inside Claude Code: the Opus advisor (calls, approximate tokens read), the Sonnet lead, the decision-layer bars, the Haiku workers with running/done status, and a timestamped session log |
| Context guard | Status line shows the context %; at 45% of a 200k budget it asks for a STATE.md handoff, then `/clear` |
| Evidence gate | Explorer findings without `path:line`, a URL or `NOT FOUND` are dropped; a report with none is rejected |
| Usage log | Per session: tokens by model, advisor calls (main vs subagents), repeat failures, peak context, Haiku >100k requests, engine cost estimate |
| Alerts | Advisor configured but silent after 20 requests; a subagent calling the advisor; a Haiku request over 100k tokens (5x price) |
| Phase gating | Explorers are offered from P3; an `opus-reviewer` agent stands in when P2+ has no advisor |
| Spec flow | Skills `spec` (grill, SPEC.md with glossary, decisions and thin slices, structured tickets), `ticket` (red, minimal, refactor, independent grade), `handoff` (STATE.md). `scripts/spec.mjs` and `scripts/tickets.mjs` lint the shape and the dependency graph |
| Grader | `scripts/grade.ps1`: reproducer passes, suite passes, lint, a test was touched, no new skips, no deleted tests, diff size; `-ProveRed` also checks the test fails on the base |
| Independent grader | `scripts/grade.mjs` (portable Node): reproducer red on the red commit and green now, suite, held-out scenarios and property tests, weakened-test analysis, protected fixtures. Commands come only from a trusted runner configuration outside the working tree |

## Commands

- `/lean` or `/lean status`: this session's numbers.
- `/lean report`: one row per phase: tasks, passed, merged, est. cost, cost per passed/merged task, advisor calls and retries per task, p90 peak context.
- `/lean phase P2`: set the phase. It applies from the next session, so the current prompt cache stays intact.
- `/lean pane`: open the dashboard pane.
- `/lean export`: write all runs and grades to `~/.claude/lean-planes/runs.json`.
- `/lean reset`: delete the recorded runs, for example after trying the plugin out. Grades are kept.

Settings (config menu, or `pluginConfigs.lean-planes` in settings): `contextBudgetTokens` (200000), `warnPercent` (45), `loopLimit` (3), `advisorSilentSteps` (20), `mergeBase` (origin/main), `bigReadBytes` (120000), `openPaneOnStart` (true).

## Rollout: one phase at a time

Work the same kind of task in every phase: a bug fix with a reproducer test, one branch per task. Best of all is a replay set: take 10 past merged bug-fix PRs, branch from each fix's parent, add only its test, and ask Claude to make it pass. The same 10 tasks then run in every phase.

1. **P1-baseline**: `/lean phase P1`, no advisor (`/advisor off`). Work 10+ tasks. Grade each one on its branch.
2. **P2-advisor**: `/advisor opus`, `/lean phase P2`. Same tasks. Expect 1 to 3 advisor calls per task.
3. **P3-explorers**: `/lean phase P3`. Watch the explorers' share of tokens and the main session's peak context.
4. **P4-executors**: `/lean phase P4`. For tickets marked `parallel-safe: yes`, one worktree and one Haiku session each:

```powershell
git worktree add ..\t-003 -b t-003
```
```powershell
claude --model haiku --autocompact 100000 "Use the lean-planes:ticket skill on tickets/T-003.md"
```

To compare Haiku executors without the advisor, run the same with `$env:CLAUDE_CODE_DISABLE_ADVISOR_TOOL='1'` set first.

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

- The advisor needs the Anthropic API, Claude Platform on AWS, or Claude Models on Google Cloud (Anthropic managed). It is not available on Bedrock, Google Cloud's Agent Platform or Foundry. It also needs feature-flag fetching (so no `DISABLE_TELEMETRY`), and no `availableModels` allowlist that excludes Opus.
- Sonnet 5.5 can take Opus 5 or later as its advisor. Haiku 5.5 can take Opus 4.7 or later, so **Haiku subagents inherit the advisor**. There is no per-agent switch: this mod tells explorers not to call it and alerts if one does.
- A pairing the API refuses is dropped silently. Each advisor call rereads the whole transcript uncached. Toggling `/advisor` keeps the prompt cache; switching models does not.
- Prices per million input/output tokens: Opus 5.5 $4/$20, Sonnet 5.5 $2/$10, Haiku 5.5 $0.10/$0.50 up to a 100k-token prompt and $0.50/$2.50 above it (the 100k counts cache reads).

## Tested live (Claude Code 2.1.352, 2026-12-18)

On a small Node repo, in headless sessions loading this plugin:
- Refused or asked: force-push, `cat .env`, deleting a pre-existing file, and `npm test` with a changed file not yet read. `git diff` cleared the last one.
- The 4th run of a command that had really failed 3 times was blocked. Permission refusals don't count as failures.
- A bug-fix task finished with evidence. `grade.ps1 -ProveRed` passed all 8 checks. `/lean report` priced the phase.
- P3: `haiku-grep` ran on claude-haiku-5-5 and returned path:line findings.
- P2: one advisor consultation was counted. Engine cost rose about $0.24 for it, which the estimate column leaves out.

## Known limits
- Advisor detection reads the `advisorModel` setting, which `/advisor opus` saves. A session started with only the `--advisor` flag is treated as having no advisor.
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
