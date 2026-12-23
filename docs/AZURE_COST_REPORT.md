# Azure cost and eligibility checkpoint

**Deployed within the verified student allowances.** On 23 December 2026 the authenticated account showed an enabled Azure for Students offer, Owner access and spending protection On. Education Hub showed $100/$100 credit, 365 days remaining, expiry 23 December 2027 and December cost $0. Its free-services view showed unused 750-hour Linux B1s and B2ats v2 allowances and an unused 2.2/month P6 disk allowance. These account observations supersede the earlier provisioning gate below.

The running configuration is East Asia, one Standard_B2ats_v2, one 64 GiB P6 Premium_LRS OS disk, one attached Standard IPv4, NIC, VNet and NSG in rg-aapdasetu. Effective policy permits eastasia, indonesiacentral, malaysiawest, indiasouthcentral and koreacentral. The originally preferred Indian-region candidates were excluded. The selected VM had no SKU restriction, 6 available regional vCPUs, 10 family vCPUs and 3 Standard IPv4 quota before deployment. No duplicate VM, orphaned project disk/IP or extra paid service was found.

Expected student-credit consumption is $3.65 per 730-hour month or $3.72 per 744-hour month for IPv4 while the observed compute/P6 allowances cover this single demonstration VM. Allow up to the $5 authorization for light use within remaining free bandwidth and disk allowances. Existing Vercel Hobby and GitHub-hosted CI are retained. Caddy uses the free Azure hostname. Backups use existing disk space and a private local off-host copy. No extra data disk, registry, monitoring sink, gateway, domain or GPU was purchased. This is a forward estimate. Usage/discount reporting can lag. The Cost Management query API rejected this offer type, so actual discounted meter charges require the signed-in Education/billing view.

A project-scoped monthly budget named aapdasetu-monthly was created with amount 5, owner email notifications at 80% actual and 100% forecast, and expiry matching the offer. Its initial currentSpend was 0 and currency field was empty. Verify the populated currency in billing. Alerts do not cap charges. Subscription spending protection was checked again and remained On. No payment method, upgrade or spending-limit removal was performed.

The available $100 would cover roughly 26.9 months at $3.72 if all other conditions stayed constant, but the observed offer/free-meter expiry limits the current deployment to at most 12 months before renewal or migration. Other account usage can shorten that period. At the quoted East Asia retail rates, loss of compute and P6 allowances would increase the 730-hour estimate to about $24.44/month, above current authorization. Export and restore-check the private SQLite backup before expiry and renew student eligibility or migrate before the allowance ends. The captured initial $0 portal reading predates mature billing data and does not certify future zero charges.

## Regional estimate in USD

Microsoft's public retail API returned the following on-demand consumption meters. Each row assumes one Linux VM, one regional Standard static IPv4, one persistent OS disk, 730 hours/month and light traffic within the available bandwidth allowance. Disk columns are monthly LRS managed-disk prices. E4 operations add $0.002 per 10,000 in these regions. Total uses the B2ats v2 and one P6 with **no student discount**. Queries excluded Windows, reservations, Spot, Cloud Services and page blobs. [Microsoft Retail Prices API](https://learn.microsoft.com/en-us/rest/api/cost-management/retail-prices/azure-retail-prices)

| Candidate region | B2ats v2/hour | B1s/hour | IPv4/hour | E4 32 GiB/month | P6 64 GiB/month | Total with P6/month |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Central India | 0.00615 | 0.0112 | 0.005 | 2.64 | 10.2070 | 18.35 |
| South India | 0.0133 | 0.0145 | 0.005 | 2.40 | 9.1863 | 22.55 |
| West India | 0.0120 | 0.0147 | 0.005 | 2.64 | 10.2070 | 22.62 |
| Southeast Asia | 0.0118 | 0.0132 | 0.005 | 2.40 | 10.2070 | 22.47 |
| East Asia | 0.0131 | 0.0146 | 0.005 | 2.40 | 11.2272 | 24.44 |

Representative query to refresh Central India prices in PowerShell. Substitute the candidate region, verify unit and product names, and reprice any alternative SKU before provisioning.

