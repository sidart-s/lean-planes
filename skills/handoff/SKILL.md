---
name: handoff
description: Write STATE.md so a fresh session can continue without this conversation. Use before /clear, when lean-planes warns that context is high, or when the user says "handoff".
---

# Handoff to STATE.md

Overwrite STATE.md in the repository root with at most 40 lines:

```
# STATE - <ticket id or task>, <date>
Branch: <branch>
Goal: <one sentence>
Done (with evidence):
  - <what> - <command> -> <result>
Next step: <exactly one>
Open questions: <or "none">
Files touched: <paths>
Learned (gotchas worth keeping): <bullets>
Not verified: <or "nothing">
```

No logs, no stack traces longer than three lines, no secrets. If STATE.md is not in .gitignore, mention that once.

Then tell the user: "STATE.md written. Run /clear, then say: continue from STATE.md."
