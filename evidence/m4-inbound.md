# Inbound question trials

Each cell shows exact answer verification and first-request tokens, including system context, task and payload. Only paired differences are meaningful. All runs used no tools. Plain text is a display control.

| Class | JSON | TOON | Plain | TOON minus JSON | Selected lossless format |
|---|---|---|---|---:|---|
| uniform | pass · 2680 | pass · 2396 | pass · 2421 | -284 | toon |
| nested | pass · 2237 | pass · 2232 | pass · 2232 | -5 | json |
| multiline | pass · 2253 | pass · 2250 | pass · 2250 | -3 | json |
| unicode | pass · 2260 | pass · 2237 | pass · 2240 | -23 | json |
| empty | pass · 2228 | pass · 2223 | pass · 2223 | -5 | json |
| small | pass · 2199 | pass · 2197 | pass · 2197 | -2 | json |

Require strict round-trip fidelity and exact answers on both machine formats. The selector only considers the measured uniform run projection. Single observations do not establish performance on other tasks.
