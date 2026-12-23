@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -Command "$ErrorActionPreference = 'Stop'; $taskNodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue; $taskNodePath = if ($taskNodeCommand) { $taskNodeCommand.Source } else { Get-Process -Name node -ErrorAction SilentlyContinue | Where-Object { $_.Path -match '\\OpenAI\.Codex[^\\]*\\' } | Select-Object -ExpandProperty Path -First 1 }; if (-not $taskNodePath) { Write-Host 'Node.js was not found. Install Node.js with npm, then reopen this terminal.'; exit 1 }; & $taskNodePath 'scripts/release.mjs'; exit $LASTEXITCODE"
if errorlevel 1 pause
