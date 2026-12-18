---
name: spec
description: Turn an idea into SPEC.md and atomic, test-gated tickets, one ticket per fresh session. Use when the user says "spec this", or before any feature bigger than one ticket.
---

# Spec flow: grill, spec, slice

## 1. Grill (one message, then wait)
Ask the user at most 7 sharp questions, numbered, covering: the goal in one sentence, what is out of scope, constraints (APIs, performance, compatibility), edge cases, and how we will know it works (a command and its expected result). Skip any question the request already answers. Wait for the answers.

## 2. Write SPEC.md (at most one page)
Sections: Goal · Non-goals · Constraints · Interfaces touched · Acceptance (commands with expected results) · Risks and unknowns.

## 3. Checkpoint 1
If an advisor is on, consult it on SPEC.md before slicing. Otherwise ask the lean-planes:opus-reviewer agent for a review, if it is offered.

## 4. Slice into tickets/T-###.md
Each ticket is one behavior, about 150 changed lines at most, in this shape:

```
# T-003: <behavior>
Depends on: none | T-001
Parallel-safe: yes | no   (no if it touches a file another open ticket touches)
Scope: small | broad
Risk: low | high | unclear
Files likely touched: <comma-separated repository-relative paths>
Hypothesis: <one testable explanation>
Failing test to write first: <test name and file>
Done when:
  - <exact command> -> <expected result>
  - Task-specific check: <what green tests would not catch>
Grade: powershell -NoProfile -ExecutionPolicy Bypass -File <lean-planes>/scripts/grade.ps1 -ExperimentId <experiment-id> -AttemptId <attempt-id> -Target "<reproducer test command>" -Suite "<suite command>"
```

## 5. Stop
List the tickets with their dependencies. Tell the user to run each one in a fresh session with the lean-planes:ticket skill. Do not start one here.
