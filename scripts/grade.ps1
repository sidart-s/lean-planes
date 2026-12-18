<#
.SYNOPSIS
  Deterministic grader for "fix a bug with a reproducer test". Run it in the repo, on the task branch.
  Writes one line to ~/.claude/lean-planes/grades.jsonl, which /lean report reads. Exit 0 = pass.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File <lean-planes>/scripts/grade.ps1 -ExperimentId P1-baseline -AttemptId "<from /lean status>" -Target "pytest tests/test_dates.py::test_leap_day" -Suite "pytest -q" -Lint "ruff check ."
#>
param(
  [Parameter(Mandatory)][string]$Target,   # runs only the reproducer test
  [Parameter(Mandatory)][string]$Suite,    # runs the whole suite
  [string]$Lint = '',                      # lint or typecheck; empty skips it
  [string]$Base = 'origin/main',
  [int]$MaxLines = 200,
  [int]$MaxFiles = 8,
  [string]$ExperimentId,
  [string]$AttemptId,
  [string]$TaskId = $env:LEAN_PLANES_TASK_ID,
  [switch]$ProveRed                        # also show the reproducer fails on $Base (needs deps there)
)

if ([bool]$ExperimentId -ne [bool]$AttemptId -or ($PSBoundParameters.ContainsKey('TaskId') -and !$AttemptId)) {
  throw 'Supply both ExperimentId and AttemptId from /lean status.'
}
$repoId = git rev-parse --path-format=absolute --git-common-dir
$branch = git branch --show-current
if (!$TaskId) { $TaskId = $branch }
if ($AttemptId -and (!$repoId -or !$TaskId)) { throw 'Missing repository or task identity.' }

function Test-Command([string]$command, [string]$where = '.') {
  if (-not $command) { return $true }
  Push-Location $where
  try { cmd /c "$command >nul 2>&1"; return ($LASTEXITCODE -eq 0) } finally { Pop-Location }
}

# Compare the merge base with the working tree, so uncommitted work is graded too
$mb = (git merge-base $Base HEAD)
if (-not $mb) { Write-Error "No merge base with $Base"; exit 2 }
$testPath = '(?i)(^|/)(tests?|spec|__tests__)/|[._-](test|spec)s?\.[a-z]+$'
$files    = @(git diff --name-only $mb)
$added    = @(git diff -U0 $mb | Where-Object { $_ -match '^\+[^+]' })
$lines    = 0
git diff --numstat $mb | ForEach-Object {
  $x = $_ -split "`t"
  if ($x[0] -match '^\d+$') { $lines += [int]$x[0] + [int]$x[1] }
}
$deletedTests = @(git diff --diff-filter=D --name-only $mb | Where-Object { $_ -match $testPath })

$checks = [ordered]@{
  target_passes    = Test-Command $Target
  suite_passes     = Test-Command $Suite
  lint_passes      = Test-Command $Lint
  test_touched     = @($files | Where-Object { $_ -match $testPath }).Count -gt 0
  no_new_skips     = @($added | Where-Object { $_ -match '(?i)(\.skip\(|@skip|mark\.skip|\bxit\(|\bxdescribe\(|t\.Skip\(|@Disabled|@Ignore|#\[ignore\])' }).Count -eq 0
  no_deleted_tests = $deletedTests.Count -eq 0
  size_ok          = ($files.Count -le $MaxFiles) -and ($lines -le $MaxLines)
}

if ($ProveRed) {
  $head = git rev-parse HEAD
  $tree = Join-Path ([IO.Path]::GetTempPath()) ("grade-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
  git worktree add -q --detach $tree $Base 2>$null
  $tests = @($files | Where-Object { $_ -match $testPath })
  if ($tests.Count) { git -C $tree checkout $head -- @tests 2>$null }
  $checks['red_on_base'] = -not (Test-Command $Target $tree)
  git worktree remove --force $tree 2>$null
}

$pass = -not ($checks.Values -contains $false)
$record = [ordered]@{
  ts     = (Get-Date).ToString('o')
  repo   = (git rev-parse --show-toplevel)
  branch = $branch
  pass   = $pass
  files  = $files.Count
  lines  = $lines
  checks = $checks
}
if ($AttemptId) {
  $record.repoId = $repoId
  $record.taskId = $TaskId
  $record.experimentId = $ExperimentId
  $record.attemptId = $AttemptId
}
$dir = Join-Path $env:USERPROFILE '.claude\lean-planes'
New-Item -ItemType Directory -Force $dir | Out-Null
Add-Content -Path (Join-Path $dir 'grades.jsonl') -Value ($record | ConvertTo-Json -Compress -Depth 4) -Encoding UTF8

$checks.GetEnumerator() | ForEach-Object { '{0,-17} {1}' -f $_.Key, $(if ($_.Value) { 'PASS' } else { 'FAIL' }) }
"files $($files.Count)/$MaxFiles  lines $lines/$MaxLines"
"OVERALL: $(if ($pass) { 'PASS' } else { 'FAIL' })"
exit $(if ($pass) { 0 } else { 1 })
