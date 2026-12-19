# Claude Pro synthetic pilot

Run `node bench/m17/pilot-report.mjs` from the repository root to validate and summarize the recorded calls offline. The [routing and context log](pilot-v2.jsonl) and [width log](width-v2.jsonl) contain counters only. Explorer hints are ungraded. The report checks the role sequence against the selector. It does not make model calls.

## Protocol

Claude Code 2.1.353 ran with Pro authentication, paid overage confirmed disabled, safe mode, no tools, no session persistence, low effort and a custom system prompt asking for the requested token. The 37 single-turn calls comprised one setup check, 20 routing calls, eight context calls and eight concurrency calls. The setup check returned the correct sum operator in 4,998 ms with 2 uncached input tokens, 2,341 cache writes, 3 output tokens and a $0.009398 API estimate. It was excluded from paired comparisons. No model calls failed or needed retries.

Four synthetic repairs had predetermined answers. Sum required replacing subtraction with +. Search required replacing Number with String to preserve leading zeros across invoice consumers. Repeat required replacing the offset in n + 1 with 0. Product required initializing multiplication with 1. Writer output was trimmed and compared exactly. A routed reviewer also had to return APPROVE. These checks measure short answers, without executing patches or verifying the quality of location hints.

Fixed used Haiku exploration, Sonnet writing and Opus review. Automatic used the same three roles for search and repeated failures and only the writer for sum and product. The context comparison used the same writer for both arms and removed 32 irrelevant exports plus clock and build notes in the scoped arm. Arm order alternated by task. The separate width comparison ran two pairs of independent Sonnet calls in both orders, with no other roles or worktree integration. Both width arms reused cached prompts. The actual worktree integration was tested separately in an offline guest.

| Arm | First pass | Calls | Uncached | Cache write | Cache read | Output | Total seconds | Estimated API USD | Estimate per correct answer |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Fixed | 4/4 | 12 | 24 | 20518 | 15997 | 576 | 70.203 | 0.086894 | 0.021723 |
| Automatic | 4/4 | 8 | 16 | 10376 | 13966 | 323 | 39.426 | 0.044198 | 0.011050 |
| Full | 4/4 | 4 | 8 | 4117 | 7917 | 12 | 17.976 | 0.017396 | 0.004349 |
| Scoped | 4/4 | 4 | 8 | 4188 | 5242 | 12 | 16.458 | 0.017412 | 0.004353 |
| Serial | 4/4 | 4 | 8 | 0 | 9430 | 12 | 16.701 | 0.001079 | 0.000270 |
| Width two | 4/4 | 4 | 8 | 0 | 9430 | 12 | 8.599 | 0.001079 | 0.000270 |

Routing and context durations sum call times. Width durations sum pair wall times. The USD figures are CLI estimates for equivalent API usage. Subscription consumption is separate. Shared caches and small samples limit comparisons. There were zero paired correctness losses. Cost per independently verified software delivery remains unknown. Keep the fixed serial baseline.
