---
name: spec
description: Turn an idea into SPEC.md and atomic, test-gated tickets, one ticket per fresh session. Use when the user says "spec this", or before any feature bigger than one ticket.
---

# Spec flow: grill, spec, slice

## 1. Grill (one message, then wait)
Read the repository first and answer from it whatever it can answer. Ask the user at most 7 numbered questions, and only ones whose answer would change an acceptance check or a design choice. Cover the goal in one sentence, what is out of scope, constraints (APIs, performance, compatibility), edge cases, and how we will know it works. For anything else, pick a default and record it as an assumption instead of asking. Wait for the answers.

## 2. Write SPEC.md
Use exactly these `##` sections, in this order. Keep each short.

- **Goal** and **Non-goals**.
- **Constraints**.
- **Glossary**: `- Term: definition`, one line per domain word, unique terms. Use these words, and only these, in tickets, tests and code names.
- **Interfaces touched**.
- **Acceptance**: commands with expected results.
- **Unresolved decisions**: `- D1 [acceptance|design]: question? Default: <what we do if unanswered>`. Closed ones read `- D2 [assumed]: <assumption>` or `- D3 [resolved]: <answer>`. At most 7 open. A question that touches neither acceptance nor design is not asked.
- **Slices**: thin, end-to-end, each one observable.
  `- S1 [working path] Depends on: none | Path: <input> -> <observable result> | Check: <check id>`
  `- S2 Depends on: S1 | Path: <input> -> <observable result> | Blocked by: D1 | Check: <check id>`
  S1 is the one working path through every layer the feature needs, as small as it can be. Later slices add behavior to it. Never slice by layer ("build the model layer"). The working path must not wait on an open question.
- **Risks and unknowns**.

Run `node <lean-planes>/scripts/spec.mjs SPEC.md`. Fix every reported error before going on. It checks shape only. Whether the slices are the right ones is your judgment.

## 3. Checkpoint 1
If an advisor is on, consult it on SPEC.md before slicing. Otherwise ask the lean-planes:opus-reviewer agent for a review, if it is offered.

## 4. Slice into tickets/T-###.md
One ticket per slice, about 150 changed lines at most, in this shape. Every field is required.

```
# T-003: <behavior, in glossary words>
Depends on: none | T-001, T-002
Parallel-safe: yes | no   (no if it shares a file with a ticket it does not depend on)
Scope: small | broad
Risk: low | high | unclear
Files likely touched: <comma-separated repository-relative paths>
Hypothesis: <one testable explanation>
Expected behavior: <input -> observable result>
Negative case: <input that must be rejected or must not change anything -> expected outcome>
Failing test to write first: <test name and file>
Verify: <check ids, comma-separated>
Done when:
  - <human-readable criterion>
  - Task-specific check: <what green tests would not catch>
```

`Verify` lists check ids only, for example `reproducer-T-003, suite, heldout-T-003`. The ids map to commands in the trusted runner configuration, which lives outside the working tree and is never edited by the writer. Never put a command in a ticket. Keep held-out scenarios and property tests out of the ticket and the repository the writer sees.

Run `node <lean-planes>/scripts/tickets.mjs tickets --config <runner.json>`. It rejects duplicate ids, unknown or cyclic dependencies, missing fields and unknown check ids, and prints a safe order.

## 5. Stop
List the tickets with their dependencies in the printed order. Tell the user to run each one in a fresh session with the lean-planes:ticket skill, after the tickets it depends on are verified. Do not start one here.
