# Live worktree comparison

Keep execution serial and supervised. All three configurations verified the same three files out of six. Two incorrect answers also passed model review. Independent checks caught both.

| Configuration | Files verified | Correct values | Calls | Wall seconds | Estimated API USD | USD per verified file |
|---|---:|---:|---:|---:|---:|---:|
| Fixed serial | 3/6 | 24/30 | 18 | 131.416 | 0.239571 | 0.079857 |
| Automatic serial | 3/6 | 25/30 | 6 | 32.398 | 0.054479 | 0.018160 |
| Automatic width two | 3/6 | 21/30 | 6 | 17.788 | 0.044389 | 0.014796 |

| Configuration | Uncached input | Cache writes | Cache reads | Output |
|---|---:|---:|---:|---:|
| Fixed serial | 36 | 48,386 | 17,265 | 8,302 |
| Automatic serial | 12 | 10,928 | 10,528 | 969 |
| Automatic width two | 12 | 8,005 | 13,451 | 1,100 |

The width-two run finished 45% sooner than automatic serial and lost four individual values. Shared caches, provider variability and three pairs limit inference. All calls together cost an estimated $0.338439 in API equivalents. Claude Pro subscription usage was not measured. There were no retries. Failed answers remain in costs and denominators.

## Method

Windows, Node 26.12.1, revision 7793996. Each ticket masked five literal expectations in one public Lean Planes test file. The order of the three configurations rotated by pair. All calls were tool-free. Fixed routing used Haiku hints, a Sonnet answer and Opus review. Automatic routing selected the writer alone. The parallel arm ran two independent requests in separate detached Git worktrees. Wall times include per-file checks and exclude worktree setup. The experiment measures parallel calls and file verification. It does not exercise concurrent production merges.

The controller compared all five typed values with the pinned file, required approval when routed and ran the original test suite for that file only after a complete match. No generated code ran. Context retrieval, journal and ledger passed in every arm. Routing, acceptance and route replay failed in every arm. Fixed review incorrectly approved the routing and replay answers. The automatic arms had no reviewer. In their receipts, approved means no review veto. A malformed array scores zero. The receipts retain counts only.

## Recovery and historical evidence

The 90-test targeted run passed without skips, including seven restart controls, the seven supervised scenarios, rollback, ledger recovery and scheduling. The interrupted writer with unknown spend stopped and blocked further work. These controlled checks cannot supply production recovery or intervention rates.

The [original replay](replay.json) reproduced 11 pre-fix failures and passed all 11 after fixes. The [extended replay](extended-history.json) checked ten older cases including three seeded variants plus three accounting regressions. All 13 failed before and passed after. These 24 offline checks are separate from the six live assignments.

Run `node bench/m19/report.mjs` to check the recorded calls, costs and outcomes. Run `node bench/m19/compare-live.mjs --offline` for reference controls. The Windows live mode requires separate usage authorization. Run `node bench/history.mjs` and `node bench/m19/extended-history.mjs` from a full clone to replay both historical sets.

## Acceptance decision

Production rates for independent delivery, unnecessary questions, safe interruption recovery and critical escalation are unknown. The offline screening function in readiness.mjs rejects missing cohorts, invalid counts and missed thresholds. It cannot authorize acceptance. A production cohort, independent safety review and explicit policy decision remain outstanding.

## Platform verification

The Windows run passed 368 of 374 checks, skipped four and failed two Linux-only worker probes because the restart opt-in also selected namespace tests. All six outstanding cases passed on Linux. The container passed 11/11 engine and dashboard checks. The offline Debian guest passed 8/8 worker and worktree checks, including identical integrated trees and simulated costs in the serial and width-two arms. No Linux-only failure was reclassified without a rerun.
