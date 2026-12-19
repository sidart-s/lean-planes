param([switch]$Replay)
$ErrorActionPreference = 'Stop'
$dashboard = Join-Path $PSScriptRoot '../native/dist/dashboard/lean-dashboard.exe'
if (!(Test-Path -LiteralPath $dashboard)) {
    $dashboard = Join-Path $PSScriptRoot '../native/dashboard/target/release/lean-dashboard.exe'
}
if ($Replay) {
    & $dashboard '--replay' (Join-Path $PSScriptRoot '../native/dashboard/replay.json')
} else {
    $prior = $env:LEAN_DASH_NODE
    $oldPath = $env:Path
    try {
        $node = Get-Command node.exe -All | Where-Object {
            $version = & $_.Source --version 2>$null
            $version -match '^v24\.'
        } | Select-Object -First 1
        if (!$node) { throw 'Node 24 required for live dashboard.' }
        $env:LEAN_DASH_NODE = $node.Source
        $env:Path = (Split-Path $node.Source) + ";" + $oldPath
        & $dashboard '--bridge' (Join-Path $PSScriptRoot 'dashboard.mjs')
    } finally {
        $env:Path = $oldPath
        $env:LEAN_DASH_NODE = $prior
    }
}
