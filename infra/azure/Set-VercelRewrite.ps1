# Prepare the repository's same-origin API rewrite only after the Azure instance is healthy.
# Run with PowerShell 7+. Publish via the linked Vercel project after reviewing the diff.
[CmdletBinding()]
param([Parameter(Mandatory)][guid]$Subscription)
$ErrorActionPreference = 'Stop'
$command = Get-Command az -ErrorAction SilentlyContinue
$az = if ($command) { $command.Source } else { "$env:ProgramFiles\Microsoft SDKs\Azure\CLI2\wbin\az.cmd" }
$raw = & $az network public-ip list --resource-group rg-aapdasetu --subscription "$Subscription" --only-show-errors --output json
if ($LASTEXITCODE -ne 0) { throw 'Failed to read project public IPs.' }
$ips = @($raw -join [Environment]::NewLine | ConvertFrom-Json | Where-Object { $_.ipConfiguration.id -and $_.dnsSettings.fqdn })
if ($ips.Count -ne 1) { throw 'Expected one attached named public IP in rg-aapdasetu.' }
if ($ips[0].name -ne 'pip-aapdasetu' -or $ips[0].tags.managedBy -ne 'aapdasetu-azure') { throw 'Public IP ownership mismatch.' }
$fqdn = $ips[0].dnsSettings.fqdn
if ($fqdn -notmatch '^[a-z0-9-]+(?:\.[a-z0-9-]+)+\.cloudapp\.azure\.com$') { throw 'Unexpected Azure public hostname.' }
$addresses = [net.dns]::GetHostAddresses($fqdn) | ForEach-Object IPAddressToString
if ($ips[0].ipAddress -notin $addresses) { throw 'Azure DNS does not resolve to the attached public IP.' }
$url = "https://$fqdn/api"
$health = Invoke-WebRequest "$url/health" -MaximumRedirection 0 -TimeoutSec 20
$body = $health.Content | ConvertFrom-Json
if ($health.StatusCode -ne 200 -or $body.status -ne 'ok' -or $body.database -ne 'ok' -or $body.schema -ne 3) { throw 'Azure database readiness check failed.' }
$me = Invoke-WebRequest "$url/me" -SkipHttpErrorCheck -MaximumRedirection 0 -TimeoutSec 20
if ($me.StatusCode -ne 401 -or -not ($me.Content | ConvertFrom-Json).detail) { throw 'Azure protected endpoint check failed.' }
$file = Join-Path $PSScriptRoot '../../vercel.json'
$config = if (Test-Path -LiteralPath $file) { Get-Content -Raw -LiteralPath $file | ConvertFrom-Json -AsHashtable } else { [ordered]@{} }
if ($config.Contains('routes')) { throw 'Review existing Vercel routes before adding a rewrite.' }
if (!$config.Contains('outputDirectory')) { $config['outputDirectory'] = 'dist' }
if (!$config.Contains('buildCommand')) { $config['buildCommand'] = 'npm run build' }
if ($config.Contains('rewrites')) {
    $existing = @($config.rewrites | Where-Object { $_.source -eq '/api/:path*' })
    if ($existing.Count -gt 0 -and ($existing.Count -ne 1 -or $existing[0].destination -ne "$url/:path*")) {
        throw 'An existing API rewrite points elsewhere. Review it before changing live routing.'
    }
    $other = @($config.rewrites | Where-Object { $_.source -ne '/api/:path*' })
} else { $other = @() }
$config['rewrites'] = @([ordered]@{source='/api/:path*'; destination="$url/:path*"}) + $other
$encoded = ($config | ConvertTo-Json -Depth 50) + [Environment]::NewLine
[IO.File]::WriteAllText([IO.Path]::GetFullPath($file), $encoded, [Text.UTF8Encoding]::new($false))
Write-Output "Prepared same-origin rewrite to $url. Review vercel.json before publishing."
