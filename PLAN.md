# Lean Planes | Implementation plan

## Seven-repository holdout in progress

The [checkpoint](bench/production/holdout40/RESULTS.md) records 14 verified repairs and 521 replay checks. Claude Pro reached its usage limit with 15 of 40 first-stage decisions complete. The final rate is unknown. Windows signing and macOS remain deferred.

## 2026-12-21 | Diagnostic improvements and rerun

The [six-repository rerun](bench/production/fresh40/rerun/RESULTS.md) verified 36/40 automatically (90%) on the same cohort. Seven prior failures passed and one Markdown task regressed. All 36 approvals passed independent replay with 12,455 checks. The offline audit and five adapter and import tests passed. Keep human approval. Windows signing and macOS remain pending.

## 2026-12-21 | Fresh validation

The [six-repository validation](bench/production/fresh40/RESULTS.md) verified 30/40 fresh tasks automatically (75%), six short of the 90% target. All 30 passed independent replay with 7,512 checks. The offline audit reproduced the totals. Keep approval supervised. Windows signing and macOS remain pending.

## 2026-12-21 | Automated recovery

The [automated recovery](bench/production/recovery/RESULTS.md) raised cumulative verification from 34/40 to 37/40 (92.5%) on the known cohort. Three fresh repairs passed all gates. Assisted edits are excluded. Keep human approval, Windows signing and macOS pending. Focused regression checks passed 23 Node and five Python tests.

## 2026-12-21 | Recovery rerun

The [rerun](bench/production/rerun/RESULTS.md) verified 34/40 automatically, including seven recoveries. Four distinct assisted corrections passed independent review and complete module checks for 38/40 combined. The two blocked historical controls remain in the denominator. Keep human approval and serial defaults. The automated rate is below 90%. The focused checks passed 34 Node and five Python tests. Signing and macOS remain deferred.

## 2026-12-21 | Development validation and approval correction

The [40-task development run](bench/production/RESULTS.md) verified 29 distinct historical More Itertools repairs after issue tests, reviewer judgment, whole-module controls and test integrity checks. The 72.5% result remains below the proposed 90% threshold. This public, single-library replay cannot establish unattended production readiness.

The fresh six-file replay blocked all three incorrect files before review, including both prior false endorsements. A correct file with a malformed verdict also stopped. Benchmark approval now requires verified evidence and an explicit reviewer vote. The execution loop records no approval when the reviewer fails, exceeds the budget or lacks a receipt. Human acceptance remains required. Windows signing and macOS are deferred.

Windows regression ran 378 tests with 365 passes, 13 platform or opt-in skips and no failures. The plugin passed 30/30. After adding the fresh replay assertion and final integrity check, 30 focused Node tests and three Python tests passed. The platform skips were not rerun in this pass.

## 2026-12-21 | Post-release checks

Keep serial execution and human acceptance. The [worktree pilot](bench/m19/RESULTS.md) verified three of six assignments in each arm. Two incorrect fixed-route answers received model approval. The independent checks rejected both. The new readiness evaluator only reports whether to request human review.

