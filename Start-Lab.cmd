@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
set "NODE_OPTIONS="
set "NODE_PATH="
set "ORIGINIUM_SOURCE=%ProgramFiles%\WindowsApps\OpenAI.Codex_26.1218.14179.0_x64__2p2nqsd0c76g0\app"
if not exist "%ORIGINIUM_SOURCE%\ChatGPT.exe" for /f "usebackq delims=" %%G in (`powershell.exe -NoProfile -NonInteractive -Command "Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1 -ExpandProperty InstallLocation"`) do set "ORIGINIUM_SOURCE=%%G\app"
set "LAB_NODE=%ProgramFiles%\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1130-87-0_26.1130.87.0_x64__3k8sg7r9htsxt\dependencies\node\bin\node.exe"
if not exist "%LAB_NODE%" for /f "usebackq delims=" %%G in (`powershell.exe -NoProfile -NonInteractive -Command "Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' | Sort-Object -Property Version -Descending | Select-Object -First 1 -ExpandProperty InstallLocation"`) do set "LAB_NODE=%%G\dependencies\node\bin\node.exe"
if not exist "%LAB_NODE%" set "LAB_NODE=%ProgramFiles%\nodejs\node.exe"
if not exist "%LAB_NODE%" (
  echo Node.js 22 or newer is required.
  pause
  exit /b 1
)
if /i "%~1"=="--check" (
  "%LAB_NODE%" "%CD%\desktop\run.cjs" --offline --check
) else if /i "%~1"=="--full-motion" (
  "%LAB_NODE%" "%CD%\desktop\run.cjs" --full-motion
) else (
  "%LAB_NODE%" "%CD%\desktop\run.cjs"
)
set "RESULT=%errorlevel%"
popd
if not "%RESULT%"=="0" pause
exit /b %RESULT%
