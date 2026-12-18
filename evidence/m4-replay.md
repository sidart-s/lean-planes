# M4 control rerun of the M2 paired replay

Each cell shows independent outcome, CLI API-equivalent estimate and elapsed time. The tasks use single-file snapshots. Dollar figures are independent of subscription charges. See [protocol](../bench/README.md).

| Case | Trial | Stock | Lean P1 |
|---|---:|---|---|
| phase | 1 | pass · $0.0599 · 18.5s | pass · $0.0678 · 18.4s |
| repos | 1 | pass · $0.0651 · 22.6s | fail · $0.0689 · 19.2s |
| repos | 2 | pass · $0.0614 · 21.7s | fail · $0.0666 · 19.5s |
| ambiguous | 1 | pass · $0.0434 · 13.1s | pass · $0.0503 · 11.5s |
| retry | 1 | pass · $0.0606 · 21.0s | fail · $0.0623 · 17.8s |
| retry | 2 | pass · $0.0563 · 17.2s | pass · $0.0630 · 19.2s |
| merge | 1 | pass · $0.0485 · 13.6s | pass · $0.0556 · 17.4s |
| cache | 1 | pass · $0.0460 · 10.1s | pass · $0.0536 · 11.1s |
| unknown | 1 | pass · $0.0565 · 14.1s | pass · $0.0640 · 15.4s |
| evidence (seeded) | 1 | pass · $0.0395 · 9.0s | pass · $0.0463 · 11.1s |
| dashboard (seeded) | 1 | pass · $0.0359 · 8.0s | pass · $0.0430 · 10.8s |
| swarm (seeded) | 1 | pass · $0.0414 · 11.1s | pass · $0.0466 · 10.1s |

## Baseline totals

| Trials | Arm | Verified cases | Runs | Cost coverage | Total | Cost / verified case | Elapsed s | Uncached | Write 5m | Write 1h | Read | Output |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| First | stock | 10/10 | 10 | 10/10 | $0.4966 | $0.0497 | 141.0 | 64 | 0 | 87649 | 200993 | 12582 |
| First | P1 | 8/10 | 10 | 10/10 | $0.5583 | $0.0698 | 142.9 | 60 | 0 | 104187 | 175312 | 12394 |
| All | stock | 10/10 | 12 | 12/12 | $0.6143 | $0.0614 | 179.9 | 78 | 0 | 106051 | 247338 | 16523 |
| All | P1 | 9/10 | 12 | 12/12 | $0.6880 | $0.0764 | 181.5 | 72 | 0 | 125951 | 209935 | 16306 |

All trials count every attempt in the numerator and each passing case once. Repeats also incur cost on previously passing cases.

Pairs flagged for repeat by first-run noise criteria: repos, retry.

## Where the work went

| Arm, all baseline trials | Reads | Exact repeats | Extra reads | Tool result characters | Tool errors | Calls outside tool list | Repeat trial cost |
|---|---|---|---|---|---|---|---|
| stock | 15 | 0 | 3 | 192953 | 3 | 0 | $0.1177 |
| P1 | 12 | 0 | 0 | 192595 | 0 | 0 | $0.1297 |

Exploration uses Read call counts as a proxy. Exact repeats share path, offset and limit. Extra reads include distinct ranges and failed calls. Tool result size counts serialized JavaScript string units, not tokens. Calls outside the advertised tool list count attempts, not successful execution. Review and subagent spend cannot be attributed here. Tool error cost overlaps session cost.

### First-run cost breakdown

These are approximate differences from token counts at [Sonnet 5.5 standard rates](https://platform.claude.com/docs/en/about-claude/pricing). They explain the CLI estimate and are never added to it.

| P1 minus stock | Tokens | Estimated USD |
|---|---:|---:|
| Input | -4 | -0.000008 |
| 5m writes | 0 | 0.000000 |
| 1h writes | 16538 | 0.066152 |
| Cache reads | -25681 | -0.002568 |
| Output | -188 | -0.001880 |

## Configuration probes

| Snapshot | P1 | P2 | P3 | P4 Sonnet | P4 Haiku |
|---|---|---|---|---|---|
| dashboard | pass · $0.0430 · 10.8s | pass · $0.0433 · 8.1s | pass · $0.0439 · 7.7s | pass · $0.0438 · 8.3s | pass · $0.0025 · 8.1s |
| cache | pass · $0.0536 · 11.1s | pass · $0.0531 · 12.3s | pass · $0.0535 · 9.5s | pass · $0.0538 · 10.0s | pass · $0.0031 · 8.7s |

Compare adjacent columns only. P1–P4 change the runtime phase on Sonnet. The final comparison holds P4 fixed and changes only the executor model. P1 comes from the original baseline. These two probes cannot establish a routing policy. Advisor, delegation and parallel execution were unavailable. No cost for actual review or exploration agents was measured.
