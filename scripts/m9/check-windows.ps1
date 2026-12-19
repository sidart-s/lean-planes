# Inspect a packaged Windows build. Do not run unsigned code or change policy.
[CmdletBinding()]
param(
    [string]$PackageDir = (Join-Path $PSScriptRoot '../../native/dist/windows-build'),
    [switch]$RunParity,
    [ValidatePattern('^[0-9a-fA-F]{40}$')][string]$SignerThumbprint
)
$ErrorActionPreference = 'Stop'
$dir = (Resolve-Path -LiteralPath $PackageDir).ProviderPath
$exe = Join-Path $dir 'lean-engine.exe'
$manifest = Get-Content -LiteralPath (Join-Path $dir 'manifest.json') -Raw | ConvertFrom-Json
if ($manifest.version -ne 1 -or $manifest.file -cne 'lean-engine.exe' -or
    $manifest.platform -cne 'win32' -or $manifest.arch -cne 'x64') {
    throw 'Expected a Windows x64 v1 package.'
}
if ((Get-Item -LiteralPath $exe).Attributes -band [IO.FileAttributes]::ReparsePoint) {
    throw 'Engine must be a regular file.'
}
$hash = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
if ($hash -ne $manifest.sha256) { throw 'Executable hash mismatch. Package after signing.' }
$signature = Get-AuthenticodeSignature -LiteralPath $exe
[pscustomobject]@{
    File = $exe
    SHA256 = $hash
    Signature = $signature.Status
    Signer = $signature.SignerCertificate.Subject
    Thumbprint = $signature.SignerCertificate.Thumbprint
} | Format-List
if ($signature.Status -ne 'Valid') {
    throw 'A valid trusted Authenticode signature is required for this check. No executable launched.'
}
if ($RunParity) {
    if (!$SignerThumbprint -or $signature.SignerCertificate.Thumbprint -ne $SignerThumbprint) {
        throw 'Supply the expected publisher certificate thumbprint from a trusted source.'
    }
    & node (Join-Path $PSScriptRoot '../../bench/m9/windows.mjs') --native-dir $dir
    if ($LASTEXITCODE -ne 0) { throw 'Native parity check failed.' }
}
