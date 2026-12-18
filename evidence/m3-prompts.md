# Task-specific prompt trials

For each pair the request, source, tools, policy and acceptance check are identical. Full provides the guidance for all three tasks. Targeted includes only the matching guidance. Review has only Read access. These are single observations using Sonnet 5.5 at low effort without plugin injection.

| Task | Prompt | Characters | Outcome | Input | Output | 5m writes | 1h writes | Cache reads | CLI estimate | Seconds |
|---|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| bug | full | 933 | pass | 6 | 500 | 0 | 8271 | 17709 | 0.041897 | 14.1 |
| bug | targeted | 611 | pass | 6 | 445 | 0 | 8176 | 17506 | 0.040967 | 9.7 |
| feature | full | 1002 | pass | 6 | 368 | 0 | 8310 | 17752 | 0.041467 | 10.7 |
| feature | targeted | 679 | pass | 6 | 406 | 0 | 8195 | 17525 | 0.041355 | 10.4 |
| review | full | 1031 | pass | 4 | 582 | 0 | 8906 | 5252 | 0.042717 | 10.6 |
| review | targeted | 718 | pass | 4 | 514 | 0 | 7902 | 6060 | 0.038102 | 10.8 |

Input is uncached input. Token categories use visible assistant message counters. CLI estimates can include additional usage. The bug and feature predicates test behavior. Review checks the exact defective line, wrong ordering and a proposed correction with a textual rubric. No general review accuracy claim follows.
