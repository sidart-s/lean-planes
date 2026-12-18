| Phase | Sessions | Tasks | Passed | Merged | Est. cost | Engine cost | Cost/passed | Cost/merged | Advisor/task | Retries/task | p90 peak ctx | Haiku >100k |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| P1-baseline | 3 | 2 | 1 | 1 | $55.80 | $57.00 | $55.80 | $55.80 | 0.0 | 0.5 | 0k | 0 |

Observed tokens and cost coverage

- P1-baseline · input 3000000 · write 5m 3000000 · write 1h 3000000 · write unknown 0 · read 3000000 · output 3000000 · repeated command failures 0
  · engine minus estimate $1.20 · sonnet 100%

Attempts

- P1-baseline · /project · fix-login · a · failed · $18.60
- P1-baseline · /project · fix-login · b · passed · $18.60
- P1-baseline · /other · fix-login · c · ungraded · $18.60

API and engine estimates are independent. Unknown costs are excluded from comparison.
Each task counts once per repository and experiment. All attempts contribute cost. Merged reflects current repository state.
