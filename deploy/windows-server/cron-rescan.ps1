<#
 .SYNOPSIS
   Calls /api/cron/rescan once. Run hourly by the VerisiteCron Scheduled Task — this replaces
   Netlify's weekly-rescan.mts scheduled function (same endpoint, same CRON_SECRET).
#>
param([string]$InstallDir = "C:\Verisite")

$envPath = Join-Path $InstallDir ".env.local"
$vars = @{}
Get-Content $envPath | Where-Object { $_ -match '^[A-Z_]+=' } | ForEach-Object {
  $i = $_.IndexOf('=')
  $vars[$_.Substring(0, $i)] = $_.Substring($i + 1).Trim()
}
$site = $vars["NEXT_PUBLIC_SITE_URL"]
$secret = $vars["CRON_SECRET"]
if (-not $site -or -not $secret) {
  Write-Error "[cron-rescan] NEXT_PUBLIC_SITE_URL or CRON_SECRET is missing from .env.local"
  exit 1
}

try {
  $r = Invoke-WebRequest "$($site.TrimEnd('/'))/api/cron/rescan" -Method Post -Headers @{ Authorization = "Bearer $secret" } -TimeoutSec 55 -UseBasicParsing
  Write-Output "[cron-rescan] $($r.StatusCode) $($r.Content)"
} catch {
  Write-Error "[cron-rescan] failed: $_"
}
