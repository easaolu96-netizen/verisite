<#
 .SYNOPSIS
   Keeps "next start" running. Started by the VerisiteApp Scheduled Task at boot; also restarts
   the app itself if node ever exits (a crash, an update, anything) instead of leaving the site down.
#>
param(
  [string]$InstallDir = "C:\Verisite",
  [int]$Port = 3000
)
$logDir = Join-Path $InstallDir "logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir "app.log"

function Write-Log([string]$line) {
  "$(Get-Date -Format s) $line" | Out-File -FilePath $log -Append -Encoding utf8
}

Set-Location $InstallDir
Write-Log "run-server.ps1 starting (port $Port)"

while ($true) {
  Write-Log "Starting next start..."
  # Bind to localhost only: Caddy is the one thing the internet can reach; it proxies in.
  & npx next start -H 127.0.0.1 -p $Port *>> $log
  Write-Log "next start exited with code $LASTEXITCODE. Restarting in 5 seconds."
  Start-Sleep -Seconds 5
}
