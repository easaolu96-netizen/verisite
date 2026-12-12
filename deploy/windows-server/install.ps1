<#
 .SYNOPSIS
   First-time setup: installs what's needed, pulls the code, builds it, and makes it run on
   its own (at startup, and restarting itself if it ever crashes).

 .DESCRIPTION
   Run this ONCE, in an elevated (Run as Administrator) PowerShell window, on the server.
   It installs Node.js and Git via winget (Windows' own package manager) if they're missing.
   Some Windows Server images don't have winget (it normally comes from the Microsoft Store,
   which Server editions often lack) -- if so, this script tells you the official site to
   download that one piece from yourself, and to run install.ps1 again once it's installed.
   It then clones this repo, builds it, and registers Scheduled Tasks that start the app when
   the server boots and restart it if it ever crashes:
     - VerisiteApp  runs run-server.ps1, which keeps "next start" running
     - VerisiteCron runs the hourly cleanup/rescan job

   HTTPS is handled one of two ways, detected automatically:
     - Ports 80/443 are free: this script also installs Caddy, writes it a Caddyfile from
       Caddyfile.template, opens the firewall, and registers a VerisiteCaddy task for it.
     - Ports 80/443 already belong to a Caddy serving something else on this server: this
       script leaves it alone and tells you to run add-verisite-site.ps1 instead, which adds
       Verisite to that same Caddy without touching whatever else it's already serving.

   It does NOT create .env.local for you: copy your own values there by hand (never type
   secrets into chat). It stops with a clear message if that file is missing.

 .EXAMPLE
   & .\install.ps1 -Domain verisite.kashdigit.com
#>
[CmdletBinding()]
param(
  # The domain Caddy gets a certificate for and serves. Must already point at this server's
  # IP address for the certificate step to work (DNS cutover can happen after you've tested
  # on the server's own IP - see README.md).
  [Parameter(Mandatory = $true)][string]$Domain,
  [string]$RepoUrl = "https://github.com/easaolu96-netizen/verisite.git",
  [string]$InstallDir = "C:\Verisite",
  [int]$Port = 3000
)
$ErrorActionPreference = "Stop"

function Require-Admin {
  $id = [Security.Principal.WindowsIdentity]::GetCurrent()
  $p = New-Object Security.Principal.WindowsPrincipal($id)
  if (-not $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw "Run this in an elevated PowerShell window: right-click PowerShell, 'Run as Administrator'."
  }
}

#
# $CommandToCheck: the command to look for (e.g. "node"). Already there -> does nothing.
# $Id: the winget package id, used only if winget is available.
# $ManualUrl / $ManualName: shown if winget isn't available (common on bare Windows Server
# images, which often lack the Microsoft Store that winget itself comes from) -- the user
# downloads and runs the official installer themselves, then reruns this script.
#
function Ensure-Package([string]$Id, [string]$CommandToCheck, [string]$ManualName, [string]$ManualUrl) {
  if (Get-Command $CommandToCheck -ErrorAction SilentlyContinue) {
    Write-Host "$CommandToCheck already installed." -ForegroundColor DarkGray
    return
  }
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    throw "$ManualName isn't installed, and winget (Windows' package manager) isn't available on this server to install it automatically. Install it yourself: open $ManualUrl in a browser on the server, download and run the Windows installer, accepting the defaults. Then close this PowerShell window, open a new elevated one, and run install.ps1 again."
  }
  Write-Host "Installing $Id via winget..." -ForegroundColor Cyan
  winget install --id $Id -e --source winget --accept-package-agreements --accept-source-agreements --silent
  # PATH only updates for new processes; re-read it so the rest of this script sees the new command.
  $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
  if (-not (Get-Command $CommandToCheck -ErrorAction SilentlyContinue)) {
    throw "$CommandToCheck still isn't on PATH. Close this window, open a new elevated PowerShell, and run install.ps1 again."
  }
}

function Port-OwnedByCaddy([int]$CheckPort) {
  $conn = Get-NetTCPConnection -LocalPort $CheckPort -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $conn) { return $false }
  $proc = Get-Process -Id $conn.OwningProcess -ErrorAction SilentlyContinue
  return [bool]($proc -and $proc.ProcessName -eq "caddy")
}

