# M3 replay of the M2 suite

Each cell gives the held-out outcome, estimated API cost and CLI elapsed time. P1 uses the M2 plugin pin. Compact uses the P1 configuration with the stable policy and on-demand grader. See [protocol](../bench/README.md).

| Case | Trial | Stock | P1 | Compact |
|---|---:|---|---|---|
| phase | 1 | pass · $0.05918 · 20.5s | pass · $0.07017 · 21.1s | pass · $0.06461 · 19.8s |
| repos | 1 | pass · $0.06267 · 23.2s | fail · $0.06695 · 20.2s | pass · $0.06440 · 22.7s |
| repos | 2 | pass · $0.06471 · 21.0s | fail · $0.06974 · 19.4s | pass · $0.06425 · 25.1s |
| ambiguous | 1 | pass · $0.04626 · 12.4s | pass · $0.05323 · 16.2s | pass · $0.04534 · 13.2s |
| retry | 1 | pass · $0.05380 · 16.6s | pass · $0.06677 · 18.9s | pass · $0.05880 · 20.1s |
| retry | 2 | pass · $0.05595 · 17.6s | fail · $0.06810 · 23.4s | pass · $0.05252 · 18.0s |
| merge | 1 | pass · $0.04673 · 15.6s | pass · $0.05995 · 16.5s | pass · $0.04624 · 12.7s |
| cache | 1 | pass · $0.04634 · 11.0s | pass · $0.05343 · 10.4s | pass · $0.04714 · 15.9s |
| unknown | 1 | pass · $0.05609 · 15.6s | pass · $0.06323 · 14.0s | pass · $0.06006 · 16.0s |
| evidence | 1 | pass · $0.03872 · 8.9s | pass · $0.04535 · 9.0s | pass · $0.04090 · 10.2s |
| dashboard | 1 | pass · $0.03602 · 8.8s | pass · $0.04288 · 8.2s | pass · $0.03735 · 8.1s |
| swarm | 1 | pass · $0.03964 · 10.9s | pass · $0.04675 · 10.4s | pass · $0.04175 · 11.4s |

## Cost and coverage

| Trials | Arm | Verified cases | Cost coverage | Total | Per verified case | Input | Output | 5m writes | 1h writes | Cache reads |
|---|---|---|---|---|---|---|---|---|---|---|
| First | stock | 10/10 | 10/10 | $0.48546 | $0.04855 | 60 | 12016 | 0 | 86824 | 178818 |
| First | P1 | 9/10 | 10/10 | $0.56871 | $0.06319 | 64 | 12966 | 0 | 104738 | 199695 |
| First | compact | 10/10 | 10/10 | $0.50659 | $0.05066 | 62 | 12169 | 0 | 91443 | 190050 |
| Paired | stock | 10/10 | 12/12 | $0.60611 | $0.06061 | 72 | 16219 | 0 | 105590 | 214170 |
| Paired | P1 | 9/10 | 12/12 | $0.70655 | $0.07851 | 78 | 17329 | 0 | 127129 | 245840 |
| Paired | compact | 10/10 | 12/12 | $0.62336 | $0.06234 | 76 | 16005 | 0 | 109851 | 237502 |
| Including interruption | stock | 10/10 | 14/14 | $0.65248 | $0.06525 | 76 | 17823 | 0 | 112996 | 221187 |
| Including interruption | P1 | 9/10 | 15/15 | $0.70655 | $0.07851 | 78 | 17329 | 0 | 127129 | 245840 |
| Including interruption | compact | 10/10 | 15/15 | $0.62336 | $0.06234 | 76 | 16005 | 0 | 109851 | 237502 |

First-trial compact cost per verified case change relative to P1: -19.83%. Lower absolute cost on 10 of 10 cases. New acceptance losses: none.

Sensitivity check on 9 cases that all three arms passed first time, per verified case: stock $0.04698, P1 $0.05575, compact $0.04913. This excludes failures only for diagnosis. The release comparison above retains them.

Paired includes every scheduled repeat and counts each verified case once. Interrupted batch before quota reset: 8 ungraded, $0.04637 reported. These attempts had no complete pair. Zero-token rejections do not measure task cost.

## First trial startup and tools

| Arm | Mean initial prompt tokens | Visible skill count | MCP servers | Tool result characters | Reads | Exact repeat reads | Tool errors |
|---|---:|---|---|---|---|---|---|
| stock | 3698.3 | 18 | 0 | 161165 | 10 | 0 | 0 |
| P1 | 4151.6 | 21 | 0 | 161100 | 11 | 0 | 1 |
| compact | 3855.5 | 21 | 0 | 161100 | 11 | 0 | 1 |

Initial prompt includes the request, tool definitions and all input categories on the first assistant message. Skill count includes built-ins. Serialized tool result characters approximate volume only. No MCP definitions were loaded in this restricted profile.

## M2 configuration probes

| Case | P1 | P2 | P3 | P4 | P4 Haiku |
|---|---|---|---|---|---|
| dashboard | pass · $0.04288 · 8.2s | pass · $0.04296 · 9.3s | pass · $0.04373 · 8.8s | pass · $0.04370 · 8.3s | pass · $0.00256 · 8.1s |
| cache | pass · $0.05343 · 10.4s | pass · $0.05388 · 10.5s | pass · $0.05341 · 9.7s | pass · $0.05376 · 11.1s | pass · $0.00314 · 9.4s |
