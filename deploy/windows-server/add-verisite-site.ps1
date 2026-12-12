<#
 .SYNOPSIS
   Adds Verisite as a new site to an EXISTING Caddy that's already running (serving some other
   site on this server). Only appends - it never touches the global options block or any other
   site already in the file - and only applies the change if Caddy itself says the result is
   valid. Safe to run again later: if Verisite's block is already there, it does nothing.

 .DESCRIPTION
   Use this instead of install.ps1's own Caddy setup when ports 80/443 already belong to a
   Caddy that's serving something else (install.ps1 detects this and tells you to run this).

 .EXAMPLE
   & .\add-verisite-site.ps1 -Domain verisite.kashdigit.com -CaddyfilePath C:\Caddy\Caddyfile
#>
param(
  [Parameter(Mandatory = $true)][string]$Domain,
  [string]$CaddyfilePath = "C:\Caddy\Caddyfile",
  [int]$Port = 3000
)
$ErrorActionPreference = "Stop"

if (-not (Test-Path $CaddyfilePath)) { throw "No file at $CaddyfilePath. Pass the real path with -CaddyfilePath." }
if (-not (Get-Command caddy -ErrorAction SilentlyContinue)) { throw "caddy.exe isn't on PATH in this PowerShell window. Open a new one, or add its folder to PATH." }

$current = Get-Content $CaddyfilePath -Raw
if ($current -match [regex]::Escape($Domain)) {
  Write-Host "$Domain is already in $CaddyfilePath. Nothing to do." -ForegroundColor Yellow
  Write-Host "If you changed the port or want it re-added, remove its block from the file first."
  exit 0
}

$backup = "$CaddyfilePath.bak-$(Get-Date -Format yyyyMMdd-HHmmss)"
Copy-Item $CaddyfilePath $backup
Write-Host "Backed up the current file to $backup" -ForegroundColor DarkGray

$block = @"

$Domain {
	encode gzip
	reverse_proxy 127.0.0.1:$Port
	header -Server
}
"@

Add-Content -Path $CaddyfilePath -Value $block -Encoding utf8

Write-Host "Checking the new config is valid..." -ForegroundColor Cyan
& caddy validate --config $CaddyfilePath --adapter caddyfile
if ($LASTEXITCODE -ne 0) {
  Write-Warning "Caddy says this config is invalid. Restoring the backup - nothing was reloaded."
  Copy-Item $backup $CaddyfilePath -Force
  exit 1
}

Write-Host "Valid. Reloading Caddy (zero downtime for the other site)..." -ForegroundColor Cyan
& caddy reload --config $CaddyfilePath --adapter caddyfile
if ($LASTEXITCODE -ne 0) {
  Write-Warning "Reload failed. The file on disk now includes $Domain, but the running Caddy wasn't told. Restoring the backup."
  Copy-Item $backup $CaddyfilePath -Force
  exit 1
}

Write-Host "`nDone. $Domain now reverse-proxies to 127.0.0.1:$Port." -ForegroundColor Green
Write-Host "Caddy will request its own HTTPS certificate for it automatically, once $Domain's DNS points at this server."
