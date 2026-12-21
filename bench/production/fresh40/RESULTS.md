# Fresh multi-repository repair validation

**30/40 (75%)** passed automatically. The 90% target required 36 verified repairs. The run fell short by 6.

| Repository | Assigned | First attempt | After Sonnet retries | After Opus recovery | Final rate |
|---|---:|---:|---:|---:|---:|
| xmltodict | 10 | 8 | 8 | 8 | 80.0% |
| bottle | 9 | 6 | 6 | 6 | 66.7% |
| jmespath.py | 2 | 1 | 2 | 2 | 100.0% |
| sqlparse | 6 | 4 | 6 | 6 | 100.0% |
| markdown | 3 | 1 | 3 | 3 | 100.0% |
| packaging | 10 | 4 | 4 | 5 | 50.0% |
| Total | 40 | 24 | 29 | 30 | 75.0% |

## What failed

All ten remaining proposals failed tests again in isolated containers. Packaging accounted for five failures, Bottle three and xmltodict two. Failures included exception messages, dependency resolution calls, HTTP caching, namespace preservation and a missing module-level helper. The edit rules limit repairs to existing definitions, which can prevent changes to module-level APIs.

The pytest adapter looked for short error messages after a separator in failure summaries. In seven of ten final failure replays, pytest put the useful details on other lines. The runner would supply only a generic diagnostic for that output. This is a limitation of the validation adapter. Its effect on the score is unknown. Capture bounded assertion details in a future run and validate on a new cohort. See [diagnostic replay](diagnostics.jsonl).

## Evidence and limits

All 40 assignments stayed in the denominator. The first stage allowed up to three Sonnet proposals. A second stage gave each unresolved task up to three new Opus proposals. Separate Opus calls evaluated candidates that passed their complete selected test module. Recovery added one verified task. No developer edits or prior More Itertools repairs counted.

The runner recorded 102 proposals and 135 total calls. Recorded API-equivalent usage was $4.5418. This is a usage estimate for Claude Pro. An initial Docker identifier error interrupted testing before any verdicts. All four initial writer outputs were reused and counted once.

The independent replay covered 7,512 passing checks across verified tasks. These include repeated tests at different revisions. The runner checks the changed test module, not every project test. Original doctests were checked for preservation. Every candidate had to match its reference test count with no skipped tests and receive an exact approval.

The benchmark uses historical Python changes that fit one source file, one test module and existing definitions. The screen considered 131 candidates, required a failing parent and passing reference, and selected round-robin across eligible repositories after filtering security-related titles. Source files were checked against their Git revisions. Writers saw commit titles, target names, original definitions, import context, failing test names and bounded retry diagnostics. They did not receive reference patches or test files.

These revisions were unseen in the prior benchmark. Public training exposure is unknown, and some tasks touch the same functions at different revisions. The previous 37/40 result used a tuned More Itertools cohort and a unittest harness. This run used pytest with an adapted local runner, so the two rates are descriptive. Keep approval supervised. Windows signing and macOS were outside scope.

## Task ledger