```powershell
$filter = "armRegionName eq 'centralindia' and priceType eq 'Consumption' and (armSkuName eq 'Standard_B2ats_v2' or armSkuName eq 'Standard_B1s' or meterName eq 'P6 LRS Disk' or meterName eq 'E4 LRS Disk' or meterName eq 'E4 LRS Disk Operations' or meterName eq 'Standard IPv4 Static Public IP')"
$uri = 'https://prices.azure.com/api/retail/prices?$filter=' + [uri]::EscapeDataString($filter)
do {
    $page = Invoke-RestMethod -Uri $uri
    $page.Items | Select-Object productName, meterName, skuName, retailPrice, unitOfMeasure
    $uri = $page.NextPageLink
} while ($uri)
```

## Eligibility and decision

Microsoft advertises $100 for 12 months for eligible students and 750 hours per month for specified burstable VM SKUs. Its broader free-service catalog lists up to two 64 GiB P6 SSDs for qualifying accounts. Renewal, existing use, subscription offer, matching meters, region and free-service expiry must be checked for this subscription. A P6 allowance does not extend by assumption to an E4. [Student offer](https://azure.microsoft.com/en-us/free/students) · [Free service meters](https://azure.microsoft.com/en-in/pricing/free-services/) · [Credit and renewal](https://learn.microsoft.com/en-us/azure/education-hub/faq)

- **Preferred conditional configuration** — Central India, Standard_B2ats_v2 (AMD x64, 2 vCPU, 1 GiB), one 64 GiB P6 OS disk **only with verified P6 coverage**, and one Standard IPv4. With compute and P6 fully covered and IPv4 charged, forecast $3.65 in credits per 730 hours ($3.72 for 744 hours). This leaves $1.28 of the $5 ceiling in a 31-day month for other forecast consumption. Check aggregate use and the full month, including resources outside this project that consume shared free quotas. [VM specifications](https://learn.microsoft.com/en-us/azure/virtual-machines/sizes/general-purpose/basv2-series)
- **Compute allowance alone** — Central India's E4 plus IPv4 costs $6.29/month before I/O. A charged P6 plus IPv4 costs $13.86/month before compute. Both exceed the ceiling. After all free meters expire, Central India E4 with B2ats v2 and IP costs about $10.78 plus operations at 730 hours, or $18.35 with P6. Recalculate before expiry. Any architecture above $5/month in student credits requires the owner's explicit approval before creation.
- **Resource fit** — Local Python process snapshots ranged from 87.94 MiB at one incident to 131.35 MiB after inference. Four simultaneous password operations may allocate about another 256 MiB. OS, Docker, TLS, builds and sustained concurrency need a separate Azure measurement. B1s offers 1 vCPU/1 GiB as a fallback where eligible. B2pts v2 requires ARM image, wheels and model validation before selection. [Local measurements](audit-artifacts/perf.log) · [B1 family](https://learn.microsoft.com/en-us/azure/virtual-machines/sizes-b-series-burstable)
- **Alternatives** — Container Apps replica-local storage is ephemeral. Persistent Azure Files uses SMB/NFS. App Service advises against placing SQLite on its network storage mounts. The app's SQLite WAL requires filesystem locking and shared memory on one host. The single-VM estimate buys a persistent managed block device mounted by one OS. [Container Apps storage](https://learn.microsoft.com/en-us/azure/container-apps/storage-mounts) · [App Service storage guidance](https://learn.microsoft.com/en-us/azure/app-service/configure-connect-to-azure-storage) · [SQLite WAL](https://www.sqlite.org/wal.html)

Even a 32 GiB Standard HDD S4 exceeds the compute-only allowance scenario. The retail disk meter was $1.6896/month in Central and West India and $1.536 in the other three candidate regions. With 730 hours of charged IPv4, the lowest total is $5.186 before disk transactions. S4 offers up to 500 IOPS and Azure plans to retire Standard HDD OS disks on September 8, 2028. This option does not meet the budget for an always-on demo in these regions. [Disk specifications](https://learn.microsoft.com/en-us/azure/virtual-machines/disks-types) · [OS disk retirement](https://learn.microsoft.com/en-us/azure/virtual-machines/disks-hdd-os-retirement)

## Supporting services and lifetime

The estimate includes the OS, app, private SQLite attachments, bounded logs and working backup on the same disk. Transfer a consistent backup to the owner's private local storage so VM/disk loss is recoverable. No second data disk, snapshot, vault, registry, remote logging, paid metric alert, NAT gateway, load balancer, DNS zone or purchased domain is included. TLS termination uses Caddy and the VM public IP's Azure-provided DNS label. Keep VNet, NIC and NSG within one region, with no peering. Avoid adding paid diagnostics, Defender plans or storage accounts.

Bandwidth assumption is at most 1 GB/month of project internet egress with at least that much of the first 100 GB monthly internet-egress allowance available. Include Vercel-facing API responses, remote backups and operator pulls. Review Cost Analysis after traffic begins and reprice sustained use. Actual charges may appear with a delay. [Bandwidth](https://azure.microsoft.com/en-us/pricing/details/bandwidth/) · [IP address and DNS label](https://learn.microsoft.com/en-us/azure/virtual-network/ip-services/public-ip-addresses/) · [Free meter usage and reporting lag](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/check-free-service-usage)

Forecast lifetime is the earliest of credit exhaustion, offer expiration, or the first date a required meter loses coverage and forecast spend exceeds authorization. At a steady $3.65/month, a hypothetical $25 uncommitted credit balance would fund about 6.8 months before those limits or other usage. Actual remaining balance and lifetime are unknown. Export and restore-check an off-host SQLite backup before expiry. Retain the app release identifier and a separate private copy of deployment configuration for migration. Keep spending protection enabled. [Spending limit and disablement](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/spending-limit)

## Account-specific checks to complete at sign-in

1. In Subscriptions, identify the enabled Azure for Students offer, verify spending limit **On**, select the exact subscription ID and inspect effective RBAC. In Education Hub or the account's Sponsorships balance view, read balance, currency, expiry and existing usage. Save only redacted findings. [Education Hub](https://learn.microsoft.com/en-us/azure/education-hub/navigate-costs) · [Student balance access](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/azurestudents-subscription-disabled)
2. In the selected subscription's Free services and billing views, confirm compute SKU hours and exact disk meter, unused quantity, dates and applicable regional limits. Reserve full retail cost for any unconfirmed meter. Verify total forecast with a 31-day month. Do not upgrade or change spending protection.
3. Inspect policy assignments including inherited location restrictions, regional and family vCPU quota, SKU restrictions, public-IP quota and provider readiness. A retail price alone says nothing about subscription availability. Repeat in the next eligible region after a quota, SKU, policy or capacity failure. [Regional SKU restrictions](https://learn.microsoft.com/en-us/azure/virtual-machines/error-sku-not-available)
4. Where Cost Management budgets support the account, create a monthly resource-group budget of $5 (equivalent in the billing currency), with forecast and actual notification thresholds. Record the notification recipient privately. Budget alerts can arrive after charges accrue. Keep the separate student spending limit in effect. [Cost Management budgets](https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets)

```powershell
az account list --query "[].{Name:name,State:state,ID:id}" -o table
az account set --subscription $verifiedStudentSubscriptionId
az account show --query "{name:name,state:state,id:id}" -o table
az provider show -n Microsoft.Compute --query registrationState
az provider show -n Microsoft.Network --query registrationState
az vm list-skus --location centralindia --size Standard_B2ats_v2 --all --query "[?resourceType=='virtualMachines'].{name:name,restrictions:restrictions}" -o json
az vm list-usage --location centralindia -o table
az network list-usages --location centralindia -o table
az resource list --resource-group rg-aapdasetu --query "[].{name:name,type:type,location:location}" -o table
```

After creation compare the resource-group inventory against the expected VM, managed OS disk, regional IP, NIC, NSG and VNet. In Cost Management → Cost Analysis, scope to this subscription and resource group, group actual usage by meter/resource, and reconcile discount, credit consumption and billed outlay separately. Review attached disk/NIC/IP associations and failed deployments in each attempted region before declaring the final cost audit complete.
