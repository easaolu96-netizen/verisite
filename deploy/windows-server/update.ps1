<#
 .SYNOPSIS
   Deploys the latest code: pulls, installs packages, rebuilds, restarts the app.
   Run this on the server whenever Verisite's code changes (instead of a GitHub push
   triggering Netlify automatically — on your own server, you run this by hand, or see
   README.md 'Auto-deploy on push' for a way to automate it later).
#>
param([string]$InstallDir = "C:\Verisite")
$ErrorActionPreference = "Stop"

Push-Location $InstallDir
try {
  Write-Host "Pulling latest code..." -ForegroundColor Cyan
  git fetch origin
  git checkout main
  git reset --hard origin/main

  Write-Host "Installing packages..." -ForegroundColor Cyan
  npm ci

  Write-Host "Building..." -ForegroundColor Cyan
  npm run build
} finally {
  Pop-Location
}

Write-Host "Restarting the app..." -ForegroundColor Cyan
Stop-ScheduledTask -TaskName "VerisiteApp" -ErrorAction SilentlyContinue
# Stopping the task can leave the node.exe it started behind (a known Task Scheduler quirk),
# so also end any node process that's running this install, by its command line.
Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
  Where-Object { $_.CommandLine -and $_.CommandLine.Contains($InstallDir) } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 2
Start-ScheduledTask -TaskName "VerisiteApp"

Write-Host "Done." -ForegroundColor Green
