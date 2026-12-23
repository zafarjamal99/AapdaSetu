# AapdaSetu on Azure for Students

The production frontend is [AapdaSetu on Vercel](https://aapdasetu-six.vercel.app/), connected to [the Azure backend](https://aapdasetu-d23e9368.eastasia.cloudapp.azure.com/api/health). The live deployment uses East Asia, Standard_B2ats_v2 and a persistent 64 GiB P6 OS disk in rg-aapdasetu. Public authentication, reports, restart and redeploy persistence are verified. Use PowerShell 7 from the repository root. Current evidence and cost estimates are in [the deployment report](FINAL_DEPLOYMENT_REPORT.md) and [cost report](AZURE_COST_REPORT.md).

For an existing VM, skip provisioning, initial setup and Vercel cutover. Use PowerShell 7 from the repository root, verify the target subscription and set `$hostArgs` with the existing operator key as shown below. Back up the active database before using the Deploy action with an approved full commit SHA. Verify health and the existing synthetic receipt afterward. See [deployment checks](DEPLOYMENT.md#existing-azure-for-students-deployment) for the in-container readiness command.

## Verify the subscription and cost first

```powershell
# For a Windows shell opened before the official CLI installation
$env:Path = "$env:ProgramFiles\Microsoft SDKs\Azure\CLI2\wbin;$env:Path"
az account list --query "[].{Name:name,ID:id,State:state}" -o table
$sub = Read-Host 'Verified Azure for Students subscription ID'
az account set --subscription $sub
./infra/azure/Inspect-StudentSubscription.ps1 -Subscription $sub
```

If the account list is empty, run `az login` and finish Microsoft authentication. Check the offer, credit balance, expiration, unconsumed free-service meters, spending protection and existing workloads before selecting a SKU. Record the evidence without account identifiers. Confirm effective region policies, capacity, role permissions, compute and public-IP quotas. Verify the estimated whole-month cost fits the authorized $5 limit. Azure Cost Management or Education Hub may require a separate browser sign-in. [Microsoft student billing](https://learn.microsoft.com/en-us/azure/education-hub/navigate-costs)

## Provision and update

Use a dedicated SSH key stored outside the repository in the operator's private SSH directory. Generate one with `ssh-keygen -t rsa -b 3072` and choose a new filename and passphrase. Use the current administrator network's single public IPv4 for the NSG. Set the variables from the verified account findings. Select Premium_LRS only when the 64 GiB P6 allowance or the full estimate justifies it.

```powershell
# Required variables: $sub, $region, $size, $diskTier, $estimatedCredits, $adminIPv4, $privateKey
$plan = @{Subscription=$sub; Region=$region; Size=$size; DiskTier=$diskTier;
          EstimatedMonthlyCreditsUSD=$estimatedCredits; AdminIPv4=$adminIPv4; PublicKeyFile="$privateKey.pub"}
./infra/azure/provision.ps1 @plan
./infra/azure/provision.ps1 @plan -Apply
$hostArgs = @{Subscription=$sub; PrivateKeyFile=$privateKey}
./infra/azure/operate.ps1 @hostArgs -Action Setup
./infra/azure/operate.ps1 @hostArgs -Action Deploy -Commit (git rev-parse HEAD)
./infra/azure/operate.ps1 @hostArgs -Action Health
```

The template provisions one Ubuntu 24.04 x64 VM with a persistent managed OS disk, VNet/subnet, NSG, NIC and a Standard public IP with Azure DNS. The app image is built on the operator's machine and transferred over SSH, which keeps builds off the small VM. The source is an immutable Git revision. No local SQLite files, environment files or development accounts are copied. Caddy terminates HTTPS for the Azure hostname, sends only API paths to loopback FastAPI and sets the upstream Host to the production frontend hostname. The FastAPI origin check still sees the browser's Origin. Dashboard updates use HTTP polling. The local CPU model is part of the built image.

After a capacity, SKU or policy failure, inspect the operation errors and group inventory. Evaluate the next eligible region/size, reprice it and check for partially created regional resources before applying. Reuse matching resources. Reconcile failed mission-owned resources before retries that would duplicate infrastructure or disturb a disk. Retain error codes and attempted combinations in the progress log.

## Vercel cutover

The existing Vercel project is `zafar-340b/aapdasetu`, linked to GitHub production branch `main`. Verify direct Azure TLS, health JSON and anonymous 401 first. The script below reads the project's attached Azure public IP and checks both HTTPS responses before preparing the rewrite. Static files continue to be built with Vite. All API calls use relative paths and the host-only session cookie is issued through Vercel.

```powershell
./infra/azure/Set-VercelRewrite.ps1 -Subscription $sub
git diff -- vercel.json
git add -- vercel.json
git commit -m "Forward AapdaSetu production API to the verified Azure backend"
# Publish via the existing integration once the reviewed branch is ready for main.
git push origin HEAD:main
npx vercel inspect https://aapdasetu-six.vercel.app --scope zafar-340b
node scripts/public-smoke.mjs probe
```

Check the deployment SHA behind the production alias after GitHub and Vercel finish. Run create/verify with the isolated QA credential in [the verification record](audit-artifacts/azure-baseline.md). Capture the original successful receipt. Check the same SQLite row on Azure, repeat after restarting the service/container, restarting the VM and redeploying the same commit, and sign in again. Use a test window for the VM restart. Run role-specific and provider journeys on the public site before updating the verdict. No operational SOS or dispatcher contact is needed.

## Operations, backup and rollback

```powershell
./infra/azure/operate.ps1 @hostArgs -Action Logs
./infra/azure/operate.ps1 @hostArgs -Action Stats
./infra/azure/operate.ps1 @hostArgs -Action Receipt -ReceiptId $qaReceiptId -QAMarker $qaMarker
./infra/azure/operate.ps1 @hostArgs -Action Restart
./infra/azure/operate.ps1 @hostArgs -Action Health
az vm restart --subscription $sub -g rg-aapdasetu -n vm-aapdasetu
# Repeat health + public receipt checks when the VM returns.
./infra/azure/operate.ps1 @hostArgs -Action Backup -BackupFile $newPrivateBackupPath
./infra/azure/operate.ps1 @hostArgs -Action Deploy -Commit $fullReviewedCommit
```

The app runs as UID 10001, with a private bind mount at `/data`. The active host directory is reached via `/srv/aapdasetu/current`. `aapda.sqlite3` holds accounts, audit records, incidents and private attachment blobs. Use the online backup command to capture WAL transactions, validate integrity and remove sessions from the snapshot. Store each copy off-host on encrypted operator storage with private ACLs. Monitor space used by snapshots and Docker images. Choose and restore-check a snapshot before removing older recovery copies.

For recovery, quiesce writes, take a fresh backup, verify the snapshot and matching image revision, and obtain approval for any loss of intervening writes. The restore action creates a separate database directory and retains the pre-restore store. Reauthentication is required. A previous app image may be redeployed directly only if its schema is compatible. Record the previous release and snapshot as a pair before a migration. For an incompatible rollback, stage and validate the matching release/database pair in isolation, then complete the cutover in a maintenance window.

```powershell
./infra/azure/operate.ps1 @hostArgs -Action Restore -BackupFile $approvedPrivateSnapshot -ConfirmRestore
./infra/azure/operate.ps1 @hostArgs -Action Health
```

## Inventory and billing

```powershell
az resource list --subscription $sub -g rg-aapdasetu --query "[].{Name:name,Type:type,Region:location}" -o table
az disk list --subscription $sub -g rg-aapdasetu --query "[].{Name:name,State:diskState,Size:diskSizeGb,Tier:sku.name}" -o table
az network public-ip list --subscription $sub -g rg-aapdasetu --query "[].{Name:name,Attachment:ipConfiguration.id}" -o table
$scope = "/subscriptions/$sub/resourceGroups/rg-aapdasetu"
$costUrl = "https://management.azure.com$scope/providers/Microsoft.CostManagement/query?api-version=2025-03-01"
az rest --method post --url $costUrl --body '@infra/azure/cost-query.json' --headers Content-Type=application/json --query properties
```

Cost data can lag. If the offer does not expose this API, use the signed-in billing interface and record its limitations. Check actual charges, credit balance and unused allowances separately. Where supported, create an RG-scoped monthly budget equivalent to US$5 in the account's billing currency, with actual/forecast notifications to the account owner. An alert does not stop charges. Verify that subscription spending protection remains enabled. [Microsoft budget setup](https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets)
