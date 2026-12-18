# Lean Codec experiments

This directory is isolated from the installed plugin. It uses the [TOON TypeScript SDK](https://github.com/toon-format/toon) pinned in the lockfile. The plugin does not load the SDK or change Claude Code's native tool protocol.

From the repository root, use Node 24.22.1 and a full Git clone.

```sh
npm ci --prefix bench/codec --ignore-scripts --no-audit --no-fund
node --test bench/codec/*.test.mjs
node bench/codec/sizes.mjs
node bench/codec/inbound-report.mjs
node bench/report.mjs --m4
```

These commands check saved evidence without invoking Claude. The M2 control uses the original stock and pinned P1 protocol. For an independent live control, follow the [M2 instructions](../README.md) with --local in a clean checkout. The M4 control reuses the same snapshots, acceptance checks and noise rule. It does not measure codec effects.

### Model input

The ten public P1 summaries come from M3 first attempts. The other fixtures are synthetic. Only six fields are retained for the run table. No model sees arbitrary private runner logs. JSON is minified. Plain summaries use a tab-separated table or dotted scalar paths for the display comparison. They are not a reversible format. TOON uses the default encoder and strict decoder. The exact round-trip requirement applies after projection. Arbitrary code and patches skip serialization.

A live replay needs Claude Code 2.1.337 and uses the signed-in account. It runs 18 restricted Sonnet 5.5 sessions, low effort, no tools, no persistent sessions, with a $0.50 CLI estimate limit per call and a 90-second timeout. A CLI budget is not a billing ceiling. Add --local for fresh results in ignored bench/local-m4/. Without that flag the commands operate on committed evidence and skip saved rows.

```sh
node bench/codec/inbound.mjs --local
node bench/codec/inbound-report.mjs --local
```

Each question has a known exact answer. The order rotates across formats. Each comparison uses the entire initial request including the task and the system prompt. A first-request token count sums uncached input, cache creation and cache reads. It does not imply a fixed token-to-dollar conversion. Cache state is uncontrolled. One observation per representation is directional only.

The local selector accepts trusted offline measurements for the pinned model and exact projected run data. Require both answers correct, a strictly lower measured token count and strict decoder equality. Unknown shapes, missing evidence, ties and insufficient fidelity fall back to JSON. Non-JSON values that would silently change in JSON are rejected. No model request is made by the selector.

### Structured model output

```sh
node bench/codec/outbound-report.mjs
node bench/codec/outbound.mjs --local
node bench/codec/outbound-report.mjs --local
```

The first command verifies saved answers offline. The live command requests the same ten-row projection twice per format in opposite orders. The schema requires an ordered array of ten objects, three fields in the specified order and exact scalar types. The semantic check compares all rows with a local projection. A syntax, schema or semantic failure permits one new request with the failure category. No expected answer or model transcript enters the retry. Only validated output text is retained alongside attempt hashes and counters. Latency sums CLI calls and excludes local setup and decoding.

### Optional MCP experiment

```sh
node bench/codec/transport-report.mjs
node bench/codec/transport.mjs --local
node bench/codec/transport-report.mjs --local
```

The first command validates published measurements. Run the local input trials before the local transport trial. Ten live controls cover two questions. The [stdio server](stdio.mjs) exposes a single read-only tool restricted to the uniform and small public fixtures. The harness passes a temporary [Claude Code MCP configuration](https://code.claude.com/docs/en/mcp) to that process only. It implements a limited [tools interface](https://modelcontextprotocol.io/specification/2025-11-25/server/tools), with no resource browsing, shell execution, arbitrary filenames or user-controlled network access.

The two scored deliveries put the selected payload inline or retrieve it with one tool call. Three controls isolate the impact of enabling the tool with the same payload, omitting the payload, and inserting just the JSON argument. Request deltas are contextual estimates, not a general tokenizer. Actual billed input categories and latency include the additional turn. Cost is the CLI estimate, not a subscription charge. The SDK is only required by these experiments. Do not install the fixture server as a general-purpose integration.

### Decisions

- **Input** — Keep the measured, reversible TOON table path in the local harness. Prefer projected JSON otherwise. [Input results](../../evidence/m4-inbound.md).
- **Output** — Keep the verified report experiment. Do not require TOON for arbitrary model output. [Output results](../../evidence/m4-outbound.md).
- **MCP** — Drop from the shipping path. Both tasks cost more with the adapter and each required an extra turn. Retain the test server for reproducibility. [Transport results](../../evidence/m4-transport.md).