| Upstream change | Task | Proposals | Final outcome |
|---|---|---:|---|
| [bottle 457a8fa82f](https://github.com/bottlepy/bottle/commit/457a8fa82f2c96d18c6f5934288387ad83ac12fa) | fix: etag handling in static_file() | 6 | tests |
| [bottle e3d8e71107](https://github.com/bottlepy/bottle/commit/e3d8e71107a05f96dd57f8a848cef2d7cfc6e6fd) | fix: Route.__repr__ and Route.get_undecorated_callback exceptions. | 6 | tests |
| [bottle d1f2ab570d](https://github.com/bottlepy/bottle/commit/d1f2ab570d437184c025247a98ea4b6f3d5b8b6e) | fix #1251: Deprecation warning for imp module. | 6 | tests |
| [packaging 8c37b0476f](https://github.com/pypa/packaging/commit/8c37b0476f9406aa4578b853bbbcf7af1967d703) | fix(licenses): Reject non-ASCII LicenseRefs before normalization (#1481) | 6 | tests |
| [packaging bddb69038b](https://github.com/pypa/packaging/commit/bddb69038b25b974bdf27d06d500dc05b1f8f97e) | fix(markers): reject strings for extras and dependency_groups (#1507) | 6 | tests |
| [packaging 2d57ce2b15](https://github.com/pypa/packaging/commit/2d57ce2b15a85be2c2b07ad5831ed4921429edcb) | refactor(dependency-groups): validate includes before resolving (#1439) | 6 | tests |
| [packaging 959bb79c06](https://github.com/pypa/packaging/commit/959bb79c06cb883bf1ecd1ddc94a079294907e0f) | fix(dependency-groups): collect errors from sibling includes after a first parse error (#1411) | 6 | tests |
| [packaging d17cfaf0b7](https://github.com/pypa/packaging/commit/d17cfaf0b77a5690f03087359e7c8d665a3c728d) | perf(parser): avoid literal_eval for plain marker strings (#1429) | 6 | tests |
| [xmltodict 45a3cd2166](https://github.com/martinblech/xmltodict/commit/45a3cd2166d5d1281cf8dc65d6d050e5a5cb008c) | fix(unparse): reject control characters in comments (#452) | 6 | tests |
| [xmltodict a6bf885947](https://github.com/martinblech/xmltodict/commit/a6bf885947ca5a42dc112b75fc4b87a3d529612b) | fix(unparse): preserve exact namespace URI keys (#431) | 6 | tests |
| [bottle 90bd4aa743](https://github.com/bottlepy/bottle/commit/90bd4aa7439419186a85446f2aa05c23e3ba7103) | implement json.enable and json.dump_func configs | 1 | First attempt |
| [bottle b73bd1db5b](https://github.com/bottlepy/bottle/commit/b73bd1db5b7a915cf6a78656955c4059f58195ae) | fix: If-Modified-Since should be ignored if If-None-Match is present. | 1 | First attempt |
| [bottle da7e372f21](https://github.com/bottlepy/bottle/commit/da7e372f215cb530e537123e471616300336cde7) | fix: Anonymous route wildcards with filter | 1 | First attempt |
| [bottle ee61a68e84](https://github.com/bottlepy/bottle/commit/ee61a68e8409ca3d57ae66f49f5f18a975a7d687) | Fix #1350: Serve compressed files as is in static_file() | 1 | First attempt |
| [bottle eb1982ea22](https://github.com/bottlepy/bottle/commit/eb1982ea22937a042f5a6e98c5709f779a8fd66c) | Fix handling of empty If-Modified-Since header for static files | 1 | First attempt |
| [bottle 4ba312fa33](https://github.com/bottlepy/bottle/commit/4ba312fa335b67406890454eb57f20f5051387ae) | Don't mutate headers dict passed into static_file() | 1 | First attempt |
| [jmespath.py cefe47c52c](https://github.com/jmespath/jmespath.py/commit/cefe47c52c33c684a06ba43a8245ba118ca52408) | Raise LexerError on invalid numbers | 1 | First attempt |
| [jmespath.py 732518a932](https://github.com/jmespath/jmespath.py/commit/732518a93285e1af8a380156280d79412c36be35) | Use singular argument when expected arity is 1 | 3 | Sonnet retry |
| [markdown 17e01d7f2c](https://github.com/Python-Markdown/markdown/commit/17e01d7f2c22e31a9e1a5b83754436a9eff9ea35) | Match the mailto scheme of an auto-mail link in any case | 2 | Sonnet retry |
| [markdown 7d0d95ab1a](https://github.com/Python-Markdown/markdown/commit/7d0d95ab1aab67c2a944b63debabff10e2dcdade) | Stop list nesting short of the recursion limit | 2 | Sonnet retry |
| [markdown 59f6dbc53b](https://github.com/Python-Markdown/markdown/commit/59f6dbc53bf4688c66ca832abb66c6a424f0626f) | Fix uneven backtick handling | 1 | First attempt |
| [packaging 8efde605cc](https://github.com/pypa/packaging/commit/8efde605cc2666f4ab75e028b578b395ba288401) | fix(dependency-groups): report self-inclusion for unnormalized spellings (#1519) | 1 | First attempt |
| [packaging 31b2d01319](https://github.com/pypa/packaging/commit/31b2d0131910196c9ef494a6ce2d0b12354efad6) | fix(dependency-groups): collect includes from malformed groups (#1492) | 1 | First attempt |
| [packaging 2c87a33f66](https://github.com/pypa/packaging/commit/2c87a33f665828b7aa0f650b1b50243b3ab95695) | fix(licenses): canonicalize_license_expression mangling case-distinct LicenseRef identifiers (#1412) | 1 | First attempt |
| [packaging 55cbf1b942](https://github.com/pypa/packaging/commit/55cbf1b9426f44455fa1a9e0836f1fc082cc8452) | fix(ranges): stop unbounded bounds sorting above each other (#1392) | 6 | Opus recovery |
| [packaging fe18f139c5](https://github.com/pypa/packaging/commit/fe18f139c5b3d73cd9fdd9b25f1eda1b6fd7ba15) | fix(requirements): normalize invalid specifier errors (#1332) | 1 | First attempt |
| [sqlparse f66d12c245](https://github.com/andialbrecht/sqlparse/commit/f66d12c245412f28c58f045b646eb53c0e691b8b) | Fix get_real_name for names with more than two dotted parts (#332) | 1 | First attempt |
| [sqlparse 111b35cffc](https://github.com/andialbrecht/sqlparse/commit/111b35cffcfe44b16fbdd27507f165bafd52a2a1) | Fix function grouping skipped for lowercase 'as' in CREATE TABLE AS SELECT | 1 | First attempt |
| [sqlparse e03b74e608](https://github.com/andialbrecht/sqlparse/commit/e03b74e608b71dd06824c2cb42421c0d790248e3) | Fix Function.get_parameters(), add Funtion.get_window() | 3 | Sonnet retry |
| [sqlparse dc2329d07d](https://github.com/andialbrecht/sqlparse/commit/dc2329d07df3b475f2190d3711396691d705fb9a) | Support TypedLiterals in get_parameters | 2 | Sonnet retry |
| [sqlparse 403de6fc64](https://github.com/andialbrecht/sqlparse/commit/403de6fc648ac4e012b60b49161c3f5f36dc944a) | Fixed bad parsing of create table statements that use lower case | 1 | First attempt |
| [sqlparse 7de1999a0a](https://github.com/andialbrecht/sqlparse/commit/7de1999a0af9dbbd09f0afb3a50383ad91c22c4c) | CREATE TABLE tbl AS SELECT should return get_alias() for its column | 1 | First attempt |
| [xmltodict 596b898258](https://github.com/martinblech/xmltodict/commit/596b898258103209aab067429ec246bf8c665ab9) | fix(unparse): preserve force_list text (#456) | 1 | First attempt |
| [xmltodict 93b377838f](https://github.com/martinblech/xmltodict/commit/93b377838f02e46a0a449868580ea2bed0dbcbef) | feat(parse): accept iterators of XML chunks (#448) | 1 | First attempt |
| [xmltodict 5fb7810c6f](https://github.com/martinblech/xmltodict/commit/5fb7810c6f258d30afaa9165d77cec1bf84c92fe) | fix(unparse): use a colon for XML namespace prefixes (#450) | 1 | First attempt |
| [xmltodict 9957c2c9c9](https://github.com/martinblech/xmltodict/commit/9957c2c9c993ab333896f0390bfcd6040c16ac5c) | fix: preserve attribute local name when namespace prefix is empty (#419) | 1 | First attempt |
| [xmltodict 2630ca674d](https://github.com/martinblech/xmltodict/commit/2630ca674d6ad8e7361d0868af15e39f5119d501) | fix(streaming): keep postprocessor calls for discarded comments | 1 | First attempt |
| [xmltodict 15bff76347](https://github.com/martinblech/xmltodict/commit/15bff7634781bdd70ab1e94c7f4aa69fe260f1b2) | fix(unparse): preserve carriage returns (#432) | 1 | First attempt |
| [xmltodict 702f757688](https://github.com/martinblech/xmltodict/commit/702f757688db43de2c1dbc47709ed9de7ad01135) | fix(parse): preserve missing-key dict values (#435) | 1 | First attempt |
| [xmltodict 57bc91d66c](https://github.com/martinblech/xmltodict/commit/57bc91d66cf99202744a4dd270a97b39418b4bea) | fix(unparse): preserve mapping values (#433) | 1 | First attempt |

Failure labels describe the last proposal. A duplicate repeats an earlier candidate and gets no new review. A review rejection counts as failure even when the tests pass.

Run `node report.mjs` from the evidence folder to verify the recorded calls, controls, retries, verdicts and replay digests without model calls. See [results.json](results.json) for the per-task totals.
