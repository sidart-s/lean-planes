# Local vs optional MCP

The same answer and selected lossless payload were required on both paths. The MCP arm must retrieve the exact result once. The local arm receives it inline. All input includes uncached, written and read tokens across turns.

| Fixture | Format | Delivery | Verified | Turns | All input | Output | Elapsed ms | CLI USD |
|---|---|---|---|---:|---:|---:|---:|---:|
| uniform | toon | local | true | 1 | 2421 | 4 | 4087 | 0.0036594 |
| uniform | toon | mcp | true | 2 | 5719 | 61 | 5418 | 0.0129051 |
| small | json | local | true | 1 | 2223 | 3 | 4257 | 0.0028574 |
| small | json | mcp | true | 2 | 5516 | 58 | 5649 | 0.0043489 |

## Matched controls

| Fixture | Definition bytes | Tool enabled Δ | Args bytes | Args Δ | Result bytes | Result Δ | Context growth after call | Extra turns |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| uniform | 307 | 497 | 21 | 11 | 342 | 205 | 293 | 1 |
| small | 307 | 496 | 19 | 12 | 11 | 11 | 96 | 1 |

Deltas are token estimates from otherwise matched first requests. Tool enabled compares an inline answer with and without the MCP server, including any client-added tool instructions. Args and result compare the serialized JSON argument or the exact returned text against an empty slot with no tools. Context growth measures the second request minus the first, including the tool call, result and message framing. These overlapping quantities must not be added to the CLI totals.

Only static Lean Planes fixture traffic was exposed. Two one-call tasks do not establish performance for other tools or amortization across longer sessions.