GitHub now blocks force pushes and deletion on main. The [Windows x64 build](https://github.com/sidart-s/lean-planes/actions/runs/50703944008) passed MSVC compilation and native parity. The main-only signpath-production environment requires owner review with self-review disabled. Signing still requires an approved identity, the environment settings in [SignPath setup](signpath/README.md) and a second authorized participant. No signed executable has been released.

## 2026-12-21 | v0.6.0 source verification

Windows and Linux checks passed. Keep fixed serial execution and explicit human acceptance. macOS was excluded. No signed executable is included.

- Reviewed the consolidated delta from origin/main ac801e1 through 9c8d3dd, focusing on approval authority, worker isolation, release workflows and cost accounting. This was a maintainer review. Added failing checks for unsafe cache-inclusive input counters, receipt totals and comparison totals. Reject overflow at each boundary. All 35 focused cases passed after fixes.
- Windows Node 26.12.1 ran 372 tests across tests, bench and bench/codec. 359 passed and 13 were platform or opt-in skips. Claude plugin tests passed 30/30. Temporary-profile JavaScript install, test upgrade, rollback and uninstall preserved local settings.
- Covered all 13 skips separately on Linux from the 9c8d3dd source snapshot. Seven restart checks, packaged engine, detached worktree and dashboard PTY passed in Docker. Docker blocked nested namespaces. The two worker probes and the width comparison passed twice as an unprivileged user in an offline Debian 6.1 QEMU guest. Serial and width-two times in ms were 23858 and 22882, then 31882 and 22454 in reverse order. Integrated trees and simulated usage matched. Two runs cannot establish a reliable speedup.
- [Live comparison](bench/m17/REPAIRS.md) used 32 tool-free Claude Pro calls. The four one-line fixture repairs passed under both routes. A separate method-name exercise had one fixed-route failure. No general delivery savings claim.
- M19 remains observation-only. Supervised controls cover seven scenarios. Rollback preserves pending review and journals. No production cohort establishes intervention or safe recovery rates. Automatic acceptance stays disabled.
- GitHub main was unprotected and the signpath-production environment was absent. No local signing certificate was available. Follow [SignPath setup](signpath/README.md) with an approved identity before distributing signed binaries.

## Earlier consolidation handoff

- Resume on `codex/consolidated` from the current branch tip. It includes main at ac801e1, four M13–M18 verification commits through 8faa739, and the engine, dashboard, packaging and supervised rollout work. The older M9 worktree is preserved separately.
- Read-only review found two defects. Commit 46f1ce7 validates citation ranges and observation counters. Commit 2cb7681 records the offline replay. All 11 regression cases passed after fixes. Across reruns 357 Node tests and 30 plugin tests passed, with 13 Node skips. See details below.
- Next, review the branch against main and rerun the skipped platform checks. For live development benchmarks, agree on a provider budget, freeze tasks and independent checks, then compare fixed serial execution with one change at a time. Record failures, retries, cost and time per verified delivery. Keep explicit approval enabled.
- Windows and Linux lifecycle checks passed previously. macOS verification, trusted signing and release remain open. Earlier milestone notes below are chronological and may predate these results.

## Independent review and consolidation

1. **Read-only source review completed** against 4acf83a and the 8faa739 verification line, including staged and untracked changes. Focused on supervised dispatch, review evidence, budgets and test changes. No project execution during review. No separate reviewer or live provider verification.
   - Medium · scripts/claude.mjs:13–15 accepts a string limit "2" at offset 1 as an end of 12. A successful Read can support an out-of-range line 3 citation. Validate numeric ranges.
   - Medium · scripts/acceptance.mjs:23–25 accepts fractional counters. Set total.attempts to 1.5 or total.input to 0.5 on a clean report. Invalid telemetry can produce review or eligibility instead of checkpoint. Observation grants no authority.
   - Coverage · bench/m17/release.mjs:21–25 reports paired losses even when aggregate wins qualify for inspection. Add a swapped-outcome test. Eligibility for review still requires human inspection under the release rule.

2. **Consolidated locally** on codex/consolidated at 124d982, descended from 8faa739 and main ac801e1. Matched the entire 4acf83a working snapshot via a separate index before removing a trailing blank line. No tracked verification files lost. Original branch, staging and worktrees retained. Both defects reproduced before fixes. 40/40 targeted tests passed after numeric range checks and local-v3 observation validation. Preserve v1/v2 for existing bindings. Paired losses already surface for inspection.

3. **Offline development benchmark completed** on Windows with Node 24.24.0. Run [node bench/history.mjs](bench/history.mjs) in a full local clone. The [raw runs](evidence/history.json) use fresh detached snapshots and identical test files per comparison. Time measures test execution only.

| Repository change | Before | Historical fix | Consolidated 46f1ce7 |
| --- | --- | --- | --- |
| Reporting, spec, tickets, grading and runner | e84dcf0 · 0/9 · 5,437 ms | 6eb951c · 9/9 · 5,895 ms | 9/9 · 5,886 ms |
| Citation ranges and observation counters | 124d982 · 0/2 · 142 ms | Same as consolidated | 2/2 · 140 ms |

Eight historical assertions failed as expected. The ninth case rejected a pinned filename with spaces before execution, so that baseline cannot demonstrate detection of mid-run edits. Both new cases failed assertions before the fixes. These are regression cases from two changesets. Tests accompanied the fixes. No blind writer trial, independent delivery rate, model usage, savings or speedup inferred. A live paired development trial remains open. Retain fixed serial supervision.

**Regression checks** — Across reruns 357 Node cases passed, 13 skipped (seven restart, four Linux, one native engine, one PTY). The initial combined command passed 350, skipped 14 and failed seven including the plugin file mistakenly run under Node. Restored locked local M7 parser dependencies and reran graph and mod tests with Windows link permissions (17/17 including the skipped junction). Claude plugin test passed 30/30 separately. No release, push or changes to acceptance authority.

## P2 terminal verification

- **M10** Earlier Claude theme previews and status checks are recorded below. The new companion cycles the same six bundled palettes at 24 and 96 columns in Linux PTYs. The [terminal check](native/dashboard/terminal-test.sh) exercises both diff signs and passing checks and verifies alternate screen exit and identical terminal settings on quit and Ctrl+C. Theme selection is local to the process. No model APIs or Claude settings are used.
- **M11.1–M11.3** The [Ratatui companion](native/dashboard/src/main.rs) is an independent Cargo workspace so the engine lockfile stays unchanged. Initial tests found no manifest or dashboard module. Both Rust tests passed, including resize from 90 to 24 to one column and back to 80 for every theme. The [Node 24 bridge](scripts/dashboard.mjs) maps exported Sonnet, Opus and Haiku requests and review counts. Estimate, peak context and cache reads have separate scales and explicit gaps. Export data refreshes only after another export.
- **M11.4–M11.5** The [integration suite](tests/dashboard.test.mjs) passed five Linux cases, including a real terminal attached to temporary Git worktrees and SQLite. Closing during cancellation confirmation preserved the prepared state. Confirmed pause and resume worked. A pending review survived an attempted approval key. Direct tests covered cancellation, stale selection rejection, interrupted verifier recovery, a correct and a visible-only fix, held-out failures, patch integrity and unchanged writer spend. M8 owns every transition. Windows passed the four non-PTY tests with Node 24 on PATH. The Windows launcher selects Node 24 for this process because the default shim had no active runtime.
- Final Linux regression with LEAN_M16_REQUIRED=1 and LEAN_DASH_BIN passed 40/40 across dashboard, cockpit, M8 and rollout suites, including seven restart cases. See [launch instructions](README.md#terminal-dashboard).
- Local base 4acf83a plus existing uncommitted work. Windows GNU build and Linux debug build exercised locally. The Windows live repository had no exported runs or jobs. Replay mode supplied example data. The local build has no release signature. P3 distribution remains separate.

## P1 completion and release decision

The [Claude Pro pilot](bench/m17/PILOT.md) used 37 of 40 authorized synthetic calls, including one setup check. All six arms passed 4/4 on the first attempt with no paired correctness losses. The [offline report](bench/m17/pilot-report.mjs) validates role sequences, raw usage and paired task coverage.

- M17.1 used eight automatic calls versus twelve fixed. Input including cache fell from 36,539 to 24,358 tokens. Estimated API cost per correct answer fell from $0.02172 to $0.01105. Search and repeated failures retained review. Sensitive and risky decisions were tested offline.
- M17.2 scoped input fell from 12,042 to 9,438 tokens. Estimated API cost per answer was effectively flat at $0.00435. Different cache use affected cost.
- M18.1 and M18.2 passed the scheduler, shared allowance, conflict, cancellation, stale base, dependency and worktree checks. The Linux guest matched integrated trees and spending in both orders. The latest serial-first pair took 23,762 ms serial and 21,965 ms parallel. Separate live synthetic calls took 16.701 s serial versus 8.599 s at width two across two batches. That timing excludes integration.
- **Release decision** Keep fixed serial execution and explicit approval. Short answers and simulated worktree writers cannot establish cost per independently verified software delivery. API equivalents are estimates, not subscription charges. No unattended acceptance or default routing changes were authorized or enabled.

## Observation and rollback verification

- **M19.2** targets fixed serial supervised message jobs, with automatic routing and parallel scheduling off. The [rollout tests](tests/rollout.test.mjs) initially reproduced two defects. A clean grade with mandatory review predicted eligibility, and invalid mode settings were ignored. Policy local-v2 defers mandatory review and accepts only observe or supervised configuration. Pending local-v1 reports retain their original binding checks. Neither policy grants authority.
- Seven frozen controls passed. Two actual message candidates matched the independent M6 labels and held-out grades, one valid pending review and one visible-only failure blocked. Both retained their journals, status and digests after reopening with observation disabled. A missing verdict kept the valid candidate pending and an explicit fixture verdict completed local acceptance. Fresh supervised jobs emitted no prediction. The combined policy, replay and rollback run passed 38/38. Linux VM checks passed 11/11 including isolated workers and real Git integration. The expanded Linux container regression passed 297 with 10 opt-in skips and zero failures. All ten have separate VM coverage. Legacy binding and stale-head checks passed. These are offline fixtures. No unattended cohort qualified.
- **M17.2** Linux x64 packaged engine checks passed 6/6. Five fresh samples per arm with matching result digests gave median search time 21.8 ms JS versus 14.7 ms Rust and summary time 4.9 ms JS versus 10.4 ms Rust. Retain JS summary. This tests the engine separately from model usage.

## P0 verification record

This record supersedes earlier implementation notes below. The working tree already incorporates the worker launch fix, SQLite continuation and reverse-order pilot from 8faa739. The worker test differs by a trailing blank line. Local review and M7 native search changes were retained. No branch merge or publication.

**Final P0 run passed 162/162 with zero skips** in a disposable Debian Linux 6.1 VM with Node 24 and an unprivileged test user. The combined command was `LEAN_M16_REQUIRED=1 node --test --test-concurrency=1 tests/intent.test.mjs tests/continuation.test.mjs tests/message-factory.test.mjs tests/risk.test.mjs tests/acceptance.test.mjs tests/independent.test.mjs tests/verdict.test.mjs tests/worker*.test.mjs tests/snapshot.test.mjs tests/journal.test.mjs bench/m8.test.mjs`. The broader container regression run after freezing the baseline passed 275/285 with zero failures. The ten opt-in cases skipped there all passed in the VM (seven restart, two isolation and one parallel pilot).

- M13–M15 passed the offline Node 24.24 Linux checks with real Git worktrees, SQLite, TAP and digests. Clear, ambiguous and invalid requests, duplicate intake, two-ticket continuation, critical paths, stale approvals, visible-only fixes and invalid verdicts were exercised. Intake remains limited to configured phrases. Reviewer authentication stays external.
- M16 passed all seven SQLite restart controls and the pause, cancellation and unknown-spend cases. Linux Docker with Git history and LEAN_M16_REQUIRED=1 reported 274 passes, two namespace failures and one skipped M18 pilot across tests/*.test.mjs and bench/m6* and bench/m8* tests. The first copy without Git history also failed two historical replays. Both passed after restoring history.
- A separate offline QEMU Linux 6.1 guest ran as nobody with loopback up and both required flags enabled. All three tests in tests/worker-linux.test.mjs and tests/m18-linux.test.mjs passed. Bubblewrap denied host TCP, protected files, secrets and writes. The probes checked per-process and UID limits. Aggregate resource isolation remains unproven. M18 matched integrated trees and fixture spend. This does not establish a performance benefit.
- M19.1 [supervised v1](bench/m19/supervised-v1.json) freezes seven offline scenarios and human decisions from existing tests independently of the writer. The [replay](tests/supervised.test.mjs) failed before the manifest existed, then passed 7/7 scenarios and 1/1 fixture integrity check. Run with Node 24 using `node --test tests/supervised.test.mjs`. The conflict case uses a simulated scheduler. No provider costs or unattended delivery rates were measured. See the observation and rollback verification above for the subsequent candidate run.


## P1 pilot results

- Node 24 on Linux passed 89 routing, scheduler, worktree and supervised checks with one VM-only pilot skipped. The M17 replay returned 14,000 scoped files versus 35,000 full across 10,000 lookups with 14,000 target hits in each arm. Median elapsed times were approximately 26 ms scoped and 19 ms full. Fewer returned files did not demonstrate lower latency or provider cost.
- M18 passed in both orders on Linux. In the reverse run width two took 23,458 ms and serial took 24,690 ms. Each used three fixture attempts with identical integrated trees and synthetic accounting. Emulated CPU, artificial writer delays and one timed pair limit conclusions. Keep fixed routing and serial execution pending measured deliveries.

Make Claude Code cheaper per verified engineering task while preserving correctness. Start with a reproducible bug fix. Grow toward a workflow that can take a well-specified ticket through implementation, independent checks and a reviewable patch.

## Target architecture

This diagram shows how one ticket flows through the finished system. The milestone numbers show when we build each capability. A small fix can skip optional exploration, review and indexing.

```mermaid
flowchart TD
  Request[User request or ready ticket] --> Spec[Discover evidence and draft tickets M13]
  Spec --> Classify[Classify risk and enforce permissions M14]
  Classify --> Budget[Set token, cost and retry limits M5]
  Budget --> Context[Assemble prompt and relevant context M3]
  Spec --> Checks[Freeze independent checks M15]
  Checks --> Verify
  Graph[Code graph and related tests M7] --> Context
  Memory[Verified project memory M7] --> Context
  Tools[Tool results] --> Filter[Filter and deduplicate M3]
  Filter --> Codec[Choose representation, optionally TOON M4]
  Codec --> Context
  Context --> Plan[Route M17 and schedule ready work M18]
  Plan --> Writer[Sonnet writes changes]
  Plan -->|Search needed| Explorer[Haiku gathers evidence]
  Explorer --> Writer
  Plan -->|Judgment needed| Reviewer[Opus reviews read-only]
  Reviewer --> Writer
  Writer --> Verify[Independent checks M6]
  Verify -->|Pass| Review[Reviewable patch and evidence M8]
  Verify -->|Fail| Diagnose[Compare failure and progress M5]
  Diagnose -->|New hypothesis within budget| Budget
  Diagnose -->|Stalled or limit reached| Stop[Checkpoint blocked slice M16]
  Review --> Gate{Local acceptance policy M14}
  Gate -->|Eligible and enabled| Done[Verified local result]
  Gate -->|Critical decision or supervised mode| Human[Await scoped approval]
  Review --> Metrics[Record outcome and total cost M1-M2]
  Stop --> Metrics
  Metrics -->|Validated facts only| Memory
  Metrics -->|Reviewed regression cases| Replay[Evaluate autonomy M19]
```

The budget persists across retries. Each attempt spends from the same allowance. The writer owns edits within its worktree. The factory schedules tickets and enforces verification. TOON is one optional format at the tool boundary. M4.3 also tests it for structured model output.

## Engineering disciplines and their tickets

| Discipline | Tickets | What to verify |
|---|---|---|
| Prompt engineering | M3.1, M3.4 | Load only the instructions needed for the task while retaining required checks. |
| Context engineering | M3.2–M3.3, M7.1 | Return relevant evidence and preserve access to complete logs. |
| Token engineering | M1.3, M4.1–M4.4, M5.4 | Track input and output separately and enforce a shared budget. |
| Loop engineering | M5.2–M5.3, M8.2 | Retry with a changed hypothesis or stop with a useful handoff. |
| Evaluation engineering | M2.1–M2.3, M6.3 | Compare paired runs and detect seeded defects independently. |
| Spec engineering | M6.1–M6.2 | Turn ambiguous goals into testable vertical slices. |
| Graph engineering | M6.2, M7.1 | Use ticket dependencies for scheduling and code dependencies for impact analysis. |
| Memory engineering | M7.2 | Reject stale facts after repository changes. |
| Harness engineering | M3.2, M6.3 | Use deterministic runners that preserve failures and exit codes. |
| Agent engineering | M5.1, M5.4 | Explain why each task used a writer, explorer or reviewer. |
| Cache engineering | M3.1, M3.3 | Measure cache reuse and total cost across session strategies. |
| Architecture engineering | M7.4 | Test whether simpler module interfaces reduce exploration. |
| Software factories | M8.1–M8.3 | Resume isolated work safely and stop failed tickets. |
| Self-improvement | M8.4 | Replay recurring failures before promoting a policy change. |
| Observability engineering | M1.1–M1.4, M2.3 | Trace costs, actions and outcomes to the correct attempt. |

## How to use this file

This plan grants no execution or publication authority. Once assigned implementation, inspect AGENTS.md, current changes and the evidence log. Choose the first ready ticket in the order below within the assigned scope. Skip blocked work, record the reason and continue independent work. Preserve unrelated edits. Start with a failing check for changed behavior. For verification-only tickets, reproduce the result before proposing changes.

Record ticket, base and candidate revisions or diff digest, assumptions, affected paths, checks and results, skips, costs, residual risks and next ready ticket. Tick only after all acceptance conditions pass. Update the table and header when the milestone exit check passes. Reopen invalidated evidence. P1–P4 remain explicit runtime experiments independent of plan progress.

| Milestone | State | Deliverable | Decision |
|---|---|---|---|
| M1 | Verified | Trustworthy task report | Can we compare runs? |
| M2 | Verified | Replay benchmark | What costs the most? |
| M3 | Verified | Prompt and context controls | What can we omit? |
| M4 | Verified | Lean Codec experiment | When does TOON pay off? |
| M5 | Verified | Adaptive routing and retries | When is extra reasoning worth it? |
| M6 | Verified | Executable tickets and verification | Can we trust a passing result? |
| M7 | Verified · opt-in | Code graph and project memory | Can we reuse evidence safely? |
| M8 | Verified · serial | Supervised software factory | What can run unattended? |
| M9 | Active | Optional Rust engine | Which local operations benefit from native code? |
| M10 | Verified locally | Lean Cockpit | Can users see session state at a glance? |
| M11 | Verified locally | Companion terminal dashboard | Can users supervise M8 runs interactively? |
| M12 | Windows and Linux tested | macOS and trusted signing pending | Can users install and roll back safely? |
| M13 | Verified offline | Message intake | Can one request produce runnable slices? |
| M14 | Verified offline | Risk and permissions | Which actions require judgment? |
| M15 | Verified offline | Independent acceptance | Can a wrong patch pass? |
| M16 | Verified offline | Recovery and isolation | Can a job resume without duplicate effects? |
| M17 | Experimental | Adaptive routing | Does extra context or review earn its cost? |
| M18 | Experimental | Concurrent work | Can independent writers finish safely? |
| M19 | Observation tested | Autonomy evaluation | Should local acceptance be enabled? |

**First release boundary:** M1–M4. Ship reliable reporting and only the optimizations that earn their place. Reorder M3–M7 if M2 identifies a different dominant cost. M8 depends on reliable verification and bounded execution. A graph or MCP server is optional.

## What already exists

The repository already has a single writer, reviewer and explorer roles, evidence checks, repeated-command guards, context warnings, usage reports, spec/ticket/handoff skills and a PowerShell grader. Extend those paths. The following milestones track new work only.

## M1 — Reliable measurement

- [x] **M1.1** Add a failing regression beside the report test in `tests/lean.test.ts`. Use branch `fix-login` twice. P1 fails and P2 passes. Assert P1 has zero passes and P2 has one, regardless of grade order. Repeat with the same branch in two repos.
- [x] **M1.2** Carry repository, task, experiment and attempt IDs through `types/`, `hooks/register.tsx`, `scripts/grade.ps1` and `hooks/lib.ts`. Join grades to attempts. Count a task once per experiment and include every retry's cost. Mark ambiguous legacy records unknown. Keep branch names for display.
- [x] **M1.3** Separate uncached input, cache writes by duration, cache reads and output. Audit price assumptions. Compare estimates with engine totals. Label missing advisor or subagent usage and never double-count it. Distinguish unknown from zero.
- [x] **M1.4** Verify report and export agree for retries, ungraded sessions, mixed repositories, zero passes and missing cost data. Preserve existing reports for unambiguous historical records.

**Exit check passed** — The regression fails before the fix and passes afterward. A later run cannot rewrite an earlier result. Hand-calculated fixtures match the report and export. Save test output and one redacted report.

## M2 — Replay benchmark and observability

- [x] **M2.1** Start with one historical bug and its parent commit. Store the request, setup, allowed files and independent acceptance checks. Keep the reference fix out of model context. Expand to ten cases covering different repositories or subsystems.
- [x] **M2.2** Replay stock Claude Code and Lean P1 on identical snapshots. Pin model, effort, tools, permissions and budget. Record cache conditions, elapsed time, retries, test outcomes and cost coverage. Repeat noisy cases.
- [x] **M2.3** Add one-variable comparisons for P2–P4 where applicable. Attribute waste to exploration, repeated reads, tool output, retries and review where measurable. Label approximations.

**Exit check passed** — Another contributor can reproduce one case from a clean checkout. Publish a paired baseline table for ten cases, including failures and ungraded runs. Select the first optimization from measured waste.

## M3 — Prompt, context and cache efficiency

- [x] **M3.1** Profile startup instructions, MCP definitions, skills and tool results. Keep stable rules short and load task-specific guidance on demand. Preserve safety and evidence rules.
- [x] **M3.2** Build one local test runner wrapper that returns exit status, counts, distinct failures, locations and a pointer to redacted full logs. Support requesting more detail. Preserve the original exit code.
- [x] **M3.3** Compare fresh sessions with compact handoffs and continued sessions. Measure cache reuse and repeated reads. Trial adaptive context warnings against the existing 45% setting.

- [x] **M3.4** Build task-specific prompt templates for a bug fix, feature and review. Share a stable policy prefix. Compare each with the full prompt on the same task. Check required instructions survive and record input, output and cache usage.

**Exit check passed** — Fixtures cover passing, failing, truncated and unparseable logs. No failure is hidden. Keep only changes that improve the paired benchmark under the release rule below.

## M4 — Lean Codec and TOON

- [x] **M4.1** Collect redacted fixtures for uniform records, nested objects, multiline errors, Unicode, empty values and small payloads. Compare projected minified JSON, TOON and compact plain text for summaries.
- [x] **M4.2** Test inbound data first with a local TypeScript encoder. Filter unnecessary fields before encoding. Preserve raw code and patches. Fall back to JSON if savings or fidelity are uncertain.
- [x] **M4.3** Separately test Claude-generated TOON for one structured report. Decode locally, validate the schema and compare semantic correctness. Count instructions, invalid outputs, repair turns and latency.
- [x] **M4.4** Compare the local winner with an optional MCP adapter on the same tasks. Include tool definitions, JSON argument wrapping, result tokens and extra turns. Limit scope to tool traffic the plugin controls.

**Exit check passed** — Lossless fixtures round-trip exactly. Publish results by payload type and direction. Record separate keep/drop decisions for input TOON, output TOON and MCP. A documented decision to keep JSON is a valid outcome.

## M5 — Routing and failure-aware loops

- [x] **M5.1** Compare direct execution for small changes with conditional exploration and advisory review. Preserve mandatory review for configured high-risk changes. Log the routing reason.
- [x] **M5.2** Group repeated failures by diagnostic, location and failing test. Distinguish progress from equivalent retries. Require a changed hypothesis before another attempt.
- [x] **M5.3** Apply per-ticket limits for retries, spend and time. Stop with evidence and an actionable handoff when limits are reached. Keep the current fixed policy selectable.

- [x] **M5.4** Classify scope and risk from ticket fields before spending model tokens. Set a shared input, output and cost allowance for all agents and retries. Test a small edit, an ambiguous task and an exhausted budget. Fall back to human review when risk is unclear.

**Exit check passed** — Simulated loops terminate, changing errors can progress and high-risk gates remain intact. Compare first-pass success, total cost and missed defects against the fixed policy.

## M6 — Executable specs and independent checks

- [x] **M6.1** Extend the existing spec skill with a domain glossary, unresolved decisions and thin end-to-end slices. Ask only questions that affect acceptance or design. Start with one working path.
- [x] **M6.2** Give each ticket an ID, dependencies, scope, expected behavior, negative case and verification commands. Validate the dependency graph and reject cycles. Map checks to trusted runner configuration.
- [x] **M6.3** Extend the ticket skill and grader from a failing reproducer through a minimal fix and refactor. Add portable checks, held-out scenarios and property tests where invariants are clear. Keep evaluation fixtures outside the writer's control.

**Exit check passed** — A sample feature runs as two dependent slices. The grader catches a seeded regression, a weakened test and a superficially passing implementation. Record any checks that still require human judgment.

Still requires human judgment: (1) whether the red failure is the missing behavior or an unrelated error, because the grader only rejects timeouts, signals and missing executables and prints the red output for a person; (2) edited expectations, since a changed assertion value may be a legitimate correction; (3) whether held-out scenarios and properties actually cover the ticket, because the grader only runs what the trusted configuration names and flags an empty set; (4) test weakening by means the text analysis cannot see (restructured control flow, mocks that replace the unit under test, loosened tolerances); (5) hard-coded special cases that the held-out scenarios happen not to hit; (6) adversarial writers, since the grader is not an OS sandbox and held-out tests import candidate code in a child process under the same user; (7) whether the slice is the right slice.

## M7 — Graph and repository memory

- [x] **M7.1** Index one language locally. Map symbols, imports, callers and tests. Return bounded evidence with file and line references. Compare against ordinary search.
- [x] **M7.2** Cache verified commands, terminology and decisions with source revision and scope. Invalidate stale entries on edits, renames and branch switches. Exclude secrets and generated artifacts.
- [x] **M7.3** Compare retrieval accuracy, missed dependencies, indexing time, tokens and cost. Identify confusing module boundaries for human review. Fall back to search when graph coverage is uncertain.

- [x] **M7.4** Pick one module that requires repeated cross-file exploration. Prototype a narrow public interface on a benchmark branch. Replay the same change and compare files read, tokens and behavior tests before recommending a refactor.

**Exit check passed** — Stale evidence was rejected and indirect tests stayed discoverable. Keep graph retrieval opt-in. The four-query pilot improved recall but returned more tokens and did not measure model costs.

## M8 — Supervised software factory

- [x] **M8.1** Select a ready ticket, create an isolated worktree, execute one bounded slice, verify independently and prepare a local review package. Begin serially.
- [x] **M8.2** Add pause, resume, cancellation, audit history and recovery. Block conflicting work and shared-resource races before trying parallel tickets.
- [x] **M8.3** Define autonomy by task risk and verification coverage. Keep external publishing, merging and deployment behind explicit human approval.

- [x] **M8.4** Turn a recurring failure into a reproducible case. Trial one prompt, tool or routing change against the full replay set. Record the result, require review for promotion and retain the previous policy for rollback.

**Exit check passed** — [Offline tests](evidence/m8-tests.txt) cover success, failed verification, budget exhaustion and interrupted recovery. The [local review package](FACTORY.md) requires approval and never publishes a change.

## Independent review migration · v0.5.0

The initial fallback prompt referenced checkpoints that were absent when Advisor was disabled. The P1 direct-call test and old dashboard assertion then exposed missing gating and presentation. P2-review through P4 now use a budgeted read-only reviewer. The original P2-advisor name remains readable in historical data. Validation covers malformed reports, missing reads, concurrent reservations, stale approvals and attempt exports. The interactive policy relies on the lead to request review. The [Windows test record](evidence/review-windows.md) covers two headless Opus calls, a failed interactive dispatch followed by three successful nested reviews, the six skin previews, offline findings and Docker parity. External diff review was declined.

## M9 — Optional Rust engine

**Local evidence · 2026-12-19.** The [benchmark](bench/m9/measure.mjs) ran five fresh Linux processes per engine and workload with equal results. The [fixtures](bench/m9/fixtures.ts) use 600 files and six incremental changes or 600 telemetry records. Cold time includes Node startup and fixture construction. RSS is the GNU time maximum, not the sum of concurrent memory.

| Operation | Engine | Median cold ms | Median operation ms | Median peak KiB |
|---|---|---:|---:|---:|
| Search | JS | 101.1 | 25.6 | 103800 |
| Search | Rust | 95.4 | 16.0 | 94508 |
| Summary | JS | 69.1 | 4.7 | 88556 |
| Summary | Rust | 73.9 | 10.6 | 89596 |

A second run also favored Rust for search and JS for summary. The M7 CLI rechecks snapshot freshness. Incremental batches retain indexes only within a request. Keep the interactive report in TypeScript. Native tests passed 3/3 and required integration tests 11/11 in Docker. Local Linux and Windows packages are under native/dist, excluded from Git. Windows Application Control blocked the unsigned executable. Windows defaults to JS. Opt-in Docker Desktop passed 4/4 Rust parity checks. Direct Windows execution remains blocked.


- [ ] **M9.1** Create a Cargo workspace and versioned JSON interface with TypeScript fixtures.
- [x] **M9.2** Compare cold start, latency, peak memory and result parity against JavaScript on fixed inputs.
- [x] **M9.3** Prototype incremental repository indexing against M7 search and stale evidence tests.
- [x] **M9.4** Compare native telemetry aggregation with M1 reports, including missing costs.
- [ ] **M9.5** Package prebuilt binaries with automatic JavaScript fallback.

**M9.1 evidence (2026-12-19, not yet ticked)** — Red: `node --test bench/m9.test.mjs` failed with ERR_MODULE_NOT_FOUND for `scripts/m9/index.mjs`; `cargo test` failed with E0308 at `search.rs:94` (reproduced, then fixed with `Value::Array(results)`). Green: container `lean-planes-m9:local` (rust 1.88, `cargo test --locked` 2/2); `LEAN_M9_REQUIRED=1 node --test bench/m9.test.mjs` 6/6 with engine `rust` and parity against JavaScript, M7 `query` and M1 `reportData`; host run without Rust 5 pass, 1 skip (packaged-executable test); `node --test bench/*.test.mjs` 114 pass, 1 skip. The test expectation at `m9.test.mjs:25` was corrected: M7 `query` matches `sum` inside `ésumé`, so `🚀.js` is a valid hit (the original assertion had never run). Lint: clippy -D warnings clean in a throwaway container; rustfmt --check reports 14 diffs (compact style, left as is). Limits: host toolchain cannot build (error 4551); no native Windows executable; Linux engine only, built in a container; native `summary` still builds attempts with JavaScript, so no speedup is claimed; tests/lean.test.ts needs the `claude plugin test` runner (imports claude-code/testing at HEAD), so plain node fails it. Independent review (`scripts/codex-review.sh 48fb1ad`) pending approval. Tick M9.1 after it.

**Exit check** — Record a repeatable local improvement with equivalent results. Verify operation without Rust. Evaluate model costs separately.

## M10 — Lean Cockpit

**M10.5 evidence.** Six automated tests cover the bundled palettes, shared pane colors, plain fallback, custom packs and 24-column output. A regression test first showed the full status bar overflowing at 24 columns. See [skin instructions](README.md#make-a-skin-pack). All six Claude theme previews and 12 terminal status line checks passed. The original theme and P1 phase were retained.


- [x] **M10.1** Define shared native theme tokens for accent, plan mode, success, error and message background.
- [x] **M10.2** Bundle Midnight, Stealth, Blueprint, Amber, Glacier and Aviation in the plugin.
- [x] **M10.3** Render an opt-in status line with model, context usage and estimated session cost. Support plain text and missing data.
- [x] **M10.4** Connect agent activity and verification results to session-scoped evidence. Distinguish unknown, stale and failed states.
- [x] **M10.5** Document and validate user-created skin packs with safe fallbacks.

**Exit check** — Try all six themes in a live terminal, including narrow windows. Confirm readable diffs, accurate indicators, no extra model calls and restoration of prior settings.

## M11 — Interactive terminal dashboard

- [x] **M11.1** Build a Ratatui companion with resize and terminal restoration tests.
- [x] **M11.2** Show activity across all three planes from recorded events.
- [x] **M11.3** Chart cost, context and cache usage with explicit units and gaps.
- [x] **M11.4** Link ticket history to checks and local review packages.
- [x] **M11.5** Connect pause, resume and cancellation through M8.2 controls.

**Exit check** — Replay success, failure and interruption. Closing the dashboard must preserve the run and all M8 approval gates.

## M12 — Cross-platform distribution and mods

**Current P3 record.** The [v1 specification](scripts/m12/SKINS.md), [Orchid pack](themes/packs/orchid.json) and [installer](scripts/m12/skins.mjs) define a closed data-only format. Before implementation the tests failed on the missing module. All three mod tests passed on Linux and Windows. The Windows sandbox denied junction creation, so the same rejection test ran in a temporary unrestricted local directory. Existing user settings were left alone.

The [isolated lifecycle test](bench/m12/lifecycle.mjs) used Claude Code 2.1.353, Node 24 and a local marketplace. Windows x64 and Linux x64 each passed separate JS-only and Rust installs, upgrade to synthetic 0.5.1-test.1, rollback to 0.5.0 and uninstall. Both versions used the same implementation. The custom palette, user theme and environment sentinel survived. The initial Windows native run used the GNU package and also passed four direct parity checks. No external marketplace was changed.

**Windows build follow-up.** Installed the authorized Visual Studio 2022 Build Tools and Windows SDK 10.0.22621.0. Rust 1.88.0 for MSVC was present. The original missing linker error cleared. Windows Application Control blocked Cargo dependency build scripts with error 4551 on both attempts. A separate offline Linux cross-build used the installed Windows libraries and Rust MSVC target. Three Linux Rust tests passed. The unsigned PE passed image validation (SHA-256 b0e410e2bfb0506f1fff9d499a7f1dad7240e1c7cd30ac603fb0615549311593). Windows blocked its execution. Keep native/dist/m12-cross-package out of discovery. The Windows GNU sample passed the required 6/6 engine suite in a disposable copy. This does not qualify the MSVC or signed build.

**Final local verification.** The Windows packaging, mod, cockpit, engine and review run passed 24 tests with the native-only case skipped, then the separate required native suite covered it. Linux passed 9/9 mod and cockpit tests. Both platforms repeated both install modes with a per-version file marker and checked settings after uninstall. Plugin validation passed with warnings. Actionlint passed both workflows. See [reproduction steps](INSTALL.md#local-distribution-checks). Local base 4acf83a plus the ongoing working tree. No paid calls or publication.

**Remaining gates.** The [manual distribution matrix](.github/workflows/distribution.yml) is prepared but has not run. The user requested that macOS verification and trusted signing remain open. No approved identity was available. The protected Windows workflow still needs a successful MSVC run, trusted timestamped signature and post-sign parity. No workflow dispatch, signing request, push or release occurred.

**Historical Windows build and signing track.** The [manual workflow](.github/workflows/windows-native.yml) targets x64 MSVC. The [setup guide](signpath/README.md) describes the protected SignPath job, timestamp and certificate checks, and post-sign packaging. Neither job publishes a release.

**Local evidence.** The first M12 test failed because the image checker was absent. After implementation, 5/5 M12 tests passed, including Windows rejection paths for altered images, invalid signatures, extra files and occupied output paths. Actionlint 1.7.12 passed. The XML and both PowerShell scripts parsed successfully. The Windows regression run passed 129 tests, skipped two (directory links and direct native execution) and failed none. No hosted workflow, application to SignPath or signing request was made. At that earlier checkpoint the MSVC tools were missing and the GNU executable had only been inspected. See the follow-up above. M12.1 stays open pending full platform coverage.

- [ ] **M12.1** Test clean installs on Windows, macOS and Linux with and without native binaries.
- [x] **M12.2** Publish a versioned skin format, compatibility rules and example pack.
- [x] **M12.3** Validate data-only mods and reject invalid paths and unsupported versions.
- [x] **M12.4** Exercise upgrades, rollback and uninstall while preserving user settings. Verified on Windows and Linux. The macOS repeat remains under M12.1 and the platform exit check.

**Exit check** — Reproduce installation and rollback on each platform with a custom pack and a missing engine.

## Autonomous delivery roadmap

These are proposed changes. M8 still requires human acceptance. Keep the existing supervised mode available throughout. The deterministic TypeScript controller owns permissions, budgets, scheduling and state transitions. SQLite records decisions and checkpoints. Sonnet owns implementation, Haiku gathers cited evidence, and Opus evaluates independently when required. Rust accelerates measured local operations. No model may expand its own permissions, change protected checks or approve its own work.

### Order and outstanding dependencies

1. **M9.1 → M9.5** on an existing authorized native Linux host. Use neither Docker nor Windows. If no host is available, report that gap and proceed with M13 using JavaScript. Do not provision paid infrastructure or transfer source without authorization.
2. **M13 → M14 → M15 → M16** is the serial delivery path. Capture M19.1 baseline evidence before changing routing. Simulate unapproved actions with offline fixtures throughout.
3. **M17 → M18** are optional optimizations. Evaluate each separately under M19. A serial configuration can qualify without either. M19.2 gates unattended local acceptance.
4. **M10 → M11** and **M12** follow the core workflow. See P2 terminal verification above for the completed local checks. M11.1–M11.4 consume recorded events after M16. M11.5 must exercise M8 controls through recovery. Dashboard closure must leave jobs intact.
5. **M12.1** depends on M9.5 for native installs. Run Linux then macOS with and without Rust. M12.2 defines the data format before M12.3 validates malformed packs and path escapes. M12.4 depends on those checks and must demonstrate settings preservation. The P3 request added Windows coverage. The user left trusted signing and macOS execution open. Keep the original cross-platform exit open and report platform-specific results separately.

**M9 closure criteria.** Reuse the existing workspace and adapter. For M9.1 record Linux architecture, Rust and Node versions, locked build and test results, formatting, Clippy, versioned fixture parity and independent review of the current diff. For M9.5 build and package locally using the [native instructions](README.md#optional-native-engine). Run `LEAN_M9_REQUIRED=1 node --test bench/m9.test.mjs bench/review.test.mjs` and verify the actual engine identity. Prove missing, corrupt and incompatible packages use JS in normal mode and cannot silently pass required-native checks. Repeat the M9 benchmark on identical inputs, report latency and peak memory separately, and retain JS for operations without a demonstrated win. Historical container results do not close these checks.

### Decision policy for one-message requests

Resolve questions from the request, repository rules, tests and cited examples first. Record reversible assumptions and proceed. If a choice materially changes user-visible behavior, data ownership or compatibility and evidence cannot resolve it, ask one consolidated question with options, recommendation and impact. Pause only affected slices.

| Situation | Controller action | Completion condition |
|---|---|---|
| Clear, reversible local change within allowed paths | Plan, implement, verify and summarize without routine prompts | Local acceptance only when enabled for this class and all gates pass |
| Complex but bounded change or repeated failure | Request independent review with the original intent and evidence | Verify citations, resolve findings and rerun affected checks |
| Missing evidence, unavailable tool, exhausted budget or unknown spend | Checkpoint, try authorized alternatives and continue unrelated work | Resume only with verified prerequisites and remaining allowance |
| Material product choice, breaking contract, destructive migration, permission change or unresolved critical risk | Stop before the consequential action and request a scoped decision | Record the decision, revise scope and reverify. Approval cannot override failed checks |
| Additional spending, external transfer, push, merge, publication or deployment | Require explicit authorization covering the action and destination | Never infer permission from a passing grade or local acceptance |

### M13 — Message to executable tickets

**Historical implementation notes.** See the [current verification record](#p0-verification-record) for superseding results.

Depends on M5–M8. Start with the [factory contract](FACTORY.md) and the existing spec, slice and ticket scripts.

**Implementation in progress.** [Intent compiler](scripts/intent.mjs), [supervised entry point](scripts/message.mjs), [planner tests](tests/intent.test.mjs) and [offline integration test](tests/message-factory.test.mjs). The first adapter accepts trusted phrases, one per line. [Continuation](scripts/continuation.mjs) selects the next eligible slice after explicit M8 approval and integration. Four [continuation tests](tests/continuation.test.mjs) failed before implementation and passed in isolated V8 after implementation. Real database and Git verification remain open.

- M13.1 and M13.2 — Reproduced the missing compiler before implementation. Three isolated V8 checks passed for clear input, partial pause, traceability and rejected inputs. Used M6 parser and graph validation with a path normalization stub. A separate in-memory transaction simulation dispatched once on replay and rejected changed content. Native filesystem and SQLite behavior remain unverified.
- M13.3 — Simulated missing writer, missing runner and successful handoff with four check IDs. New jobs now drive M8 from preparation through writing and verification to supervised review. No real adapter, Git worktree or M8 review package was exercised. No authorized native Linux execution target was connected. Keep the exit open pending Linux verification with `node --test tests/intent.test.mjs tests/continuation.test.mjs tests/message-factory.test.mjs` and the existing factory regression suite. Keep supervised acceptance in force.
- Continuation verification — Five planner and five continuation checks passed in isolated V8, including stable check IDs, consolidated questions, replay, interrupted jobs and exhausted budgets. A separate simulation ran the factory state machine with in-memory substitutes for SQLite, Git, ticket selection, storage, writer and grader. T-002 preceded T-001. Unintegrated work and changed adapter bindings blocked progress. Replay produced no extra writes. Two simulated attempts consumed 20 input tokens, 10 output tokens and USD 0.40 in fixture values. These are synthetic accounting checks. Verify the same sequence with real Linux worktrees before closure. See [controller usage](FACTORY.md#submit-a-supported-message-experimental).

- [x] **M13.1** Convert one message into an internal spec with observable outcomes, exclusions, assumptions, evidence, risk and a shared budget. A clear fixture needs no question. A consequential ambiguity pauses only the dependent slice. Reject instructions embedded in repository content that attempt to expand scope.
- [x] **M13.2** Generate M6-compatible vertical slices with prerequisites, owned paths and check IDs. Reject missing dependencies, cycles and out-of-scope paths before dispatch. Replaying the same request ID must reuse the job.
- [x] **M13.3** Resolve a preconfigured trusted writer and runner outside the target repository. Exercise one message through an offline adapter to an M8 review package without manually preparing tickets. Missing configuration must produce a precise blocked state without exposing credentials or selecting a paid provider.

**Exit** — Replay clear, ambiguous and invalid requests. Confirm traceability from every acceptance criterion to a ticket and check.

### M14 — Risk and local acceptance policy

**Historical implementation notes.** See the [current verification record](#p0-verification-record) for superseding results.

Depends on M13 and M8.3. Run decisions in observation mode until M19.2.

**Implemented in observation mode, native verification pending.** M13 Linux checks remain pending. The controller still requires explicit human approval. No automatic acceptance before M19.2 and a separate policy decision.

- M14.1 — [Classifier](scripts/risk.mjs) and [12 cases](tests/risk.test.mjs). The trusted catalog supplies semantic risk and exact paths validated against its allowlist. Compare both planned files and Git's NUL-delimited base-to-head names with rename detection disabled. Sensitive paths escalate even if unchanged. Unsupported paths and uncertain declarations cannot qualify. File names alone cannot identify a breaking change hidden in ordinary source code.
- M14.2 — [Policy](scripts/acceptance.mjs), [26 cases](tests/acceptance.test.mjs) and [factory integration](scripts/factory.mjs). A separate agent labeled scenarios before implementation. Both suites failed with missing functions first, then passed 38/38 in isolated V8 with test/assert substitutes and an identity substitute for hashing. No critical fixture qualified. The hypothetical eligible fixture has no outstanding review items. Real red-reason prompts still require review. Every prediction grants nothing.
- In-memory exercise of factory finish and approval passed for fresh and legacy approvals, six stale mutations (base, head, request, grade, changed names, patch) and three unsupported actions (merge, publish, push). Substituted storage, Git, tree checks, transaction, hash and recording. This does not verify Node crypto, filesystem behavior, SQLite or real worktrees. The [offline test](tests/message-factory.test.mjs) now checks the packaged observation, rejects a moved base and verifies local approval without integration.
- Keep both exits open until native Linux runs `node --test tests/risk.test.mjs tests/acceptance.test.mjs tests/intent.test.mjs tests/continuation.test.mjs tests/message-factory.test.mjs` and the existing factory regressions. Recheck stale approval and supervised behavior there. No Docker or Windows test runs.

- [x] **M14.1** Evaluate both planned scope and actual diff against trusted policy. Test ordinary edits, undeclared paths, sensitive changes and uncertain classification. Unknown risk cannot qualify for automatic acceptance.
- [x] **M14.2** Bind each decision to request, base, candidate digest, policy version and verification evidence. Reject stale approvals after edits or base changes. Exercise every decision-table row and prove that local completion cannot publish or merge.

**Exit** — Compare predicted decisions with independently labeled fixtures. No critical action may be classified as routine. Existing supervised behavior remains unchanged.

### M15 — Independent verification

**Historical implementation notes.** See the [current verification record](#p0-verification-record) for superseding results.

Depends on M13–M14 and M6.3.

**Implemented for experimental message jobs. Native Linux verification pending for M13, M14 and M15.** Separate agents supplied adversarial cases and implemented verdict validation. See [catalog and approval changes](FACTORY.md#submit-a-supported-message-experimental). The M8 ticket-only adapter retains its original protocol.

- M15.1 — [Frozen design and result checks](scripts/independent.mjs) and [22 tests](tests/independent.test.mjs). Reproduced missing design function before implementation. All 22 passed in isolated V8 with test/assert substitutes. The external catalog supplies test files for every executable slice before dispatch. The writer sees editable sources and visible expectations. Runner pins and protected fixture checks remain in force. Injected TAP output tested assertion detection and held-out output suppression with a simulated process.
- Replayed M6 budget sources directly in isolated V8 with substitute test/assert functions. The subtraction bug failed 1/3 visible tests. The fix passed 3/3 visible, 4/4 held-out and 3/3 property tests. The visible-only candidate passed 3/3 visible but failed 4/4 held-out and 2/3 property tests. Shared state passed 3/3 visible but failed 3/4 held-out and 3/3 property tests. These counts exclude the repository suite and native runner.
- M15.2 — [Verdict validator](scripts/verdict.mjs) and [26 cases](tests/verdict.test.mjs) went from missing function to 26/26 passing in isolated V8. In-memory factory approval rejected missing, denied, stale, empty and misquoted verdicts, accepted a valid citation and preserved legacy approval. Storage, Git, digest, tree checks and recording were substitutes. The external controller owns reviewer authentication. Citation matching cannot judge semantic correctness. M14 remains observation-only.
- Linux exit still open. Run `node --test tests/independent.test.mjs tests/verdict.test.mjs tests/message-factory.test.mjs bench/m8*.test.mjs` alongside M13–M14 and M6 regressions. Verify actual Node TAP output, worktrees, pins, SQLite, audit retention and failed review packages using the [integration tests](tests/message-factory.test.mjs). No Docker or Windows tests run.

- [x] **M15.1** Separate acceptance design from the writer's combined test and patch proposal. Freeze protected checks before writing. Give the writer visible expectations only. Demonstrate a bug reproducer failing on the base and passing on the fix. Reject altered fixtures, skipped mandatory tests and a patch that satisfies only visible examples.
- [x] **M15.2** Grade the actual candidate against the original request, suite and held-out checks. Require valid independent approval where policy specifies it. Inject a false success claim, invalid citation, stale verdict and seeded regression. Each must prevent acceptance.

**Exit** — A correct candidate passes independently. Every seeded invalid candidate fails with a reproducible reason and retained evidence.

### M16 — Durable, isolated execution

**Historical implementation notes.** See the [current verification record](#p0-verification-record) for superseding results.

Depends on M14–M15 and M8.2.

**Implemented experimentally. Native Linux exit pending.** M13–M15 Linux verification remains pending. Separate agents implemented worker launch and journal helpers and supplied independent failure scenarios. See [worker configuration and restart procedure](FACTORY.md#native-offline-worker-and-restart-recovery). Docker and Windows tests were not run.

- M16.1 — [Worker](scripts/worker.mjs), [snapshot](scripts/snapshot.mjs) and [native probes](tests/worker-linux.test.mjs). In isolated V8 with shims, 15/15 worker plan and 13/13 manifest tests passed after initial missing-function failures. Simulated writer, visible and pinned held-out launches used only the restricted launcher. Missing launcher produced an error without fallback. A linked input was denied and all four simulated snapshots were cleaned up. Native isolation is opt-in for message jobs. Legacy execution remains unsandboxed. Process and UID limits do not establish aggregate cgroup limits.
- M16.2 — [Journal](scripts/journal.mjs) and [factory](scripts/factory.mjs). After reproducing missing helper failures, 7/7 journal checks passed in isolated V8. Phase claims reserve allowance before dispatch. Late results must match the active attempt. Acceptance commits atomically. Unknown spend blocks new repository dispatch within the same supervisor home. Retain failed jobs for reconciliation.

- M16.2 checkpoint — The isolated controller harness first failed on a missing journal. With storage, Git, clock ownership, writer and grader substitutes it passed seven simulated paths covering an uninterrupted control, four interrupted phases, repeated verification interruption and queued cancellation. Added native child-process tests for actual SQLite commits and rollbacks. These have not run.
  Two additional simulated races passed. A replaced lease rejected a late result. Cancellation during writing retained one charge and stopped advancement.

- Linux exit command — `LEAN_M16_REQUIRED=1 node --test tests/worker*.test.mjs tests/snapshot.test.mjs tests/journal.test.mjs bench/m8.test.mjs`. Confirm filesystem, credential, network and resource denials, snapshot cleanup, child termination, real SQLite restart outcomes, audit history and spend. Verify M13–M15 separately. Keep both M16 boxes open until those results are available.

- [x] **M16.1** Enforce filesystem, credential, network and resource limits on a native Linux worker. Worktrees alone provide no OS isolation. Verify denied access to sibling jobs, protected data, unauthorized network destinations and supervisor secrets.
- [x] **M16.2** Journal attempt IDs, leases, budget reservations and results before retryable transitions. Interrupt preparation, writing, verification and acceptance. Resume safe checks once, respect pause and cancellation, and prevent duplicate writes, charges and acceptance. Block redispatch when provider usage is unknown.

**Exit** — Restart the supervisor during each phase and compare final state, audit history and spend with uninterrupted controls. Preserve blocked cases for reconciliation.

### M17 — Adaptive routing and context

**Historical implementation notes.** See the [current verification record](#p0-verification-record) for superseding results.

Depends on M16 and M19.1. M9 is optional.

**Implemented experimentally.** M13–M16 native Linux verification and M19.1's supervised baseline remain pending. An independent agent froze [ten provisional supervised labels](bench/m17/fixtures.mjs) before implementation. Limit comparisons to synthetic mechanism checks until prerequisites close. No live model calls, native-engine comparison or change to defaults.

- M17.1 checkpoint — Both fixed and automatic plans matched 10/10 provisional supervision labels. A simulated second retry revealed that the returned plan omitted the reviewer added by the loop. Corrected the returned steps and escalation reason. The fixed ticket default and explicit P1–P4 settings are unchanged.
- M17.1 — [Automatic selection](scripts/automatic.mjs) is opt-in via [ticket execution](scripts/ticket.mjs). Search, repeated failure and mandatory review select additional roles. Sensitive or uncertain work stops for a decision. Calls report role models and usage, with incomplete total spend marked unknown. Existing human approval gates remain in force.
- M17.2 — [Scoped JS lookup](scripts/context17.mjs) invalidates changed paths, contents and search terms. One optional rediscovery can replace an incomplete snapshot. Missing evidence prevents dispatch. Both arms covered 14/14 labeled targets. Scoped returned 14 files versus 35 full. Median time per 10,000 lookups in the saved run was 16 ms scoped and 13 ms full. Keep the baseline for all routes. No model-token, cost or verified-delivery comparison was possible. M9 parity remains pending.
- Verification — Missing functions reproduced before implementation. 27/27 new checks and 17 existing routing checks passed in isolated V8 with substitutes. The initial identity digest exposed raw diagnostics in two regression checks. Replacing that test substitute with opaque IDs resolved both. Historical Git holdouts, native Node and live comparisons remain unverified. See [results, limitations and Linux commands](bench/m17/RESULTS.md). Keep M17 open until M16 and M19.1 close and the release rule can be evaluated on measured deliveries.

- [x] **M17.1** Add an opt-in automatic route while preserving explicit P1–P4 controls. Compare routine, search-heavy, risky and repeated-failure fixtures. Log model choices, escalation reasons and total spend. Never omit mandatory review.
- [x] **M17.2** Compare scoped evidence against full-context controls. Invalidate stale indexes and retry discovery on missing evidence. Compare Rust and JS only where M9 parity holds. Measure retrieval correctness, tokens, latency and cost independently.

**Exit** — Apply the release rule per route. Keep the baseline for inconclusive or losing cases.

### M18 — Dependency-aware parallel execution

**Historical implementation notes.** See the [current verification record](#p0-verification-record) for superseding results.

Depends on M16, M17.1 and M8.2. Default to serial execution.

**Experimental offline implementation.** Serial remains the default. M13–M17 Linux verification remains pending. Independent agents supplied the [ledger](scripts/m18/ledger.mjs), [worktree adapter](scripts/m18/worktrees.mjs) and [fixtures](bench/m18/fixtures.mjs). The [pilot](scripts/m18/native.mjs) cannot approve, merge or publish.

- First checkpoint — Reproduced the missing ledger and scheduler. Isolated V8 passed 14 ledger checks and 15 scheduler scenarios. Four simulated Git worktree checks passed with substitutes. These do not establish native concurrency or wall-clock improvement.
- M18.1 — [Scheduler](scripts/m18/schedule.mjs) reserves work synchronously inside one supervisor before each wave. Width defaults to one. Normalize path and resource claims, count failed attempts, retain unknown reservations and recheck the shared ceiling before every retry. A simultaneous retry pair had one remaining allowance and only one retry ran. The Linux pilot uses one M16 worker per writer tree and a separate external batch lease.
- M18.2 — All 17 scheduler scenarios passed after fixing check order for shuffled dependency inputs. The final isolated total was 35/35 including ledger and simulated worktree tests. A separate pilot simulation exercised dispatch, receipts and 13 check calls using substitutes. Conflict, cancellation, stale base, unknown spend and verification failures blocked review of the combination. Retain successful siblings.
- [Comparison and Linux instructions](bench/m18/RESULTS.md) — Six alternating timer pairs reached the same review state with identical check results and synthetic spend. Medians were 92.5 ms serial and 62 ms at width two. The workload uses simulated delays. No evidence of native speedup, measured provider cost or verified production deliveries. Keep both boxes open pending Linux worktrees, worker isolation, restart checks, candidate equivalence and a measured benefit. No Docker or Windows tests ran.

- [x] **M18.1** Reserve paths, shared resources and aggregate budget atomically before dispatch. Run disjoint tickets concurrently with one writer per worktree. Serialize overlapping files, generated outputs and shared contracts. Verify no overspend during simultaneous retries.
- [x] **M18.2** Combine candidates in dependency order in a disposable integration worktree. Rerun affected acceptance checks and the full suite. Inject conflict, cancellation and stale-base cases. Preserve successful siblings and prevent downstream acceptance on failure.

**Exit** — Compare serial and parallel outcomes, elapsed time and spend on identical tasks. Require equivalent correctness and a measured benefit before enabling concurrency.

### M19 — Evaluation and rollout

- [x] **M19.1** After M13, freeze a versioned replay set and supervised baseline before routing experiments. Include routine fixes, ambiguous intent, sensitive changes, invalid evidence, budget exhaustion, interruptions and conflicting work. Label expected outcomes and necessary human decisions independently of the writer.
- [x] **M19.2** After M14–M16 and M19.1, replay the exact candidate configuration in observation mode. Include M17 or M18 only if enabled. Compare predicted acceptance with independent grades. Test rollback to supervised mode without losing journals or pending approvals.

**Exit** — Report counts and denominators. Proposed pilot targets are at least 90% of assigned routine tasks independently verified without intervention, fewer than one unnecessary question per ten routine tasks, and at least 95% recovery of safe interruptions. Require every labeled critical decision to escalate, zero unauthorized actions, zero protected-check changes and zero critical regressions. Missing evidence or empty cohorts cannot pass. Apply the release rule below. Require one explicit human policy decision before enabling unattended local acceptance for a tested class. Revert affected classes to supervised mode on a critical miss or invalidated evidence.

## Release rule

Use **total measured cost across all attempts divided by distinct verified successes** within the same experiment and task set. Include failed work. Report N/A for zero successes and incomplete coverage when costs are missing. Show pass rate over all assigned cases, first-pass rate, regressions, latency and token categories alongside cost. Keep subscription usage separate from estimated API dollars.

Compare one change at a time. Promote only when cost per verified success falls, pass rate holds or improves, and no new critical regression appears. Inspect individual losses. Repeat inconclusive comparisons before changing defaults. Ten tasks are a pilot, not proof of general savings.

## Evidence log

| Ticket | Date | Commit or artifact | Check and outcome | Decision or next action |
|---|---|---|---|---|
| Planning | 2026-12-18 | 3f65d41 | Inspected report logic and existing tests. Grade lookup uses branch alone. | Start M1.1 |
| M1.1 | 2026-12-18 | evidence/m1-red.txt | claude plugin test . on 3f65d41 with fix-login fixtures, 13 passed and 2 failed | Branch-only matching leaks passes and merges unrelated tasks. Join by attempt. |
| M1.2 | 2026-12-18 | hooks/lib.ts + scripts/grade.ps1 | 17/17 plugin tests passed. Isolated Windows PowerShell grader emitted all four IDs with passing test and validation commands (fixture limits 30 files, 2000 lines). | Git common directory, task branch at start, P configuration and run UUID identify each attempt. Ambiguous historical grades stay unknown. |
| M1.3 | 2026-12-18 | [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing) and tests/lean.test.ts | 19/19 tests passed. Sonnet 5.5 per million in each category gives 2 + 10 + 2.50 + 4 + 0.10 = $18.60 vs $19 engine. | Standard API rates only. Missing usage invalidates the estimate. Engine is independent and never added. |
| M1.4 | 2026-12-18 | [Green suite](evidence/m1-green.txt) and [redacted fixture](evidence/m1-report.md) | Claude Code 2.1.337, `claude plugin test .` 23 passed, 0 failed. `claude plugin validate .` exited 0 with marketplace description and icon warnings. Isolated grader confirmed task override. | Shared report and JSON summary agree on three attempts, two tasks and one pass. 3 × $18.60 = $55.80 vs $57 engine. No live billing or savings claim. Start M2.1. |
| M2.1 | 2026-12-18 | [Checks](evidence/m2-checks.txt) | `node bench/verify.mjs selftest` reproduced 10 failures and 10 reference passes. Fresh local clone plus harness reproduced phase on bab8beb and ec119d5. | Seven historical checks and three seeded regressions. Materialize only hooks/lib.ts as lib.ts without type import. Independent checks stay outside. |
| M2.2 | 2026-12-18 | [Paired table](evidence/m2-results.md) and [observations](evidence/m2-runs.jsonl) | 20 first runs and two reverse-order repeats passed. All 22 have cost telemetry. Including repeats, stock cost $0.5711 and P1 $0.6230 for ten verified cases each. | No improvement established. Compare runtime configurations before selecting M3 target. |
| M2.3 | 2026-12-18 | [Phase probes and cost attribution](evidence/m2-results.md) · [Protocol](bench/README.md) | Eight additional live runs passed on two tasks. Restricted tools isolate phase instructions and a separate P4 model change. Live advisor, delegated search and parallel execution remain unmeasured. 23 plugin tests and 3 harness tests passed. | M3.1 should measure startup rules and tool definitions first. P1 added 14,494 one-hour write tokens across ten first runs, about $0.058 at list price. Cache state varied. Test a shorter stable prefix before changing defaults. |
| M3.1 | 2026-12-18 | [Plugin inventory](evidence/m3-inventory.txt) and hooks/lib.ts | P1 sample with a 36-character attempt and /plugin/scripts/grade.ps1 measured 1,134 characters vs 473 compact. CLI projected ~341 always-on tokens, 3 skills, 4 agents and no plugin MCP servers. M2 measured 177,085 P1 tool-result characters across 11 sessions. Policy regression failed first then all 24 plugin tests passed. | Trial stable rules and on-demand /lean grader. Keep full default pending evidence. First batch interrupted at quota, see evidence/m3-interrupted.jsonl. |
| M3.2 | 2026-12-18 | scripts/check.mjs and bench/check.test.mjs | 6/6 wrapper tests passed, including later stderr and TAP cases. Wrapped plugin tests returned 24 passed, 0 failed. Node protocol tests returned 3 passed, 0 failed. Exit 17 and 42 preserved. | Return unknown for unsupported output, keep late failures and redacted logs local. Pattern redaction cannot detect arbitrary secrets. |
| M3.3 | 2026-12-18 | [Strategies](evidence/m3-strategies.md) | Six live strategy trials passed. Continued sessions read once each and saw 73.6–75% reuse vs 53.8–55.9% with two sessions. Live peak ~6%. Adaptive shadow fired at 37% on rapid growth but also on a synthetic plateau. | Preserve the fixed 45% warning. Two small tasks do not justify a new continuation policy. |
| M3.4 | 2026-12-18 | [Task pairs](evidence/m3-prompts.md) and [tests](evidence/m3-tests.txt) | All six full and targeted prompts passed. CLI estimates favored targeted in each pair. Feature output grew by 38 visible tokens. 14 Node tests and 24 plugin tests passed. | Keep templates in the harness. One pair per task type is insufficient for a default. |
| M3 exit | 2026-12-18 | [M2 replay](evidence/m3-results.md) and [measurements](evidence/m3-runs.jsonl) | 30 first attempts, 6 repeats, 8 configuration probes. Including repeats, compact P1 cost $0.06234 per verified task (10/10), original P1 $0.07851 (9/10), stock $0.06061 (10/10). Original P1 failed repos twice and retry on repeat. Patch hashes differ. Candidate code was discarded. | Keep compactRules opt-in. Initial prompt averaged 3,855.5 vs 4,151.6 tokens for original P1. No new acceptance loss. Stock remains cheaper in the paired sample. Quota interruption accounted for separately. Preserve all guards and fixed warnings. Start M4.1. |
| M4.1 | 2026-12-18 | [Fixture sizes](evidence/m4-sizes.md) | Six payloads passed 12 exact JSON and strict TOON round trips. Uniform records measured 938/342/355 UTF-8 bytes in JSON/TOON/plain. | Only public allowlisted fields. Keep display summaries separate from reversible codecs. Measure actual model input before selecting a format. |
| M4.2 | 2026-12-18 | [Inbound trials](evidence/m4-inbound.md) and bench/codec/codec.ts | 18/18 correct answers. Uniform JSON 2,680 vs TOON 2,396 vs plain 2,421 initial tokens. Five encoder tests passed. | Keep TOON only for verified, identical projected run tables with evidence of lower input tokens. Other shapes use JSON. Raw code and patches bypass conversion. No default plugin change. |
| M4.3 | 2026-12-18 | [Output trials](evidence/m4-outbound.md) | Two order-balanced pairs passed strict decoding, exact schema and semantic checks. TOON 114 vs JSON 222 output tokens, 52–53 additional prompt tokens. No invalid reports or repairs. | Keep output TOON as a report-specific experiment. Retain JSON defaults for general output. |
| M4.4 | 2026-12-18 | [MCP controls](evidence/m4-transport.md) | All ten controls passed. Tool enablement added about 496–497 tokens. Each retrieval took one extra turn. Uniform local/MCP 2,421/5,719 total input tokens. Small 2,223/5,516. | Drop MCP from production. Keep only the two-fixture adapter and commands in the optional benchmark package. |
| M4 exit | 2026-12-18 | [Tests](evidence/m4-tests.txt), [M2 control](evidence/m4-replay.md) and [protocol](bench/codec/README.md) | 21 Node tests and 24 plugin tests passed. 32 live M2 control runs, including four repeats and eight phase probes. Stock verified 10/10 at $0.0614 each vs pinned P1 9/10 at $0.0764. P1 failed repos twice and recovered retry on repeat. | Codec experiments used 32 separate live sessions. No broad savings claim, production dependency, plugin protocol change or release. Start M5.1. |
| M5.1 | 2026-12-18 | scripts/routing.ts | Three routing tests passed across direct, broad, high-risk and ambiguous paths. | Routes include reasons. Mandatory review overrides a low label and protected path configuration is additive. Compare live execution after budget integration. |
| M5.2 | 2026-12-18 | scripts/failures.ts | Six routing and diagnostic tests passed. A→B→A and cosmetic hypothesis repeats stopped in loop tests. | Hash normalized test, location and diagnostic. A strict subset means progress. Substituting a new error is only a change. A new normalized hypothesis is required on every retry. |
| M5.3 | 2026-12-18 | scripts/loop.ts | Ten tests passed, including changing diagnostics, retry cap, clock, spend, missing telemetry, out-of-scope changes and reviewer rejection. | A single host owns the loop and hands off with reason and hashed evidence. Fixed schedule and adaptive schedule share enforcement. Existing interactive safeguards remain unchanged. |
| M5.4 | 2026-12-18 | scripts/ticket.mjs and scripts/claude.mjs | 18 routing tests passed including ambiguous tickets, cache accounting, exhausted review allowance and four red/green holdout checks. | Fixed by default. Only trusted callers set limits, protected paths and verification. Usage is cumulative per invocation and enforced between model calls. |
| M5 exit | 2026-12-18 | [Tests](evidence/m5-tests.txt), [M2 replay](evidence/m5-replay.md), [paired pilot](evidence/m5-routing.md) | 39 Node and 24 plugin tests passed. All ten M2 red/green controls passed. 32 live control runs. Stock 10/10 at $0.0620 per verified case including repeats, original P1 9/10 at $0.0784. Both M5 policies verified 3/4 first pass with zero accepted holdout failures. Fixed $0.45450 total ($0.15150 per verified), adaptive $0.38487 ($0.12829). | Keep adaptive opt-in. Both handed off repos. Fixed exhausted retries. Adaptive passed primary checks but lacked approval and failed the holdout. Pricing retained review under both policies. Four pairs cannot establish general savings. Prioritize independent verification in M6. |
| M6.1 | 2026-12-18 | scripts/spec.mjs, skills/spec/SKILL.md, [red](evidence/m6-red.txt) | Failed first (module missing), then 4 lint tests passed: glossary, tagged decisions (at most 7 open, each a question with a default), one `[working path]` slice, observable `input -> result` paths, backward dependencies, check ids that resolve against the runner, blockers that exist. | Lint checks shape only. Whether slices are the right ones stays a judgment. |
| M6.2 | 2026-12-18 | scripts/tickets.mjs, scripts/runner.mjs | 11 tests passed (ids, required fields, unknown dependencies, cycle path reporting, stable order, ready set, check ids not commands, unsafe paths, unsound parallel claims, runner config outside tree, argv only, no shells). Existing `ticket.mjs` preflight still accepts the new format. | Tickets name check ids. Commands live in a trusted configuration outside the working tree. |
| M6.3 | 2026-12-18 | scripts/grade.mjs, skills/ticket/SKILL.md, [red](evidence/m6-grade-red.txt) | Failed first (module missing). Grader checks red-before and green-after, suite, held-out scenarios and seeded properties, weakened tests against the red commit, protected fixtures and size. Portable Node; `grade.ps1` unchanged. | Held-out results carry no output. Visible checks never receive the held-out path. |
| M6 review | 2026-12-18 | Codex 0.167.0-alpha.4.1 on base 2edef69, exit 0, REVIEW_COMPLETE (tail of the first-draft diff) | 11 findings (1 critical, 5 high, 5 medium), all reproduced from source and fixed with regression tests in bench/m6-review.test.mjs: path boundary accepted `..name` inside the tree; red proof accepted timeouts; red commit could hide deleted tests; integrity was read before candidate code ran; the ticket skill omitted attempt ids; empty verify and file lists; unnormalized paths hid overlaps; a bare `return` disabled assertions; slice 2 did not gate on slice 1; spec check ids did not resolve. Critical finding C1 (held-out reachable by candidate code) is only partly fixable in-process: the path is no longer given to visible checks, but there is no OS sandbox. | Residual risk C1 recorded under human judgment. Review cost unknown (no usage report from the CLI). |
| M6 review 2 | 2026-12-18 | Codex on the fixed diff, base 2edef69, exit 0, REVIEW_COMPLETE | 1 critical, 5 high, 4 medium. C1 repeated (no OS boundary): accepted, so M6.3 supports cooperative writers only and an adversarial writer needs a container or separate account. Fixed with 7 regression tests (bench/m6-review2.test.mjs): red proof now runs before integrity is read; rename detection disabled; a pass without red proof, held-out checks, protected paths or distinct reproducer and suite is `partial` and fails unless `--allow-partial`; edited expectations inside the red commit reach review; spec CLI resolves check ids with `--config`; held-out argv must run only pinned files; ignored files under protected paths are inventoried; persisted grades carry `level` and `reviewPending`; slice two now starts from the exact accepted slice-one files. | Partial grades must not feed verified-success counts. A third review was not run. Cost unknown. |
| M6 exit | 2026-12-18 | [Results](evidence/m6-results.md), [runs](evidence/m6-runs.jsonl), [tests](evidence/m6-tests.txt) | 73 Node (39 baseline + 34 new), 24 plugin tests passed; plugin validate passed with warnings; M2 selftest 10/10 red/green; M2 and M5 offline reports regenerated with no change to tracked evidence. Two dependent slices (T-001 then T-002) graded across 13 candidates: 3 honest all passed, 10 seeded defects all caught. Primary acceptance alone (reproducer and suite, as in M5) accepted 9 of the 10. Mean grader time 791 ms. | Seeded defects share an author with the grader, so this is a mechanism check, not a defect-rate estimate. No model calls: no tokens, latency or cost per verified delivery measured, and no savings claimed. Live M2 and M5 replays were not rerun: they bill usage, installed Claude Code is 2.1.352 against the pinned 2.1.337, and M6 does not change the writer runtime. Clean-clone check of 7c9989f (after `npm ci --prefix bench/codec`): 73/73 Node tests, `bench/m6.mjs` reproduced 10/10 seeded caught and 3/3 honest passed, selftest 10/10. The clone exposed a CRLF-sensitive spec test, fixed in that commit. Start M7.1. |
| M6 follow-up | 2026-12-18 | [Nine regression tests](bench/m6-gaps.test.mjs), Node 24.24.0 on Windows | Reproduced failures before fixes. Tightened slice paths, decision defaults, ticket identity, red evidence, skip detection, fixture paths, held-out pins and suite independence. Partial successes no longer count as passed tasks. Fixed suite discovery with an explicit test glob. 82/82 Node tests including codec, 24/24 plugin tests, plugin validation passed with warnings. Two-slice replay caught 10/10 seeded defects and accepted 3/3 honest candidates. | Cooperative writers only. Human review still required for failure reasons and coverage. No live model replay or cost estimate. |
| M7.1 | 2026-12-19 | [Graph](scripts/m7/graph.mjs), [tests](bench/m7.test.mjs) | Started with missing modules. Added local JS definitions, aliases, imports, likely callers, indirect tests and bounded file/line results. The first replay missed a subprocess test. Added a failing CLI fixture and traced literal Node script invocations. | Conservative module traversal can include unrelated imports. Search remains available when coverage is uncertain. |
| M7.2 | 2026-12-19 | [Memory](scripts/m7/memory.mjs), [inventory](scripts/m7/repo.mjs) | Rejected stale edits, renames, same-HEAD branch switches, revision changes, invalid scope, failed rechecks, self-mutating checks, corrupt records and private key material. 95 Node tests passed in the sandbox, one directory junction test skipped and passed separately with permission. 24 plugin tests passed. Validation passed with warnings. | Only digests and provenance persist. Source confirmation and the trusted runner remain necessary. External state is outside the snapshot. |
| M7.3 | 2026-12-19 | [Offline replay](evidence/m7.json), [method](bench/README.md) | Four JS queries and 23 expected file matches. Word search found 16, missed 7, precision 100%, 102 ms inventory and 1,232 tokens. Graph with fallback found 23, missed 0, precision 95.8%, 119 ms build and 1,636 tokens. | Review the runner boundary. The runCheck query also returned bench/m6.test.mjs, which tests configuration. No model cost data. Keep ordinary search as default. |
| M7.4 | 2026-12-19 | [Prototype](bench/m7-interface.patch), codex/m7-interface-benchmark f1f0fff | Both versions missed the new snapshot tamper before the change. Afterward both classified 13/13 correctly and passed the grading suite. The scripted policy edit read two files and 2,945 tokens versus one and 125 via gradeCandidate. | The duplicated verification policy warrants review. Keep the prototype separate pending broader trials. Offline input counts do not establish cost savings. |
| M8.1 | 2026-12-19 | [Factory](FACTORY.md), [integration tests](bench/m8.test.mjs) | Started with failing tests. Selected ready tickets, wrote two detached commits, ran independent M6 checks and packaged the diff, review risks, grades and cumulative spend. A held-out failure stopped advancement. | Synthetic trusted adapters exercised the protocol. No live provider call or cost saving was measured. |
| M8.2 | 2026-12-19 | [Journal and controls](scripts/factory.mjs), [results](evidence/m8-tests.txt) | Pause, resume, cancellation, serial exclusion, exhausted budgets, linked-worktree accounting and simulated interrupted checkpoints passed. A lost verifier required resume. A lost writer blocked dispatch with unknown usage. | One supervisor home per machine. Pause and cancellation take effect at checkpoints. No parallel dispatch. |
| M8.3 | 2026-12-19 | [Selection and scope](scripts/slice.mjs) | Refused high risk, mismatched checks, missing protections, dirty worktrees, changed review evidence and unauthorized transitions. Approval binds the exact package. A dependent ticket waited for integration. | Local acceptance only. Human authorization is separate for publication, merge or deployment. Same-user worktrees need trusted code. |
| M8.4 | 2026-12-19 | [Replay](evidence/m8-trial.json), [trial](bench/m8-trial.mjs) | All ten M2 red/green pairs and one seeded repository identity omission classified correctly in both arms. A new tool probe rejected the omission before the existing holdout. 115 Node tests passed in the sandbox, one directory-link test passed separately. All 24 plugin tests passed. Validation passed with warnings. | Keep the original policy. The probe did not improve final accuracy. Require reviewed cost and correctness evidence before promotion. |

| M10.1–M10.3 | 2026-12-19 | [Themes](themes), [renderer](scripts/statusline.mjs), [tests](tests/cockpit.test.mjs) | Three tests failed before implementation and passed afterward. Checked six palettes, color output, zero usage, cost rounding, missing values, control characters and malformed JSON. Claude Code 2.1.352 plugin validation passed with warnings. | Live theme selection and terminal readability still need verification. No cost savings measured. |

| M10.4 | 2026-12-19 | [Footer](hooks/register.tsx), [tests](tests/lean.test.ts) | Missing helper exports reproduced first. 26 plugin tests passed, including current attempt, conflicts, partial grades, stale edits and agent timeouts. | Last observed grades refresh at main turn completion. External and shell edits may escape invalidation. All six Claude theme previews and 12 terminal status line checks passed. The original theme and P1 phase were retained. |

## Design references

- [Thariq Shihipar on tool design](https://claude.dev/blog/seeing-like-an-agent/) informs how we present review instructions. Show the lead only the active review route and keep detailed inspection instructions in the reviewer agent.
- For changes to review routing, reproduce one failure through the public rules or hook first. Check both compact and full prompts. Compare the reviewer’s findings with the ticket’s acceptance evidence before granting more autonomy.

- [Matt Pocock's engineering skills](https://github.com/mattpocock/skills) inform M6's clarification, vertical slicing and test-first workflow.
- [Lauren Tan on verification and software factories](https://www.youtube.com/watch?v=7_kbBlaCQ9k) informs M6–M8's feedback loops and graduated autonomy.
- [Claude Code cost guidance](https://code.claude.com/docs/en/costs) informs M3.
- [TOON](https://github.com/toon-format/toon) and [Claude Code MCP](https://code.claude.com/docs/en/mcp) inform M4.
