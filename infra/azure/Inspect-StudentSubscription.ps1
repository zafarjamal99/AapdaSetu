# Read-only subscription preflight. No changes to account defaults or Azure resources.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][guid]$Subscription,
    [string[]]$Region = @('centralindia','southindia','westindia','southeastasia','eastasia')
)
$ErrorActionPreference = 'Stop'
$azCommand = Get-Command az -ErrorAction SilentlyContinue
$az = if ($azCommand) { $azCommand.Source } else { "$env:ProgramFiles\Microsoft SDKs\Azure\CLI2\wbin\az.cmd" }
function Read-Azure([string[]]$Arguments) {
    $output = & $az @Arguments --only-show-errors --output json
    if ($LASTEXITCODE -ne 0) { throw "Azure CLI read failed for $($Arguments[0..1] -join ' ')." }
    $output -join [Environment]::NewLine | ConvertFrom-Json
}
$scope = "/subscriptions/$Subscription"
$base = "https://management.azure.com$scope"
$sub = Read-Azure @('rest','--method','get','--url',("${base}?api-version=2022-12-01"))
[pscustomobject]@{ Subscription = $sub.displayName; State = $sub.state;
    OfferQuota = $sub.subscriptionPolicies.quotaId; SpendingLimit = $sub.subscriptionPolicies.spendingLimit
} | Format-List
if ($sub.state -ne 'Enabled' -or $sub.subscriptionPolicies.spendingLimit -ne 'On') {
    throw 'The subscription must be enabled and spending protection must be on.'
}
Write-Output 'Verify offer 0170P and actual credit balance, expiry and remaining free meters in the Education and Cost Management portals before applying.'
foreach ($provider in @('Microsoft.Compute','Microsoft.Network','Microsoft.Resources')) {
    $p = Read-Azure @('provider','show','--namespace',$provider,'--subscription',"$Subscription")
    [pscustomobject]@{ Provider = $provider; RegistrationState = $p.registrationState }
}
$locationsResponse = Read-Azure @('rest','--method','get','--url',("$base/locations?api-version=2022-12-01"))
$regions = $locationsResponse.value
foreach ($r in $Region) {
    if ($r -notin $regions.name) { Write-Output "$r unavailable in subscription location list"; continue }
    $skus = Read-Azure @('vm','list-skus','--subscription',"$Subscription",'--location',$r,'--size','Standard_B','--resource-type','virtualMachines','--all')
    $quotas = Read-Azure @('vm','list-usage','--subscription',"$Subscription",'--location',$r)
    $network = Read-Azure @('network','list-usages','--subscription',"$Subscription",'--location',$r)
    $network | Where-Object { $_.name.value -match 'PublicIP' } |
        Select-Object @{n='Region';e={$r}},@{n='Meter';e={$_.name.value}},currentValue,limit | Format-Table
    foreach ($sku in $skus | Where-Object { $_.name -in @('Standard_B1s','Standard_B2ats_v2','Standard_B2pts_v2') }) {
        $familyQuota = $quotas | Where-Object { $_.name.value -eq $sku.family } | Select-Object -First 1
        $regionQuota = $quotas | Where-Object { $_.name.value -eq 'cores' } | Select-Object -First 1
        [pscustomobject]@{ Region = $r; Size = $sku.name; Family = $sku.family;
            RemainingFamilyCores = if ($familyQuota) {$familyQuota.limit - $familyQuota.currentValue}
            RemainingRegionalCores = if ($regionQuota) {$regionQuota.limit - $regionQuota.currentValue}
            Restrictions = ($sku.restrictions | ConvertTo-Json -Compress -Depth 6)
        } | Format-List
    }
}
$assignments = Read-Azure @('policy','assignment','list','--scope',$scope,'--disable-scope-strict-match','--subscription',"$Subscription")
$assignments | Select-Object displayName,scope,parameters | Format-List
$permissions = Read-Azure @('rest','--method','get','--url',("$base/providers/Microsoft.Authorization/permissions?api-version=2022-04-01"))
$permissions.value | Select-Object actions,notActions | Format-List
$group = & $az group exists --name rg-aapdasetu --subscription "$Subscription" --output tsv
if ($LASTEXITCODE -ne 0) { throw 'Cannot verify the project resource group.' }
if ($group -eq 'true') {
    Read-Azure @('resource','list','--resource-group','rg-aapdasetu','--subscription',"$Subscription") |
        Select-Object name,type,location | Format-Table
} else {
    Write-Output 'Project resource group absent in this subscription.'
}