Require-Admin

if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
  $owner = Get-Process -Id (Get-NetTCPConnection -LocalPort $Port -State Listen | Select-Object -First 1).OwningProcess -ErrorAction SilentlyContinue
  throw "Port $Port is already in use (by $($owner.ProcessName), PID $($owner.Id)). Pick a free port with -Port, or stop that process first."
}

Ensure-Package -Id "OpenJS.NodeJS.LTS" -CommandToCheck "node" -ManualName "Node.js (LTS)" -ManualUrl "https://nodejs.org/en/download"
Ensure-Package -Id "Git.Git" -CommandToCheck "git" -ManualName "Git for Windows" -ManualUrl "https://git-scm.com/download/win"

# Does this server already run a Caddy that owns ports 80/443 (serving something else)?
# If so, we join it later with add-verisite-site.ps1 instead of installing a second Caddy,
# which would just fail to bind the same ports and could disturb the one already running.
$sharedCaddy = (Port-OwnedByCaddy 80) -or (Port-OwnedByCaddy 443)

$haveCaddy = $true
if ($sharedCaddy) {
  Write-Host "Ports 80/443 already belong to a Caddy on this server (serving something else)." -ForegroundColor Yellow
  Write-Host "Skipping Caddy install, the firewall rules and the VerisiteCaddy task: you'll add"
  Write-Host "Verisite to that existing Caddy at the end instead (this script prints the exact command)."
} else {
  # Caddy is optional: if winget doesn't have it here, the script still sets up the app itself,
  # and README.md explains the one-line fallback (download from caddyserver.com yourself).
  try { Ensure-Package -Id "CaddyServer.Caddy" -CommandToCheck "caddy" -ManualName "Caddy" -ManualUrl "https://caddyserver.com/download" } catch {
    $haveCaddy = $false
    Write-Warning "Couldn't install Caddy via winget. See README.md 'If winget has no Caddy package'."
  }
}

Write-Host "`nGetting the code..." -ForegroundColor Cyan
if (Test-Path (Join-Path $InstallDir ".git")) {
  git -C $InstallDir fetch origin
  git -C $InstallDir checkout main
  git -C $InstallDir reset --hard origin/main
} else {
  git clone $RepoUrl $InstallDir
}

# The sibling scripts (run-server.ps1 etc.) always come from inside the cloned repo from here
# on, never from wherever this copy of install.ps1 itself happened to be run from ($PSScriptRoot
# is wrong whenever install.ps1 is downloaded and run from outside $InstallDir, which is exactly
# what happens when it's fetched standalone, e.g. to check for winget before the repo exists).
$scriptsDir = Join-Path $InstallDir "deploy\windows-server"

$envFile = Join-Path $InstallDir ".env.local"
if (-not (Test-Path $envFile)) {
  Write-Host ""
  Write-Warning ".env.local is missing. Create it now:"
  Write-Host "  1. Copy $InstallDir\.env.example to $envFile"
  Write-Host "  2. Fill in the real values (copy them from your working .env.local on your own PC;"
  Write-Host "     never paste secrets into chat with Claude, or anywhere else)."
  Write-Host "  3. Set NEXT_PUBLIC_SITE_URL=https://$Domain in it."
  Write-Host "  4. Run install.ps1 again."
  exit 1
}

Write-Host "`nInstalling packages and building..." -ForegroundColor Cyan
Push-Location $InstallDir
try {
  npm ci
  npm run build
} finally {
  Pop-Location
}

