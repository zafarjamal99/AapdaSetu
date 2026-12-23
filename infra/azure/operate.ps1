[CmdletBinding()]
param(
    [Parameter(Mandatory)][guid]$Subscription,
    [Parameter(Mandatory)][string]$PrivateKeyFile,
    [Parameter(Mandatory)][ValidateSet('Setup','Deploy','Restart','Health','Logs','Stats','Backup','Restore','Receipt')][string]$Action,
    [int64]$ReceiptId,
    [string]$QAMarker,
    [string]$BackupFile,
    [string]$Commit = 'HEAD',
    [switch]$ConfirmRestore
)
$ErrorActionPreference = 'Stop'
if ($Action -eq 'Receipt' -and ($ReceiptId -lt 1 -or $QAMarker -cnotmatch '^[0-9a-f]{20}$')) {
    throw 'Receipt requires the positive incident ID and 20-character QA marker printed by public-smoke.'
}
function Invoke-Checked([string]$Tool, [string[]]$Arguments) {
    & $Tool @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Tool failed with exit code $LASTEXITCODE." }
}
function Invoke-ScopedAz([string[]]$Arguments) {
    Invoke-Checked az ($Arguments + @('--subscription',"$Subscription",'-g','rg-aapdasetu','--only-show-errors','-o','json')) | ConvertFrom-Json
}
$vm = Invoke-ScopedAz @('vm','show','-n','vm-aapdasetu')
$addr = Invoke-ScopedAz @('network','public-ip','show','-n','pip-aapdasetu')
if ($vm.tags.managedBy -ne 'aapdasetu-azure' -or $addr.tags.managedBy -ne 'aapdasetu-azure') { throw 'Resource ownership mismatch.' }
$dns = $addr.dnsSettings.fqdn
$expected = 'aapdasetu-' + "$Subscription".Substring(0,8) + '.' + $vm.location + '.cloudapp.azure.com'
if ($dns -ne $expected) { throw 'Unexpected Azure DNS name.' }
if ($Action -eq 'Health') {
    $health = Invoke-RestMethod -Uri "https://$dns/api/health" -TimeoutSec 15
    if ($health.status -ne 'ok' -or $health.database -ne 'ok') { throw 'Database is not ready.' }
    return $health
}
if ($Action -in @('Backup','Restore')) {
    if (!$BackupFile -or ![IO.Path]::IsPathRooted($BackupFile)) { throw 'Choose an absolute, private backup file path.' }
    if ($Action -eq 'Backup' -and (Test-Path -LiteralPath $BackupFile)) { throw 'Backup destination exists.' }
    if ($Action -eq 'Restore' -and (!$ConfirmRestore -or !(Test-Path -LiteralPath $BackupFile -PathType Leaf))) { throw 'Restore needs an existing snapshot and -ConfirmRestore.' }
}
$key = (Resolve-Path -LiteralPath $PrivateKeyFile).Path
$tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
$tmp = Join-Path $tempRoot ("aapda-" + [guid]::NewGuid().ToString('N'))
$stage = '.aapda-' + [guid]::NewGuid().ToString('N')
$opened = $false
$null = New-Item -ItemType Directory -Path $tmp
try {
    # Authenticate the host key over Azure Resource Manager before the first SSH connection.
    $probe = Invoke-ScopedAz @('vm','run-command','invoke','-n','vm-aapdasetu','--command-id','RunShellScript','--scripts','cat /etc/ssh/ssh_host_ed25519_key.pub')
    $match = [regex]::Match(($probe.value.message -join " "),'(?m)^ssh-ed25519 ([A-Za-z0-9+/=]+)(?:\s|$)')
    if (!$match.Success) { throw 'Azure did not attest an SSH host key.' }
    $known = (Join-Path $tmp 'known_hosts').Replace('\','/')
    [IO.File]::WriteAllText($known, "$dns ssh-ed25519 " + $match.Groups[1].Value + [Environment]::NewLine)
    $opts = @('-i',$key,'-o','IdentitiesOnly=yes','-o','StrictHostKeyChecking=yes','-o',"UserKnownHostsFile=`"$known`"")
    $peer = "aapdaops@$dns"
    function Run-Remote([string]$Command) { Invoke-Checked ssh ($opts + @($peer,$Command)) }
    function Upload([string]$Source, [string]$Name) { Invoke-Checked scp ($opts + @($Source,("${peer}:$stage/$Name"))) }
    Run-Remote "umask 077 && mkdir $stage"
    $opened = $true
    $files = @('guest.sh','Caddyfile')
    if ($Action -eq 'Receipt') { $files += 'check_receipt.py' }
    foreach ($name in $files) {
        # A Windows checkout can have CRLF. Ship LF-only configuration without a BOM.
        $unix = [IO.File]::ReadAllText((Join-Path $PSScriptRoot $name)).Replace("`r`n","`n")
        [IO.File]::WriteAllText((Join-Path $tmp $name),$unix,[Text.UTF8Encoding]::new($false))
        Upload (Join-Path $tmp $name) $name
    }
    $revision = 'none'
    if ($Action -eq 'Deploy') {
        $repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
        if ($Commit -ne 'HEAD' -and $Commit -notmatch '^[a-fA-F0-9]{40}$') { throw 'Expected HEAD or a full Git revision.' }
        $revision = Invoke-Checked git @('-C',$repo,'rev-parse','--verify',"$Commit^{commit}")
        if ($revision -notmatch '^[a-f0-9]{40}$') { throw 'Invalid Git revision.' }
        $src = Join-Path $tmp 'release'
        $bundle = Join-Path $tmp 'release.tar'
        $null = New-Item -ItemType Directory -Path $src
        Invoke-Checked git @('-C',$repo,'archive','--format=tar',"--output=$bundle",$revision)
        Invoke-Checked tar @('-xf',$bundle,'-C',$src)
        $image = "aapdasetu:$revision"
        Invoke-Checked docker @('build','--platform','linux/amd64','-t',$image,$src)
        $archive = Join-Path $tmp 'image.tar'
        Invoke-Checked docker @('image','save','--output',$archive,$image)
        Upload $archive 'image.tar'
    }
    if ($Action -eq 'Restore') { Upload $BackupFile 'restore.sqlite3' }
    $command = "sudo bash $stage/guest.sh $($Action.ToLowerInvariant()) $dns $revision $stage"
    if ($Action -eq 'Receipt') { $command += " $ReceiptId $QAMarker" }
    $result = Run-Remote $command
    if ($Action -eq 'Backup') {
        $name = @($result)[-1]
        if ($name -notmatch '^backup-[0-9T]+\.sqlite3$') { throw 'Missing backup receipt.' }
        Invoke-Checked scp ($opts + @(("${peer}:$stage/$name"),(Join-Path $tmp 'backup.sqlite3')))
        [IO.File]::Copy((Join-Path $tmp 'backup.sqlite3'),$BackupFile,$false)
    }
    $result
} finally {
    try {
        if ($opened -and $stage -match '^\.aapda-[0-9a-f]{32}$') {
            Run-Remote "rm -f -- $stage/guest.sh $stage/Caddyfile $stage/check_receipt.py $stage/image.tar $stage/restore.sqlite3 $stage/backup-*.sqlite3 && rmdir $stage"
        }
    } finally {
        $resolved = (Resolve-Path -LiteralPath $tmp).Path
        if ([IO.Path]::GetDirectoryName($resolved).TrimEnd('\','/') -eq $tempRoot.TrimEnd('\','/') -and
            [IO.Path]::GetFileName($resolved) -match '^aapda-[0-9a-f]{32}$') {
            Remove-Item -LiteralPath $resolved -Recurse -Force
        }
    }
}
