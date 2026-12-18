# M2 paired replay

Each cell shows independent outcome, CLI API-equivalent estimate and elapsed time. The tasks use single-file snapshots. Dollar figures are independent of subscription charges. See [protocol](../bench/README.md).

| Case | Trial | Stock | Lean P1 |
|---|---:|---|---|
| phase | 1 | pass · $0.0574 · 17.2s | pass · $0.0669 · 20.4s |
| repos | 1 | pass · $0.0684 · 21.2s | pass · $0.0664 · 17.7s |
| ambiguous | 1 | pass · $0.0498 · 14.7s | pass · $0.0545 · 14.4s |
| retry | 1 | pass · $0.0582 · 21.5s | pass · $0.0676 · 20.9s |
| retry | 2 | pass · $0.0671 · 25.2s | pass · $0.0618 · 19.1s |
| merge | 1 | pass · $0.0474 · 15.0s | pass · $0.0515 · 14.0s |
| cache | 1 | pass · $0.0480 · 11.8s | pass · $0.0532 · 14.6s |
| unknown | 1 | pass · $0.0575 · 13.4s | pass · $0.0655 · 16.8s |
| evidence (seeded) | 1 | pass · $0.0408 · 12.4s | pass · $0.0458 · 13.1s |
| dashboard (seeded) | 1 | pass · $0.0361 · 7.4s | pass · $0.0428 · 8.6s |
| swarm (seeded) | 1 | pass · $0.0405 · 11.7s | pass · $0.0470 · 13.0s |

## Baseline totals

| Trials | Arm | Verified cases | Runs | Cost coverage | Total | Cost / verified case | Elapsed s | Uncached | Write 5m | Write 1h | Read | Output |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| First | stock | 10/10 | 10 | 10/10 | $0.5040 | $0.0504 | 146.2 | 64 | 0 | 89820 | 198870 | 12471 |
| First | P1 | 10/10 | 10 | 10/10 | $0.5612 | $0.0561 | 153.6 | 62 | 0 | 104314 | 186668 | 12515 |
| All | stock | 10/10 | 11 | 11/11 | $0.5711 | $0.0571 | 171.4 | 76 | 0 | 99675 | 250276 | 14725 |
| All | P1 | 10/10 | 11 | 11/11 | $0.6230 | $0.0623 | 172.6 | 68 | 0 | 115041 | 203995 | 14226 |

All trials count every attempt in the numerator and each passing case once. Repeats also incur cost on previously passing cases.

Pairs flagged for repeat by first-run noise criteria: retry.

## Where the work went

| Arm, all baseline trials | Reads | Exact repeats | Extra reads | Tool result characters | Tool errors | Calls outside tool list | Repeat trial cost |
|---|---|---|---|---|---|---|---|
| stock | 14 | 0 | 3 | 177129 | 4 | 1 | $0.0671 |
| P1 | 12 | 0 | 1 | 177085 | 1 | 0 | $0.0618 |

Exploration uses Read call counts as a proxy. Exact repeats share path, offset and limit. Extra reads include distinct ranges and failed calls. Tool result size counts serialized JavaScript string units, not tokens. Calls outside the advertised tool list count attempts, not successful execution. Review and subagent spend cannot be attributed here. Tool error cost overlaps session cost.

### First-run cost breakdown

These are approximate differences from token counts at [Sonnet 5.5 standard rates](https://platform.claude.com/docs/en/about-claude/pricing). They explain the CLI estimate and are never added to it.

| P1 minus stock | Tokens | Estimated USD |
|---|---:|---:|
| Input | -2 | -0.000004 |
| 5m writes | 0 | 0.000000 |
| 1h writes | 14494 | 0.057976 |
| Cache reads | -12202 | -0.001220 |
| Output | 44 | 0.000440 |

## Configuration probes

| Snapshot | P1 | P2 | P3 | P4 Sonnet | P4 Haiku |
|---|---|---|---|---|---|
| dashboard | pass · $0.0428 · 8.6s | pass · $0.0434 · 8.1s | pass · $0.0438 · 8.3s | pass · $0.0445 · 10.0s | pass · $0.0026 · 12.8s |
| cache | pass · $0.0532 · 14.6s | pass · $0.0528 · 13.1s | pass · $0.0544 · 13.3s | pass · $0.0542 · 11.2s | pass · $0.0032 · 10.1s |

Compare adjacent columns only. P1–P4 change the runtime phase on Sonnet. The final comparison holds P4 fixed and changes only the executor model. P1 comes from the original baseline. These two probes cannot establish a routing policy. Advisor, delegation and parallel execution were unavailable. No cost for actual review or exploration agents was measured.