# --- Caddy config: reverse proxy to the app, HTTPS handled automatically. Only when this
# server doesn't already have a Caddy owning 80/443 - see add-verisite-site.ps1 for that case. ---
if ($haveCaddy -and -not $sharedCaddy) {
  $caddyDir = "C:\Caddy"
  New-Item -ItemType Directory -Force -Path $caddyDir | Out-Null
  $template = Get-Content (Join-Path $scriptsDir "Caddyfile.template") -Raw
  $template.Replace("{{DOMAIN}}", $Domain).Replace("{{PORT}}", $Port) | Set-Content -Encoding utf8 (Join-Path $caddyDir "Caddyfile")
  New-Item -ItemType Directory -Force -Path (Join-Path $caddyDir "logs") | Out-Null

  # --- Firewall: open 80 and 443 for everyone (needed for HTTPS and Let's Encrypt). Already
  # open if another Caddy is already serving a site here, so this only runs for a fresh setup. ---
  foreach ($rule in @(
    @{ Name = "Verisite HTTP"; Port = 80 },
    @{ Name = "Verisite HTTPS"; Port = 443 }
  )) {
    if (-not (Get-NetFirewallRule -DisplayName $rule.Name -ErrorAction SilentlyContinue)) {
      New-NetFirewallRule -DisplayName $rule.Name -Direction Inbound -Protocol TCP -LocalPort $rule.Port -Action Allow | Out-Null
    }
  }
  Write-Host "Opened Windows Firewall ports 80 and 443. If your host (the company you bought the RDP from)" -ForegroundColor DarkGray
  Write-Host "has its own separate firewall/security-group panel, open 80 and 443 there too." -ForegroundColor DarkGray
}

# --- Scheduled Tasks: start at boot, restart themselves if they ever stop. ---
function Register-StartupTask([string]$Name, [string]$Command) {
  Unregister-ScheduledTask -TaskName $Name -Confirm:$false -ErrorAction SilentlyContinue
  $action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command `"$Command`""
  $trigger = New-ScheduledTaskTrigger -AtStartup
  $principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit (New-TimeSpan -Days 0)
  Register-ScheduledTask -TaskName $Name -Action $action -Trigger $trigger -Principal $principal -Settings $settings | Out-Null
  Start-ScheduledTask -TaskName $Name
}

Register-StartupTask -Name "VerisiteApp" -Command "& '$(Join-Path $scriptsDir 'run-server.ps1')' -InstallDir '$InstallDir' -Port $Port"
if ($haveCaddy -and -not $sharedCaddy) {
  Register-StartupTask -Name "VerisiteCaddy" -Command "caddy run --config C:\Caddy\Caddyfile"
}

# Hourly cron: deletes expired reports and rescans watched sites that are due. Same job Netlify's
# weekly-rescan.mts did; only one of the two should ever run against the same site at once.
Unregister-ScheduledTask -TaskName "VerisiteCron" -Confirm:$false -ErrorAction SilentlyContinue
$cronAction = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $scriptsDir 'cron-rescan.ps1')`" -InstallDir `"$InstallDir`""
# [TimeSpan]::MaxValue looks like "forever" but Task Scheduler's XML schema rejects a duration
# that large ("out of range"). 10 years repeats hourly for longer than this server will likely
# run without install.ps1 being rerun anyway, which re-registers this task from scratch.
$cronTrigger = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Hours 1) -RepetitionDuration (New-TimeSpan -Days 3650)
$cronPrincipal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
Register-ScheduledTask -TaskName "VerisiteCron" -Action $cronAction -Trigger $cronTrigger -Principal $cronPrincipal | Out-Null

Write-Host "`nDone. Checking the app answers locally..." -ForegroundColor Cyan
Start-Sleep -Seconds 8
try {
  $r = Invoke-WebRequest "http://127.0.0.1:$Port/" -UseBasicParsing -TimeoutSec 15
  Write-Host "App responded: HTTP $($r.StatusCode)" -ForegroundColor Green
} catch {
  Write-Warning "App didn't answer yet on port $Port. Give it another moment, or check C:\Verisite\logs\app.log"
}

if ($sharedCaddy) {
  Write-Host "`nLast step - add Verisite to the Caddy that's already running here:" -ForegroundColor Cyan
  Write-Host "  & '$(Join-Path $scriptsDir 'add-verisite-site.ps1')' -Domain $Domain -Port $Port"
  Write-Host "(it will ask you for the exact Caddyfile path if it isn't C:\Caddy\Caddyfile)"
} else {
  Write-Host "`nNext: test it before touching DNS. See README.md 'Test before you cut over'." -ForegroundColor Cyan
}
