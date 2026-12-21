# Current handoff · 2026-12-21 · v0.6.0

The [six-repository rerun](bench/production/fresh40/rerun/RESULTS.md) verified 36/40 automatically (90%) on the same cohort. Seven prior failures passed and one Markdown task regressed. All 36 approvals passed independent replay with 12,455 checks. The offline audit and five adapter and import tests passed. Keep human approval. Windows signing and macOS remain pending.

The [six-repository validation](bench/production/fresh40/RESULTS.md) verified 30/40 fresh tasks automatically (75%), six short of the 90% target. All 30 passed independent replay with 7,512 checks. The offline audit reproduced the totals. Keep approval supervised. Windows signing and macOS remain pending.

The [automated recovery](bench/production/recovery/RESULTS.md) raised cumulative verification from 34/40 to 37/40 (92.5%) on the known cohort. Three fresh repairs passed all gates. Assisted edits are excluded. Keep human approval, Windows signing and macOS pending.

See [verification results](PLAN.md) and the [worktree pilot](bench/m19/RESULTS.md). Use the JavaScript plugin with supervised acceptance and serial execution. Main is protected and the unsigned Windows build passed. Trusted signing still requires SignPath credentials, an approved publisher and separate review. macOS was excluded from this pass.

## Earlier handoff · 2026-12-19 · local v0.5.0

Current M12 status is in [PLAN.md](PLAN.md#m12--cross-platform-distribution-and-mods). Windows GNU and Linux lifecycle tests passed. Visual Studio Build Tools and SDK installed. Application Control blocked the MSVC build scripts and the unsigned cross-built engine. macOS, trusted signing and publication remain open.

## Earlier verification notes

M12 Windows build and signing pipeline implemented locally. See [SignPath setup](signpath/README.md). Signing defaults off. No service credentials, account changes, pushes or publishing. Local validation passed actionlint and 5 M12 tests. The MSVC toolchain and an approved signing identity are still outstanding.

See PLAN.md for the current verification record. P2-review replaces the native Advisor workflow. The plugin uses the independent reviewer, optional Rust search and review validation, and six cockpit palettes. Automated plugin tests passed 30/30. Linux Docker passed 3 Rust tests and 11 required integration tests. The Windows fallback suite passed 129 with 2 skipped (junction permissions and required native test). Two headless probes and three interactive Sonnet-to-Opus reviews returned the expected decisions after fixing dispatch and /clear. P1 was restored. Smart App Control is on and native parity requires a signed build. The user chose offline checks only for the repository diff. See [verification record](evidence/review-windows.md). No push or release.

The Windows package is retained in native/dist/windows-build outside auto-discovery because Application Control blocked it. Keep OS controls enabled. The tested Linux package is in native/dist/linux-x64. Windows can opt in with node scripts/m7/cli.mjs search-docker SYMBOL. The package environment override was removed and executable filenames now follow the platform. Earlier notes below describe the original staged work only.

## Historical handoff

# STATE — M9 Optional Rust engine (branch codex/m9-native-engine, HEAD 48fb1ad)

Updated 2026-12-19. No commits, pushes or branch switches. UI skin files (themes/, scripts/statusline.mjs, hooks/*, tests/cockpit.test.mjs, types, tests/lean.test.ts) not edited this session; tests/cockpit.test.mjs 4/4 pass.

## Toolchain
- Host: Rust/Cargo 1.100.1, Clippy, Rustfmt installed. Windows Application Control blocks Cargo build scripts (error 4551), so host `cargo build` is unusable. Do not disable security settings.
- Use Docker image `lean-planes-m9:local` (rust 1.88 = MSRV, Node 24, git, mingw target). Clippy and rustfmt are absent from the image; add them in a throwaway container with `rustup component add clippy rustfmt`. First build needs network for crates.io.
- Command (Git Bash, from repo root):
  `MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W):/project" -v lp_cargo_target:/project/native/target -v lp_cargo_reg:/usr/local/cargo/registry -w /project lean-planes-m9:local sh -c 'git config --global --add safe.directory "*"; (cd native && cargo test --locked && cargo build --release --locked); node scripts/m9/pack.mjs native/target/release/lean-engine; LEAN_M9_REQUIRED=1 node --test bench/m9.test.mjs; rm -rf native/dist/linux-x64'`
- The engine built there is a Linux ELF; it cannot run on the Windows host. Host verification is the JavaScript fallback.

Lint (throwaway container): `cargo clippy --locked --all-targets -- -D warnings` clean; `cargo fmt --check` reports 14 diffs (compact style, no rustfmt.toml; not reformatted, needs a user decision). Host cargo is not on the Git Bash/PowerShell PATH in this session.

## Done this session
- search.rs:94 E0308 reproduced, fixed (`Value::Array(results)`), `cargo test` 2/2.
- scripts/m9/index.mjs written: strict v1 validation before dispatch, JS reference (search, summary via reportData), native dispatch with manifest.json (version, sha256, platform, arch) check, fallback with `reason`, `frame`, `searchRepo`, `executable`. scripts/m9/pack.mjs writes the manifest. native/.gitignore now ignores /dist/.
- bench/m9.test.mjs:25 corrected (🚀.js is a valid hit, matching M7 query).
- Results: container required run 6/6 (engine rust); host fallback 5 pass + 1 skip; bench/*.test.mjs 114 pass, 1 skip. tests/lean.test.ts imports 'claude-code/testing' (also at HEAD); it is meant to run through `claude plugin test` via scripts/check.mjs, so a plain `node --test` failure is expected and unrelated.

## Next
1. Ask the user to approve `bash scripts/codex-review.sh 48fb1ad` (sends diff to Codex, uses quota); stage new files first. Tick M9.1 in PLAN.md only after review findings are handled.
2. Run clippy/rustfmt (add components to a container image, or fix host error 4551 legitimately).
3. M9.2 benchmark: cold start, latency, peak memory, parity on bench/m9/fixtures.ts `workload()`. Note native summary still pays JS attempt building.
4. Later: M9.3 incremental index, M9.4 telemetry, M9.5 packaging (Windows exe blocked by policy until signed or allowed).

## Trust notes for M9.5
- manifest.json sits beside the binary, so its sha256 catches corruption, not substitution. LEAN_M9_PACKAGE_DIR lets an environment point dispatch at its own matching pair. Pin the expected hash outside the package directory, or drop the env var.
- pack.mjs writes file: lean-engine even on Windows (binary is lean-engine.exe); nothing reads that field yet.

## Open decision
- bench/m9.test.mjs:25 changed to expect 🚀.js (M7 parity, é is an ASCII-word boundary). Alternative: Unicode-aware word boundaries in word() and the JS regex, which would diverge from M7 on non-ASCII text.

## Review status (2026-12-19)
- M10 work committed locally as 4acf83a (not pushed); PLAN.md header now says Current milestone M9 so codex-review.sh finds the M9 criteria. M9 files and STATE.md are staged, nothing untracked.
- `bash scripts/codex-review.sh 4acf83a` got past its checks but failed with exit 127: `codex` is not installed or not on PATH. Review NOT done; M9.1 stays unticked. Install/authenticate the Codex CLI, then rerun that command.
