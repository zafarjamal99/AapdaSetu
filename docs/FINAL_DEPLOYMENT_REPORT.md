# AapdaSetu public deployment report

**DEPLOYMENT BLOCKED** · 23 December 2026. Microsoft Azure CLI 2.94.1 is installed. The official interactive sign-in finished with “No subscriptions found” for the signed-in account. A subsequent subscription list was empty. The Azure portal also requires sign-in in the in-app browser. Access to the account and directory holding an active Azure for Students subscription is required. This attempt created no Azure resources. The public frontend is up and the API is unavailable. [Public site](https://aapdasetu-six.vercel.app/) · [HTTP and browser evidence](audit-artifacts/azure-baseline.md)

The pushed checkpoint is `b2e6cf2` on `deployment/azure-students`. Its existing GitHub Actions run passed frontend lint, types, unit tests, production build, Python lint/format and backend tests. The browser run reported 12 passed and two failed. The operations case encountered HTTP 429 on registration. The citizen reporting case timed out waiting for the report button. Deployment remains gated on resolving and rerunning these failures. Later dependency-audit and Docker stages were skipped by CI. [Workflow evidence](https://github.com/zafarjamal99/AapdaSetu/actions/runs/51315228860)

| Check | Observed result |
|---|---|
| Frontend | HTTP 200. Chromium rendered the sign-in form. Vercel's API identifies Git deployment `f27c80f` as READY for production. The existing project is linked to GitHub `main`. |
| Public API and authentication | `GET /api/health` and `GET /api/me` returned HTTP 404, text/plain, with Vercel `NOT_FOUND`. No Azure upstream or API rewrite exists in the deployed project. The expected anonymous response from FastAPI is HTTP 401. |
| Public sign-in, reports and persistence | No public test account or incident receipt was created. Service/container restart, Azure VM reboot and redeploy verification require one successful public submission. |
| Azure account and costs | Azure for Students is the requested offer. Actual offer, permissions, remaining credit, expiry, spending protection, free meter balances, quotas, billing and resource inventory await authenticated inspection. No resource-creation, upgrade or payment operation was issued. |
| Backend URL, region, VM size, CPU and RAM | No deployed Azure endpoint or allocations. First candidate is Central India, Standard_B2ats_v2, 2 vCPU and 1 GiB. Actual eligibility and available capacity determine selection. |
| Local control | Existing backend returned HTTP 200 with `{"status":"ok","database":"ok","schema":3}`. Docker reported 66.96 MiB and 0.22% CPU at sampling time. The SQLite file passed a read-only integrity check and uses WAL. |
| Independent verification of test harness | An isolated HTTPS instance accepted browser registration, sign-in and a low-severity incident. The citizen received HTTP 403 on the staff endpoint and could sign in again and read the original incident after an application restart. The separate container rehearsal checked snapshot, restore and the exact synthetic receipt. |
| Features and AI | Earlier local audit verified real CPU ONNX inference and live provider calls. Public weather, routing, map, hospital/fleet, status polling, offline replay and inference await a working Azure backend. The local performance log includes a process RSS sample of 131.35 MiB after inference. [Local audit](FINAL_FUNCTIONALITY_AUDIT.md) · [Public verification steps](audit-artifacts/azure-feature-checks.md) |
| Security and performance | Local source and container checks cover host-only secure cookies, role enforcement, private attachments, loopback binding and non-root ownership. Caddy parsed the Azure configuration. Actual Azure certificate, ports, firewall, effective rate limiting, filesystem, running release, CPU, memory peak, startup, database/API latency and bandwidth remain unmeasured. |
| Inventory | Planned group `rg-aapdasetu`, one VM and OS disk, NIC, NSG, VNet and public IP. No matching Azure resources were created by this execution. Account-wide inventory and observed charges require sign-in. |
| Monthly estimate and lifetime | Estimated $3.72 in student credits for a 31-day month **if** both the VM and P6 free meters cover the full month, IPv4 is charged and light egress fits the remaining allowance. Compute-only coverage with an E4 exceeds the $5 cap. Available balance, actual spend and account-specific deployment lifetime remain unknown. [Five-region cost comparison](AZURE_COST_REPORT.md) |

## Proposed deployment path

```mermaid
flowchart LR
    browser[Browser] -->|HTTPS| vercel[Vercel frontend]
    vercel -. "Pending /api/* rewrite" .-> caddy[Caddy on Azure VM]
    caddy -->|loopback| api[FastAPI single worker]
    api --> db[(SQLite and private photos on managed disk)]
    api --> model[Local CPU ONNX model]
    api --> providers[Weather and routing providers]
    db --> backup[Private off-host recovery copy]
```

## Resume

1. Sign in to the Azure portal with the account holding the active student subscription, complete MFA and student activation if required, and verify the subscription is visible. Then authenticate that account through `az login`. No credentials are needed in chat.
2. Select the enabled student subscription and inspect benefits, quotas and policies. Keep spending protection enabled. Inspect actual remaining monthly free meters and approve the full forecast against the $5 limit before provisioning. Prefer the eligible Indian region with the lowest total cost. Recheck eligible regions when Azure returns a placement failure.
3. Provision the scoped resources, deploy a reviewed commit, and verify direct TLS, schema 3 and anonymous 401. Generate and publish the Vercel rewrite using the existing Git integration. A live backend URL is required for this step.
4. Run public Playwright and the read-only Azure SQLite receipt check. Repeat on service/container restart, VM reboot and redeploy. Run provider and staff journeys, record live timings, backup/restore evidence, inventory and cost information, then update this verdict. [Deployment, update, rollback, backup and recovery commands](AZURE_DEPLOYMENT.md)
