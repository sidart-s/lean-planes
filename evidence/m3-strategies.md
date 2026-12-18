# Session comparison

Each strategy includes discovery and implementation. Continued retains one live conversation. Handoff supplies only a validated symbol, file and progress. Fresh discards the discovery response. Both separate-session arms start another process.

| Task | Strategy | Result | Input | Output | Cache writes | Cache reads | Reuse | Extra file reads | Elapsed s | Est. USD |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| dashboard | fresh | pass | 10 | 206 | 18408 | 23352 | 55.9% | 1 | 14.7 | 0.07805 |
| dashboard | handoff | pass | 10 | 197 | 18456 | 23439 | 55.9% | 1 | 15.5 | 0.07816 |
| dashboard | continued | pass | 8 | 170 | 9456 | 28355 | 75.0% | 0 | 10.8 | 0.04238 |
| cache | fresh | pass | 10 | 274 | 21063 | 24498 | 53.8% | 1 | 16.8 | 0.08946 |
| cache | handoff | pass | 10 | 210 | 21086 | 24570 | 53.8% | 1 | 19.6 | 0.08892 |
| cache | continued | pass | 8 | 246 | 10951 | 30551 | 73.6% | 0 | 12.0 | 0.04934 |

Reuse is cache reads divided by all prompt tokens. Extra reads count all Read calls after the first on the one-file fixture. The estimate covers visible usage only and can differ from engine totals. Cost uses per-message Sonnet 5.5 rates across both turns, deduplicating assistant IDs within a process. CLI result totals are retained separately because cumulative turn counters can overlap.

## Warning simulation

First warning percent under a 200k token budget. Live rows approximate context with request prompt size. Synthetic stress rows exercise growth at high occupancy. The adaptive trial warns if at least 75% of the threshold is reached and a rise of at least ten percentage points projects crossing the threshold next turn. It never delays the fixed warning.

| Trace | Peak % | Fixed 45% | Adaptive |
|---|---:|---:|---:|
| dashboard fresh 1 | 6 | none | none |
| dashboard fresh 2 | 6 | none | none |
| dashboard handoff 1 | 6 | none | none |
| dashboard handoff 2 | 6 | none | none |
| dashboard continued 1 | 6 | none | none |
| cache fresh 1 | 6 | none | none |
| cache fresh 2 | 6 | none | none |
| cache handoff 1 | 6 | none | none |
| cache handoff 2 | 6 | none | none |
| cache continued 1 | 6 | none | none |
| Synthetic rapid | 55 | 55 | 37 |
| Synthetic gradual | 46 | 46 | 46 |
| Synthetic plateau | 38 | none | 37 |

The plateau tests a premature warning. Preserve the fixed policy until paired high-context tasks demonstrate an advantage.
