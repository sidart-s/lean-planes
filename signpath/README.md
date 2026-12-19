# M12 Windows x64 build and signing

The [workflow](../.github/workflows/windows-native.yml) is manual. It has no push, tag, schedule, release or pull-request trigger. It has no permission to write repository contents. Local tests never call SignPath. Running the workflow later will transfer the unsigned executable to GitHub Actions as a workflow artifact. Selecting signing also sends that artifact to SignPath. Neither job creates a GitHub Release or publishes a package. On a public repository, workflow artifacts may be downloadable by other users. Treat an eventual dispatch as a disclosure decision.

## Local checks

Use Node 24 and PowerShell 7 from the checkout root. These checks need no token, Docker or private key.

```powershell
node --test bench/m12.test.mjs bench/m9.test.mjs bench/review.test.mjs
actionlint .github/workflows/windows-native.yml
```

The M12 tests exercise the image comparison with synthetic PE structures. On Windows they also check that unexpected files, modified images, invalid signatures and output collisions stop verification. Synthetic certificate bytes never establish trust.

To build on a Windows x64 machine with Visual Studio C++ Build Tools and the Windows SDK, install the pinned Rust toolchain and run the local build. The runner uses the same commands.

```powershell
rustup toolchain install 1.88.0-x86_64-pc-windows-msvc --profile minimal --no-self-update
./scripts/m12/build-windows.ps1
```

The script uses the committed Cargo lockfile, tests the workspace and checks search, summary and review behavior against JavaScript. Falling back to JavaScript fails the native check. It writes a staging package in `native/dist/m12-unsigned`, outside automatic discovery. An existing output directory stops the script. Use `-OutputDir` with a fresh path for another build. Smart App Control may reject locally built dependency scripts or unsigned binaries. Leave it enabled.

## Future SignPath configuration

This section describes setup for an approved project. The checkout contains no account, certificate, token or enabled signing service.

1. Confirm [SignPath Foundation eligibility](https://signpath.org/terms) or use an existing organization. Complete the provider's identity, project and policy requirements before requesting signatures.
2. In SignPath, link the GitHub.com trusted build system to the repository. Configure the GitHub App and origin checks according to the [GitHub integration guide](https://docs.signpath.io/trusted-build-systems/github). Limit production signing to this repository, this workflow, the protected default branch and reviewed changes. Require a signing approver.
3. Register [windows-x64.xml](windows-x64.xml) as the artifact configuration. The unsigned GitHub artifact is a ZIP with one root file named `lean-engine.exe`. Configure a trusted, timestamped Authenticode signature. The verifier expects a single appended PKCS#7 signature. Multiple or nested signing layouts need separate validation.
4. Protect the default branch and create the GitHub environment `signpath-production`. Restrict it to the default branch, require reviewer approval and prevent self-approval where available. Protect changes to the workflow, build scripts, tests, native source, Cargo lockfile and signing configuration. The YAML names the environment but cannot provision these protections.
5. Set the following values in that environment. Keep the submitter token out of repository-level secrets, logs and local files.

| Setting | Kind | Value |
|---|---|---|
| `SIGNPATH_API_TOKEN` | Secret | SignPath submitter token scoped to the intended signing policy |
| `SIGNPATH_ORGANIZATION_ID` | Variable | SignPath organization ID |
| `SIGNPATH_PROJECT_SLUG` | Variable | Approved project slug |
| `SIGNPATH_SIGNING_POLICY_SLUG` | Variable | Policy for the Windows release certificate |
| `SIGNPATH_ARTIFACT_CONFIGURATION_SLUG` | Variable | Slug of the registered ZIP configuration |
| `SIGNPATH_SIGNER_THUMBPRINT` | Variable | Expected certificate thumbprint, 40 hexadecimal characters without spaces, verified independently with the provider |

The thumbprint identifies the signing certificate. File integrity uses SHA-256. Update the thumbprint through review on certificate rotation. Never derive the expected value from an unverified download.

## Future manual run

After separate authorization to share artifacts, run **Windows native engine** with signing unchecked first. This retains only the unsigned executable for three days. The pre-sign manifest stays out of the ZIP.

For an approved signing run, select the protected default branch and enable **Request SignPath signing**. The protected job receives the exact artifact ID and normalized image digest from the build in that run. The token is passed only to the pinned signing action. Approve the intended request within the one-hour wait window. Confirm repository, commit, artifact and policy in SignPath.

The [verifier](../scripts/m12/verify-windows.ps1) rejects unexpected files and compares the returned executable against the tested image, excluding only the PE checksum, certificate directory and appended certificate. It then checks Windows signature trust, signer and timestamp, generates a new manifest over the signed bytes, rechecks the package and runs four native parity checks. The final workflow artifact contains `lean-engine.exe` and `manifest.json` for seven days. No installer runs.

## Recheck a downloaded package

Obtain the approved thumbprint independently. Extract the verified package to a fresh directory and set `$expectedPublisherThumbprint` before running this command.

```powershell
./scripts/m9/check-windows.ps1 -PackageDir ./candidate -SignerThumbprint $expectedPublisherThumbprint -RunParity
```

A failure means stop and keep the current installation. The workflows and scripts do not replace the active package, change Windows trust settings, or modify Claude settings. A signed package still needs a separate rollout decision.
