# Local build only. No signing credentials, uploads or releases.
[CmdletBinding()]
param([string]$OutputDir = (Join-Path $PSScriptRoot '../../native/dist/m12-unsigned'))

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).ProviderPath
$target = 'x86_64-pc-windows-msvc'
$toolchain = "1.88.0-$target"
if ($env:OS -ne 'Windows_NT') { throw 'Use Windows x64 with MSVC Build Tools.' }
if (Test-Path -LiteralPath $OutputDir) { throw 'Choose a new output directory.' }
$output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDir)
Push-Location $root
try {
    & node -e "if(process.arch!=='x64'||Number(process.versions.node.split('.')[0])<24)process.exit(1)"
    if ($LASTEXITCODE) { throw 'Node 24+ x64 is required.' }
    $installed = & rustup toolchain list
    if ($LASTEXITCODE -or !($installed -match "^$([regex]::Escape($toolchain))(\s|$)")) {
        throw "Install $toolchain with rustup and the Visual Studio C++ x64 build tools."
    }
    $cargoArgs = @('--manifest-path','native/Cargo.toml','--target',$target,
                   '--target-dir','native/target','--locked','--workspace')
    & rustup run $toolchain cargo test @cargoArgs
    if ($LASTEXITCODE) { throw 'Rust tests failed.' }
    & rustup run $toolchain cargo build --release @cargoArgs
    if ($LASTEXITCODE) { throw 'MSVC release build failed.' }
    $exe = "native/target/$target/release/lean-engine.exe"
    & node scripts/m12/image.mjs unsigned $exe
    if ($LASTEXITCODE) { throw 'Unexpected architecture or unsigned image layout.' }
    & node scripts/m9/pack.mjs $exe $output
    if ($LASTEXITCODE) { throw 'Unsigned packaging failed.' }
    & node bench/m9/windows.mjs --native-dir $output
    if ($LASTEXITCODE) { throw 'Unsigned native parity failed.' }
} finally {
    Pop-Location
}
