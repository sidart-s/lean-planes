# M5 control rerun of the M2 paired replay

Each cell shows independent outcome, CLI API-equivalent estimate and elapsed time. The tasks use single-file snapshots. Dollar figures are independent of subscription charges. See [protocol](../bench/README.md).

| Case | Trial | Stock | Lean P1 |
|---|---:|---|---|
| phase | 1 | pass · $0.0587 · 17.3s | pass · $0.0673 · 17.9s |
| repos | 1 | pass · $0.0676 · 23.4s | fail · $0.0690 · 19.3s |
| repos | 2 | pass · $0.0609 · 20.1s | fail · $0.0740 · 22.1s |
| ambiguous | 1 | pass · $0.0472 · 13.8s | pass · $0.0549 · 15.3s |
| retry | 1 | pass · $0.0584 · 19.5s | pass · $0.0651 · 22.5s |
| retry | 2 | pass · $0.0629 · 26.2s | pass · $0.0675 · 24.8s |
| merge | 1 | pass · $0.0447 · 14.1s | pass · $0.0534 · 16.8s |
| cache | 1 | pass · $0.0464 · 12.3s | pass · $0.0529 · 11.1s |
| unknown | 1 | pass · $0.0584 · 18.3s | pass · $0.0677 · 16.0s |
| evidence (seeded) | 1 | pass · $0.0381 · 12.7s | pass · $0.0449 · 10.8s |
| dashboard (seeded) | 1 | pass · $0.0359 · 8.0s | pass · $0.0429 · 8.6s |
| swarm (seeded) | 1 | pass · $0.0404 · 12.9s | pass · $0.0463 · 12.9s |

## Baseline totals

| Trials | Arm | Verified cases | Runs | Cost coverage | Total | Cost / verified case | Elapsed s | Uncached | Write 5m | Write 1h | Read | Output |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| First | stock | 10/10 | 10 | 10/10 | $0.4959 | $0.0496 | 152.3 | 68 | 0 | 87403 | 223015 | 12388 |
| First | P1 | 9/10 | 10 | 10/10 | $0.5644 | $0.0627 | 151.2 | 64 | 0 | 104593 | 198299 | 12607 |
| All | stock | 10/10 | 12 | 12/12 | $0.6197 | $0.0620 | 198.7 | 86 | 0 | 106208 | 291535 | 16551 |
| All | P1 | 9/10 | 12 | 12/12 | $0.7058 | $0.0784 | 198.1 | 82 | 0 | 127133 | 267777 | 17035 |

All trials count every attempt in the numerator and each passing case once. Repeats also incur cost on previously passing cases.

Pairs flagged for repeat by first-run noise criteria: repos, retry.

## Where the work went

| Arm, all baseline trials | Reads | Exact repeats | Extra reads | Tool result characters | Tool errors | Calls outside tool list | Repeat trial cost |
|---|---|---|---|---|---|---|---|
| stock | 19 | 0 | 7 | 192899 | 7 | 0 | $0.1237 |
| P1 | 16 | 0 | 4 | 193217 | 5 | 1 | $0.1414 |

Exploration uses Read call counts as a proxy. Exact repeats share path, offset and limit. Extra reads include distinct ranges and failed calls. Tool result size counts serialized JavaScript string units, not tokens. Calls outside the advertised tool list count attempts, not successful execution. Review and subagent spend cannot be attributed here. Tool error cost overlaps session cost.

### First-run cost breakdown

These are approximate differences from token counts at [Sonnet 5.5 standard rates](https://platform.claude.com/docs/en/about-claude/pricing). They explain the CLI estimate and are never added to it.

| P1 minus stock | Tokens | Estimated USD |
|---|---:|---:|
| Input | -4 | -0.000008 |
| 5m writes | 0 | 0.000000 |
| 1h writes | 17190 | 0.068760 |
| Cache reads | -24716 | -0.002472 |
| Output | 219 | 0.002190 |

## Configuration probes

| Snapshot | P1 | P2 | P3 | P4 Sonnet | P4 Haiku |
|---|---|---|---|---|---|
| dashboard | pass · $0.0429 · 8.6s | pass · $0.0435 · 8.4s | pass · $0.0437 · 9.9s | pass · $0.0440 · 9.0s | pass · $0.0026 · 8.1s |
| cache | pass · $0.0529 · 11.1s | pass · $0.0539 · 14.0s | pass · $0.0538 · 10.4s | pass · $0.0536 · 11.1s | pass · $0.0031 · 9.2s |

Compare adjacent columns only. P1–P4 change the runtime phase on Sonnet. The final comparison holds P4 fixed and changes only the executor model. P1 comes from the original baseline. These two probes cannot establish a routing policy. Advisor, delegation and parallel execution were unavailable. No cost for actual review or exploration agents was measured.
