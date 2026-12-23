# AapdaSetu deployment report

**CORE APPLICATION DEPLOYED — SOME FEATURES LIMITED** · Verified on 23 December 2026 UTC.

The existing supported application is running on Azure and connected to the original Vercel URL. Public authentication, incident reporting and SQLite persistence passed. Hardware-dependent features and field suitability retain the limitations recorded in the earlier audit. [Public verification evidence](audit-artifacts/azure-live-verification.md)

| Item | Verified result |
|---|---|
| Public frontend | https://aapdasetu-six.vercel.app/ |
| Public backend | https://aapdasetu-d23e9368.eastasia.cloudapp.azure.com/ — API paths are served here |
| Subscription | Enabled Azure for Students, Owner access, spending protection On |
| Hosting | East Asia, Ubuntu 24.04 x64, Standard_B2ats_v2, 2 vCPU, 1 GiB RAM |
| Storage | One attached 64 GiB P6 Premium_LRS OS disk. Private persistent SQLite bind mount, schema 3, WAL. Photos are private database blobs. |
| Inventory | rg-aapdasetu contains vm-aapdasetu, os-aapdasetu, nic-aapdasetu, pip-aapdasetu, nsg-aapdasetu and vnet-aapdasetu. One project budget is configured. |
| Release | Backend image 8519cb921afbbdbe043e45858aca88777fe2cdf9. Same Vercel production Git revision was READY with the API rewrite. |
| Health | Public and direct HTTPS returned HTTP 200 with `{"status":"ok","database":"ok","schema":3}`. Anonymous public `/api/me` returned HTTP 401. |
| Public citizen journey | Headless Chromium registered QA account 2, signed out/in, checked the secure HttpOnly host-only SameSite=Strict cookie and reload persistence, submitted low-severity synthetic incident 1, retrieved it and verified staff denial. |
| Mandatory persistence | Exact Azure SQLite receipt matched. Fresh public sign-in and receipt retrieval passed after container restart, controlled redeployment and VM restart. Post-reboot SQLite integrity/schema/WAL and the original private attachment passed direct checks. |
| Backup and recovery | Online cloud snapshot validated and copied to private local storage. A separate local restored file passed integrity, retained original receipt 1 and had zero sessions. Production records stayed in place. |
| Public staff workflow | Dedicated QA roles verified hospital review, capacity, vehicle/location, allocation, bed reservation/release, mission progression and audit history. Staff test incident 3 resolved, test hospital unverified and vehicle unavailable afterward. |
| Public offline and live updates | Real offline reload and queue produced exactly one synchronized receipt 2. Staff acknowledgment appeared automatically in 29,234 ms. API responses were absent from the service-worker cache. No JavaScript exceptions were observed. |
| Public maps and providers | 15 OSM tiles loaded. Weather and river returned live results, stale=false, three forecast days. OSRM returned two routes, first 4,207.9 m and 426.6 s with 114 points. |
| Public CPU inference and images | Icon produced zero detections in 23.93 ms. Dog photograph produced dog, bicycle and car in 20.60 ms. Upload and private JPEG retrieval passed, 6,351 bytes. |
| Internal SOS | Clearly labeled synthetic receipt 4 was forced critical and then resolved. No external emergency channel was contacted. |
| Tests | CI 51405818681 completed successfully with 51 Python, 11 frontend and 17 browser cases, lint/types/build, dependency audits and Docker build/health. Separate affected-suite local rerun passed all five cases. |
| Performance | Container readiness 2.920 s initially and 2.383 s on redeploy. One sample showed 60.86 MiB working memory, 215,715,840-byte cgroup peak, CPU 0.09% and loopback health 2.528 ms. Post-reboot sample showed 154.1 MiB, CPU 0.58%, 539 MiB host memory available. Disk use was 3.0 GiB of 61 GiB. These are demonstration samples. |
| Security | Valid public TLS, password SSH disabled, SSH source restricted to one administrator /32, public HTTP/HTTPS only, app bound to loopback, UID/GID 10001, read-only application root and restart policy enabled. SQLite mode 0600, owned by UID 10001. Docker, Caddy and unattended updates were active after reboot. |
| Dependency exception | Pillow 13.0.0 retains CVE-2026-137940. Its affected ImageMath operation is unused and uploads accept JPEG/PNG with RGB normalization. Fixed 13.1.0 was absent from PyPI. One reviewed advisory exception is documented in SECURITY.md. Other Python audit findings were absent and npm audit found zero vulnerabilities. |
| Cost and lifetime | Initial observed credit $100/$100, December cost $0, expiry 23 December 2027. Forecast $3.72 student credit per 31-day month while verified compute/P6 allowances apply and demonstration egress fits the available free allowance. Current offer limits deployment to at most 12 months before renewal/migration. [Cost audit](AZURE_COST_REPORT.md) |

```mermaid
flowchart LR
    browser[Browser] -->|HTTPS| vercel[Vercel frontend]
    vercel -->|API rewrite over HTTPS| caddy[Caddy on Azure VM]
    caddy -->|loopback| api[FastAPI single worker]
    api --> db[(Persistent SQLite and private photos)]
    api --> model[ONNX CPU model]
    api --> providers[Weather and routing providers]
    db --> backup[Private off-host backup]
```

[Deployment, maintenance, backup and recovery commands](AZURE_DEPLOYMENT.md) · [Successful CI run](https://github.com/zafarjamal99/AapdaSetu/actions/runs/51405818681)

Public software deployment has no remaining account-access blocker. No payment method, Pay-As-You-Go upgrade or spending-protection removal was performed. Forecasted infrastructure consumption uses student benefits. Mature discounted charges remain subject to billing reporting. The Cost Management query API rejected the offer type, and the new budget's currency field was initially empty. Inspect its populated currency and account usage in billing.

The application remains an educational portfolio system. Ordinary object detection, modelled weather and route advice retain their documented scope. Physical mesh/BLE, external emergency dispatch and field validation require separate resources or validation recorded in FINAL_FUNCTIONALITY_AUDIT.md. The single VM interrupts service during updates or outages. Keep private backups and renew or migrate before the observed benefit expiry. Replace Pillow with the fixed released wheel and remove the scoped advisory exception when available.

QA accounts and synthetic audit records remain identifiable. The original restart receipt is retained for future recovery checks. Credentials and cloud backup files are stored privately outside Git.
