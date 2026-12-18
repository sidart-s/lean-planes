# M5 fixed and adaptive ticket replay

Each row includes the cost of all dispatched roles and retries. A verified success requires primary acceptance, required review and the undisclosed probe. An accepted change that fails the probe counts as a missed defect. A handoff earns no credit.

| Case | Policy | Reason | Calls in order | Primary gate | Holdout | First pass | USD | Elapsed s |
|---|---|---|---|---|---|---|---:|---:|
| dashboard | fixed | fixed, small scope, low risk | explorer → writer → reviewer | passed | pass | true | $0.11293 | 34.8 |
| dashboard | adaptive | adaptive, small scope, low risk | writer | passed | pass | true | $0.04361 | 9.8 |
| swarm | fixed | fixed, small scope, low risk | explorer → writer → reviewer | passed | pass | true | $0.13451 | 36.9 |
| swarm | adaptive | adaptive, small scope, low risk | writer | passed | pass | true | $0.04644 | 9.8 |
| cache | fixed | fixed, small scope, mandatory high-risk review | explorer → writer → reviewer | passed | pass | true | $0.11702 | 34.8 |
| cache | adaptive | adaptive, small scope, mandatory high-risk review | writer → reviewer | passed | pass | true | $0.13474 | 20.2 |
| repos | fixed | fixed, broad scope, mandatory high-risk review | explorer → writer → writer | retries | fail | false | $0.09005 | 46.0 |
| repos | adaptive | adaptive, broad scope, mandatory high-risk review | explorer → writer → reviewer | review | fail | false | $0.16007 | 48.4 |

| Policy | First pass | Verified | Handoffs | Missed defects | Retries | Cost coverage | USD total | USD per verified | Input incl. cache | Output | Seconds |
|---|---|---|---|---|---|---|---|---|---|---|---|
| fixed | 3/4 | 3/4 | 1 | 0 | 1 | 4/4 | $0.45450 | $0.15150 | 234707 | 9557 | 152.5 |
| adaptive | 3/4 | 3/4 | 1 | 0 | 0 | 4/4 | $0.38487 | $0.12829 | 172320 | 6573 | 88.2 |

Adaptive losses against fixed: none.

The reference schedule runs a Haiku explorer, Sonnet writer and Opus reviewer on every passing edit. Adaptive uses the same checks, models and limits. Cache pricing is protected by configuration. Repository identity is broad and high risk. These are four single-file pilots. Neither policy changes the interactive plugin. The independent M2 control uses the pinned original P1 workflow.
