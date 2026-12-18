# Claude-generated report

Two trials in reverse order on one ten-row report. Input includes the format instructions and all cache categories. Invalid counts include syntax, schema and semantic failures. A repair is a new request with the failure category, capped at one.

| Trial | Format | Format instruction bytes | Total prompt tokens | Output tokens | Invalid | Repairs | Verified | Elapsed ms | CLI USD |
|---|---|---:|---:|---:|---:|---:|---|---:|---:|
| A | json | 40 | 2706 | 222 | 0 | 0 | true | 5093 | 0.0069794 |
| A | toon | 194 | 2759 | 114 | 0 | 0 | true | 4603 | 0.0061114 |
| B | toon | 194 | 2759 | 114 | 0 | 0 | true | 4846 | 0.0030343 |
| B | json | 40 | 2707 | 222 | 0 | 0 | true | 4912 | 0.0041130 |

Trial A first-request TOON minus JSON instruction overhead was 53 tokens with all other prompt content fixed.

Trial B first-request TOON minus JSON instruction overhead was 52 tokens with all other prompt content fixed.
