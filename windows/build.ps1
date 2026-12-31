param([switch]$QA,[switch]$DarkTaskbar,[switch]$WithLocalArt,[switch]$Offline)
$ErrorActionPreference='Stop'
$base=(Resolve-Path -LiteralPath "$PSScriptRoot\..").Path
$compiler=Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$name=if($QA){'windows-qa'}else{'windows'}
$dest=Join-Path $base "artifacts\$name"
[void][IO.Directory]::CreateDirectory($dest)
$target=Join-Path $dest 'Originium.exe'
foreach($directory in @((Join-Path $base 'artifacts'),$dest,(Join-Path $base 'local-art'))){
 if((Get-Item -LiteralPath $directory -Force).LinkType){throw 'Unexpected linked directory'}
}
$current=Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'OriginiumUI\Originium.exe'
if(!$QA -and (Test-Path -LiteralPath $target) -and (Test-Path -LiteralPath $current) -and
   (Get-FileHash -LiteralPath $target).Hash -eq (Get-FileHash -LiteralPath $current).Hash){
 throw 'Keep the current restore kit intact. Build in a fresh checkout or restore the old installation first.'
}
$options=@('/nologo','/platform:x64','/target:winexe','/optimize+','/debug-','/codepage:65001','/r:System.Windows.Forms.dll','/r:System.Management.dll','/r:Microsoft.CSharp.dll',"/out:$target")
$resources=Join-Path $env:ProgramFiles 'WindowsApps\OpenAI.Codex_26.1218.14179.0_x64__2p2nqsd0c76g0\app\resources'
# Use the official unplated Windows artwork in all 15 stock sizes. The
# generic application icon has an extra inset and looks small on the taskbar.
if($DarkTaskbar){
  $icon=Join-Path $resources 'chatgpt-app-dark.ico'
  $expectedIcon='7C4BD139C305AC4DE332C12CF4A3B10184715990AFCF48B49F2478FBD1B0E19E'
}else{
  $icon=Join-Path $resources 'chatgpt-app-light.ico'
  $expectedIcon='71BA5FA66EB84FD759033AF7D8AA460EF69BDF186D7A2E1E2EAD853CA2C00A8B'
}
if((Test-Path -LiteralPath $icon -PathType Leaf) -and
   (Get-FileHash -LiteralPath $icon).Hash -eq $expectedIcon){
  # Use the installed app's existing icon once. Installed links then resolve
  # the icon locally even when a Store update removes the old version folder.
  $options+="/win32icon:$icon"
}else{throw 'The verified desktop icon is unavailable for this local build.'}
$node=Join-Path $env:ProgramFiles 'WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1130-87-0_26.1130.87.0_x64__3k8sg7r9htsxt\dependencies\node\bin\node.exe'
if(!(Test-Path -LiteralPath $node) -or
   (Get-FileHash -LiteralPath $node).Hash -ne 'B29E0C4F4F9EBCD1AABC5824A0AC8993B407733C3531D6F486BCC0F39051C484'){
 throw 'Expected the verified Windows desktop runtime. See the supported versions in README.md.'
}
$flags=@()
if($Offline){$flags+='--offline'}
if($WithLocalArt){$flags+='--art'}
& $node (Join-Path $PSScriptRoot 'materials.cjs') @flags
if($LASTEXITCODE){throw 'Asset verification failed'}
$options+=(Join-Path $PSScriptRoot 'ShortcutPins.cs')
$options+=(Join-Path $PSScriptRoot 'WindowGroup.cs')
if($QA){
 $testHome=Join-Path $dest 'mock-user'
 $testHost=Join-Path $base 'test\windows-audit.cjs'
 $options+='/define:QA'
 $file=Join-Path $dest 'QaPaths.cs'
 $paths='internal static class QaPaths{public const string Home=@"'+$testHome+'";public const string LabHost=@"'+$testHost+'";}'
 [IO.File]::WriteAllText($file,$paths,[Text.UTF8Encoding]::new($false))
 $options+=$file
}
$allow=@{
 desktop='build.json bundle.cjs controller.cjs main.cjs marks.cjs observed.cjs pipe.cjs prepare.cjs quota.cjs selection.cjs state.cjs'
 src='app.mjs dashboard.mjs meter.mjs picker.css picker.mjs startup.css startup.mjs stream.mjs themes.css'
 assets='barlow-condensed.woff2 outfit.woff2 licenses.txt tiktoken-license.txt'
 'local-art'='o200k_base.tiktoken'
}
if($WithLocalArt){
 foreach($file in @('ri.webp','rl.webp','ef.webp','ri-mark.webp','rl-mark.webp','ef-mark.webp','contours.webp','ship.webp','ri-startup.png','rl-startup.png','ef-startup.png','ef-wordmark.png')){
   if(Test-Path -LiteralPath (Join-Path $base "local-art\$file") -PathType Leaf){$allow['local-art']+=' '+$file}
 }
}
foreach($dir in ($allow.Keys | Sort-Object)){
 foreach($file in $allow[$dir].Split(' ')){
   $item=Get-Item -LiteralPath (Join-Path $base "$dir\$file")
   if($item.LinkType){throw 'No linked files'}
   $options+="/resource:$($item.FullName),content/$dir/$file"
 }
}
$options+=(Join-Path $PSScriptRoot 'Originium.cs')
& $compiler @options
if($LASTEXITCODE -ne 0){throw 'Compile failed'}
foreach($action in @('Install','Restore-Original')){
 $arg=if($action -eq 'Install'){'--install'}else{'--restore'}
 $opt=if($QA){' --quiet'}else{''}
 $cmd=@('@echo off','setlocal',('"%~dp0Originium.exe" '+$arg+$opt),'exit /b %errorlevel%','') -join [Environment]::NewLine
 [IO.File]::WriteAllText((Join-Path $dest "$action.cmd"),$cmd,[Text.Encoding]::ASCII)
}
if(!$QA){
 $status=@('@echo off','setlocal','if not exist "%LOCALAPPDATA%\OriginiumUI\Originium.exe" (','  echo Originium UI is not installed.','  pause','  exit /b 1',')','"%LOCALAPPDATA%\OriginiumUI\Originium.exe" --status','exit /b %errorlevel%','') -join [Environment]::NewLine
 [IO.File]::WriteAllText((Join-Path $dest 'Check-Status.cmd'),$status,[Text.Encoding]::ASCII)
}
Get-Item -LiteralPath $target |Select-Object FullName,Length
