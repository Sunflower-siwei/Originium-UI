# Build a QA-only launcher, exercise its real link and resource handling, and
# leave an unrelated file in place until its survival has been checked.
[CmdletBinding()]
param([switch]$Offline)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path -LiteralPath "$PSScriptRoot\..").Path
$kit = Join-Path $repo 'artifacts\windows-qa'
$mock = Join-Path $kit 'mock-user'
$root = Join-Path $mock 'Local\OriginiumUI'
$program = Join-Path $kit 'Originium.exe'
$launcher = Join-Path $root 'Originium.exe'
$fallback = Join-Path $mock 'fallback.txt'
$stock = 'shell:AppsFolder\OpenAI.Codex_2p2nqsd0c76g0!App '
function Assert-Result([bool]$ok, [string]$message) {
    if (!$ok) { throw $message }
}
function Invoke-TestLauncher([string]$exe, [string[]]$paramsList) {
    $child = Start-Process -FilePath $exe -ArgumentList $paramsList -WindowStyle Hidden -PassThru -Wait
    Assert-Result ($child.ExitCode -eq 0) ("Failed " + $paramsList[0] + " with exit code " + $child.ExitCode)
}
foreach ($item in @((Join-Path $repo 'artifacts'), $kit, $mock)) {
    if (Test-Path -LiteralPath $item) {
        Assert-Result (!(Get-Item -LiteralPath $item -Force).LinkType) 'Unexpected linked test directory'
    }
}
if (Test-Path -LiteralPath $mock) {
    $existing = @(Get-ChildItem -LiteralPath $mock -Recurse -Force)
    if ($existing | Where-Object { $_.LinkType -or !$_.PSIsContainer }) {
        throw 'Use a clean checkout for the QA run. Prior test files were preserved.'
    }
}
& (Join-Path $repo 'windows\build.ps1') -QA -Offline:$Offline
Invoke-TestLauncher $program @('--install','--quiet')
Invoke-TestLauncher $program @('--validate')
Assert-Result (@(Get-ChildItem -LiteralPath $mock -Filter '*.lnk' -File -Recurse).Count -eq 3) 'Expected three shortcuts'
Invoke-TestLauncher $program @('--install','--quiet')
'Install, audit, three links and repeated installation passed'
Invoke-TestLauncher $launcher @('--launch','--version-mismatch','--quiet')
Assert-Result ([IO.File]::ReadAllText($fallback) -ceq ($stock + 'stock-package')) 'Version fallback failed'
$css = Join-Path $root 'src\themes.css'
$original = [IO.File]::ReadAllBytes($css)
try {
    [IO.File]::AppendAllText($css, '/* simulated damage */')
    Invoke-TestLauncher $launcher @('--launch','--quiet')
    Assert-Result ([IO.File]::ReadAllText($fallback) -ceq ($stock + 'stock-layer')) 'Integrity fallback failed'
} finally {
    [IO.File]::WriteAllBytes($css, $original)
}
'Changed package and altered layer both requested the stock app'
$sentinel = Join-Path $root 'unrelated.txt'
[IO.File]::WriteAllText($sentinel, 'retained')
Invoke-TestLauncher $program @('--restore','--quiet')
Invoke-TestLauncher $program @('--restore','--quiet')
Assert-Result ([IO.File]::ReadAllText($sentinel) -ceq 'retained') 'Unrelated file changed'
Assert-Result (@(Get-ChildItem -LiteralPath $root -Force).Count -eq 1) 'Unexpected leftover files'
Assert-Result (@(Get-ChildItem -LiteralPath $mock -Filter '*.lnk' -File -Recurse).Count -eq 0) 'Shortcut left behind'
Remove-Item -LiteralPath $sentinel
Remove-Item -LiteralPath $fallback
[IO.Directory]::Delete($root, $false)
'Restore twice passed, unrelated file retained and no shortcut residue'
