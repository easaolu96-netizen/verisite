<#
 .SYNOPSIS
   Installs Node.js (LTS) and Git for Windows with no browser clicking needed - for a server
   where winget isn't available. Downloads both from their own official distribution servers
   (nodejs.org and GitHub's git-for-windows releases, the same place git-scm.com's own download
   button points to), checks the Node installer's official SHA256 before running it, and
   installs both silently.

 .DESCRIPTION
   Run this ONCE, in an elevated (Run as Administrator) PowerShell window, before install.ps1,
   on a server where install.ps1 already told you winget isn't available.

 .EXAMPLE
   & .\install-prereqs.ps1
#>
[CmdletBinding()]
param()
$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Require-Admin {
  $id = [Security.Principal.WindowsIdentity]::GetCurrent()
  $p = New-Object Security.Principal.WindowsPrincipal($id)
  if (-not $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw "Run this in an elevated PowerShell window: right-click PowerShell, 'Run as Administrator'."
  }
}
Require-Admin

$tmp = Join-Path $env:TEMP "verisite-prereqs"
New-Item -ItemType Directory -Force -Path $tmp | Out-Null

# --- Node.js: official dist server, latest LTS, checksum verified before install. ---
if (Get-Command node -ErrorAction SilentlyContinue) {
  Write-Host "node already installed." -ForegroundColor DarkGray
} else {
  Write-Host "Finding the latest Node.js LTS release..." -ForegroundColor Cyan
  $index = Invoke-RestMethod "https://nodejs.org/dist/index.json"
  $lts = $index | Where-Object { $_.lts } | Select-Object -First 1
  $version = $lts.version
  Write-Host "Node.js $version (LTS)"

  $msiName = "node-$version-x64.msi"
  $msiPath = Join-Path $tmp $msiName
  Write-Host "Downloading $msiName..." -ForegroundColor Cyan
  Invoke-WebRequest "https://nodejs.org/dist/$version/$msiName" -OutFile $msiPath

  Write-Host "Checking its official checksum..." -ForegroundColor Cyan
  $shasums = Invoke-RestMethod "https://nodejs.org/dist/$version/SHASUMS256.txt"
  $expected = ($shasums -split "`n" | Where-Object { $_ -match [regex]::Escape($msiName) }) -split '\s+' | Select-Object -First 1
  $actual = (Get-FileHash $msiPath -Algorithm SHA256).Hash
  if (-not $expected -or $expected.ToLower() -ne $actual.ToLower()) {
    throw "Node.js download didn't match its official checksum (expected $expected, got $actual). Not installing it. Try again, or install it yourself from https://nodejs.org/en/download"
  }
  Write-Host "Checksum matches. Installing..." -ForegroundColor Cyan
  $p = Start-Process msiexec.exe -ArgumentList "/i", "`"$msiPath`"", "/quiet", "/norestart" -Wait -PassThru
  if ($p.ExitCode -ne 0) { throw "Node.js installer exited with code $($p.ExitCode)." }
}

# --- Git for Windows: official releases, via GitHub's own API (what git-scm.com's download
# button also points to). No published checksum file to check against here, so we rely on the
# download being straight from GitHub's own release assets over HTTPS. ---
if (Get-Command git -ErrorAction SilentlyContinue) {
  Write-Host "git already installed." -ForegroundColor DarkGray
} else {
  Write-Host "Finding the latest Git for Windows release..." -ForegroundColor Cyan
  $release = Invoke-RestMethod "https://api.github.com/repos/git-for-windows/git/releases/latest" -Headers @{ "User-Agent" = "verisite-install-prereqs" }
  $asset = $release.assets | Where-Object { $_.name -match "^Git-.*-64-bit\.exe$" } | Select-Object -First 1
  if (-not $asset) { throw "Couldn't find the 64-bit Git installer in the latest release. Install it yourself from https://git-scm.com/download/win" }
  $exePath = Join-Path $tmp $asset.name
  Write-Host "Downloading $($asset.name)..." -ForegroundColor Cyan
  Invoke-WebRequest $asset.browser_download_url -OutFile $exePath

  Write-Host "Installing (silent)..." -ForegroundColor Cyan
  $p = Start-Process $exePath -ArgumentList "/VERYSILENT", "/NORESTART", "/SUPPRESSMSGBOXES", "/NOCANCEL" -Wait -PassThru
  if ($p.ExitCode -ne 0) { throw "Git installer exited with code $($p.ExitCode)." }
}

Write-Host "`nDone. Close this PowerShell window, open a NEW elevated one (so PATH picks up the" -ForegroundColor Green
Write-Host "new installs), then run:  & C:\Verisite\install.ps1 -Domain verisite.kashdigit.com" -ForegroundColor Green
