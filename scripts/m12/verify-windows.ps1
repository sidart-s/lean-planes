# Only a verified package may reach the signed-artifact upload step.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$SignedDir,
    [Parameter(Mandatory)][ValidatePattern('^[0-9a-fA-F]{64}$')][string]$BuildDigest,
    [Parameter(Mandatory)][ValidatePattern('^[0-9a-fA-F]{40}$')][string]$SignerThumbprint,
    [string]$OutputDir = (Join-Path $PSScriptRoot '../../native/dist/m12-signed')
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if (Test-Path -LiteralPath $OutputDir) { throw 'Choose a new output directory.' }
$items = @(Get-ChildItem -LiteralPath $SignedDir -Force)
if ($items.Count -ne 1 -or $items[0].Name -cne 'lean-engine.exe' -or
    $items[0].PSIsContainer -or ($items[0].Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw 'Signing output must contain exactly lean-engine.exe.'
}
$file = $items[0].FullName
$digest = & node "$PSScriptRoot/image.mjs" signed $file
if ($LASTEXITCODE -or $digest -ne $BuildDigest) { throw 'Signed image differs from the tested build.' }
$auth = Get-AuthenticodeSignature -LiteralPath $file
if ($auth.Status -ne 'Valid' -or $auth.SignerCertificate.Thumbprint -ne $SignerThumbprint -or
    !$auth.TimeStamperCertificate) { throw 'Untrusted, unexpected or untimestamped signature.' }

# Regenerate the manifest after signing. Never copy the pre-sign hash.
& node "$PSScriptRoot/../m9/pack.mjs" $file $OutputDir
if ($LASTEXITCODE) { throw 'Signed packaging failed.' }
& "$PSScriptRoot/../m9/check-windows.ps1" -PackageDir $OutputDir -SignerThumbprint $SignerThumbprint -RunParity
