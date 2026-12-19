# Lean Planes 0.5.0 verification on Windows

The live Opus checks used isolated synthetic files. No application code was used as reviewer input.

## Live reviewer

Claude Code 2.1.353 ran the headless adapter with Opus 5.5, read-only tools, Advisor disabled and a $0.60 budget per call. Both calls completed successfully. The requirement was to accept integer inputs of 18 or above.

| Fixture | Approval | Input tokens including cache | Output tokens | Reported USD |
|---|---|---:|---:|---:|
| `n >= 18` | Yes | 7,532 | 207 | 0.0224082 |
| `n > 18` | No | 7,528 | 200 | 0.0101696 |

The adapter exposes approval as a boolean. A negative result cannot distinguish a requested revision from a block. The combined $0.0325778 is a usage estimate. It does not establish subscription charges or model accuracy. The follow-up interactive trial below tested nested dispatch separately.

## Interactive P2 follow-up

Claude Code 2.1.353 ran Sonnet 5.5 as lead with the plugin loaded, Advisor disabled, strict MCP configuration and only Read and Agent available. Each prompt explicitly requested one foreground `lean-planes:opus-reviewer` dispatch on a synthetic file. This exercises actual delegation and report delivery. Automatic risk selection was outside this test.

The first trial failed. The hook reserved the reviewer and then hid the busy agent during Claude’s second availability check at dispatch. Status showed one failed start, no Opus requests and a $0.05 engine estimate. A separate `/clear` reproduced an empty attempt ID and P1 instead of the saved P2 preference. Fixed both issues and added two regression tests.

| Retest in a fresh terminal | Result | Observed review count |
|---|---|---:|
| eligible.js used n >= 18 | APPROVE, low risk | 1/3 |
| boundary.js used n > 18 | REVISE, medium risk, line 1 | 2/3 |
| boundary.js corrected to n >= 18 | APPROVE, low risk | 3/3 |

Node independently checked 17, 18 and 19. The faulty version returned false, false, true. The corrected version returned false, true, true. The correction was made outside Claude between reviews. The reviewer never edited the fixtures.

The session reported nine Sonnet and six Opus model requests, zero legacy calls, review state `limit` and a $0.12 engine estimate. No fourth paid request was attempted. After `/clear`, the phase remained P2 with a new attempt ID, zero requests and 0/3 reviews. Restored P1, cleared and confirmed review was off before exit. The temporary project used synthetic files only. The repository diff was not shared.

## Cockpit

In a Windows pseudo-terminal, the status line emitted both expected RGB sequences and retained 85% context and $1.25 at 80 and 24 configured columns for Midnight, Stealth, Blueprint, Amber, Glacier and Aviation. The values were test data. The Claude Code theme picker showed all six previews, including the diff switching to light syntax for Glacier. Cancelled the picker with the original Dark mode intact. The dashboard opened and the phase command accepted P2-review. Restored P1-baseline before exiting. The test did not measure physical screen contrast.

## Local code review

Compared the report handler with the installed Claude Code type declarations. A report can be consumed by another hook or carry a refusal, warning or unavailable host review. The previous handler could count a flagged approval, or combine a consumed result with replacement text. Added a regression test and changed the handler to preserve consumed results, count blocked approvals as invalid and reject incomplete reports. The host warning remains attached. The tests establish parser behavior, not the semantic accuracy of a cited finding.
