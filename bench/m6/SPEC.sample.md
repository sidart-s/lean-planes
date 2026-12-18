# SPEC: Budget tracker

## Goal
Let a user record spending against a named budget and see whether the budget is exceeded.

## Non-goals
- Currency conversion.
- Persistence beyond one process.

## Constraints
- Pure functions, no dependencies. Amounts are integer cents.

## Glossary
- Budget: a named spending limit in cents.
- Entry: one recorded spend against a budget.
- Exceeded: total of entries is strictly greater than the limit.

## Interfaces touched
- src/budget.mjs (new)

## Acceptance
- `node --test "tests/**/*.test.mjs"` -> all pass
- Exceeded is false at exactly the limit and true one cent above it.

## Unresolved decisions
- D1 [acceptance]: Should a refund (negative entry) be allowed? Default: reject with an error.
- D2 [assumed]: Budget names are case-sensitive.
- D3 [resolved]: Limits must be positive integers. Answer: yes.

## Slices
- S1 [working path] Depends on: none | Path: create a budget, add an entry, read the total -> total equals the entry | Check: reproducer-T-001
- S2 Depends on: S1 | Path: add entries past the limit -> exceeded() is true, and a negative entry throws | Check: reproducer-T-002

## Risks and unknowns
- Integer overflow is not handled; amounts above 2^53 are rejected.
