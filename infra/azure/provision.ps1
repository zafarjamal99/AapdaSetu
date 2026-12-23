# Run after the subscription allowance and full cost evidence have been recorded.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][guid]$Subscription,
    [Parameter(Mandatory)][ValidatePattern('^[a-z0-9]+$')][string]$Region,
    [Parameter(Mandatory)][ValidateSet('Standard_B1s','Standard_B2ats_v2')][string]$Size,
    [Parameter(Mandatory)][ValidateSet('StandardSSD_LRS','Premium_LRS')][string]$DiskTier,
    [Parameter(Mandatory)][ValidateRange(0,5)][decimal]$EstimatedMonthlyCreditsUSD,
    [Parameter(Mandatory)][string]$AdminIPv4,
    [Parameter(Mandatory)][string]$PublicKeyFile,
    [switch]$Apply
)
$ErrorActionPreference = 'Stop'
function Invoke-AzJson([string[]]$Arguments) {
    $result = & az @Arguments --only-show-errors --output json
    if ($LASTEXITCODE) { throw "Azure CLI failed on $($Arguments[0..1] -join ' ')." }
    if ($result) { $result | ConvertFrom-Json }
}
$ip = [ipaddress]::Parse($AdminIPv4)
if ($ip.AddressFamily -ne 'InterNetwork' -or $ip.ToString() -ne $AdminIPv4 -or $ip.Equals([ipaddress]::Any)) {
    throw 'Specify the single public IPv4 address authorized for SSH.'
}
$key = (Get-Content -Raw -LiteralPath $PublicKeyFile).Trim()
if ($key -notmatch '^ssh-rsa [A-Za-z0-9+/=]+(?: [^\r\n]+)?$') { throw 'Expected a one-line OpenSSH RSA public key.' }
$account = Invoke-AzJson @('account','show','--subscription',"$Subscription")
$sub = Invoke-AzJson @('rest','--url',"https://management.azure.com/subscriptions/${Subscription}?api-version=2022-12-01")
if ($account.id -ne "$Subscription" -or $sub.state -ne 'Enabled' -or $sub.subscriptionPolicies.spendingLimit -ne 'On' -or
    $sub.subscriptionPolicies.quotaId -notmatch '^AzureForStudents_') {
    throw 'An enabled Azure for Students offer with active spending protection is required.'
}
$group = 'rg-aapdasetu'
$label = 'aapdasetu-' + "$Subscription".Substring(0,8)
$exists = Invoke-AzJson @('group','exists','--subscription',"$Subscription",'-n',$group)
if ($exists) {
    $rg = Invoke-AzJson @('group','show','--subscription',"$Subscription",'-n',$group)
    if ($rg.tags.managedBy -ne 'aapdasetu-azure' -or $rg.tags.project -ne 'AapdaSetu') {
        throw 'Existing resource group has different ownership. Inspect before continuing.'
    }
}
if (!$exists -and !$Apply) { Write-Output "Preview only: would create $group in $Region ($Size, $DiskTier), then validate the template."; return }
if (!$exists) {
    $null = Invoke-AzJson @('group','create','--subscription',"$Subscription",'-n',$group,'-l',$Region,'--tags','project=AapdaSetu','managedBy=aapdasetu-azure')
}
$arm = @('--subscription',"$Subscription",'-g',$group,'--template-file',(Join-Path $PSScriptRoot vm.json),
         '--parameters',"location=$Region","vmSize=$Size","diskTier=$DiskTier","sshSource=$AdminIPv4/32","publicKey=$key","dnsLabel=$label")
$null = Invoke-AzJson (@('deployment','group','validate') + $arm)
$diff = Invoke-AzJson (@('deployment','group','what-if','--no-pretty-print') + $arm)
$changes = $diff.changes
if (!$changes) { $changes = $diff.properties.changes }
$changes | Select-Object changeType,resourceId | Format-Table
if (!$Apply) { return }
# A first deployment can create missing resources, and retries can reuse matching resources.
# Modifying existing resources requires a separately reviewed change.
if (!$changes -or @($changes | Where-Object changeType -NotIn @('Create','NoChange','Ignore')).Count) {
    throw 'Inspect the what-if output before changing existing resources.'
}
Invoke-AzJson (@('deployment','group','create','-n','aapdasetu-vm') + $arm) | ForEach-Object { $_.properties.outputs.hostname.value }
