# M18 offline comparison

The default remains serial. M13–M17 Linux verification and M18's native exit are open. No real provider, production worktree or paid request was used.

## Workload and controls

An independent agent supplied [the fixtures](fixtures.mjs) before implementation. A computes a subtotal, B computes a discount, and C uses both to generate an invoice. The controller starts A and B from the same base in each arm. C receives both candidate commits. Each successful run checks the three proposals individually, then repeats six checks on their combination and runs the suite. Neither arm grants acceptance.

| Metric | Serial | Width two |
| --- | ---: | ---: |
| Peak simulated writers | 1 | 2 |
| Virtual writer time | 75 ms | 50 ms |
| Median elapsed time with timer delays | 92.5 ms | 62 ms |
| Attempts per run | 3 | 3 |
| Individual checks passed | 6/6 | 6/6 |
| Integration checks passed | 7/7 | 7/7 |
| Synthetic input and output units | 300 / 150 | 300 / 150 |
| Synthetic USD per run | 0.30 | 0.30 |
| Outcome | Review | Review |

Six paired timer runs alternated starting order using the same 40, 25 and 10 ms delays. Serial elapsed samples were 91, 92, 92, 93, 93 and 93 ms. Width two took 62, 63, 61, 62, 63 and 62 ms. The V8 timer clock includes controller overhead and timer scheduling. It excludes real process startup, Git, filesystem and model work. The simulated checks exercise arithmetic functions in memory. Synthetic usage is a ledger fixture. Native benefit and cost per verified delivery remain unknown.

## Failure checks

- Exact files, ancestor paths, generated outputs, shared contracts and named resources serialize. A simultaneous retry pair with one remaining allowance dispatches only one retry.
- Failed work, unknown usage, cancellation, stale base, merge conflict, failed held-out verification or suite failure cannot yield a reviewable combination. Successful sibling worktrees remain available. Failed verification retains candidate evidence.
- Reversed dependency input initially produced correct commit order but incorrect verification order. Both now follow candidate order. Cycles, unknown dependencies and unsupported widths fail before dispatch.
- Isolated V8 passed 14 ledger, 17 scheduler and four worktree checks. The worktree cases used substitutes for Git and temporary storage. A separate simulation of the Linux pilot used fake processes, storage, Git and check results. It reached review with two outstanding writers, 13 checks and one charge per ticket. None of these checks verify native isolation.

## Reproduction

Run the timer comparison with `node bench/m18/run.mjs`. The live Linux tests require the M16 offline worker prerequisites. Run `LEAN_M18_REQUIRED=1 node --test tests/m18-*.test.mjs` from the plugin repository. The [native pilot test](../../tests/m18-linux.test.mjs) compares integrated tree IDs, spend and root cleanliness across widths and reports elapsed time. Repeat in alternating order before drawing performance conclusions. Recheck M16 isolation and recovery, M17 routing and the existing factory regressions. Keep serial execution until independent grades and measured results support a change.
