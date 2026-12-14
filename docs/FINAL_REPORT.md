# AapdaSetu implementation report

14 December 2026 · Local release candidate · Application checkpoint `71d33c3`

**[Open the local application](http://127.0.0.1:8000/) · [View 18 workflow captures and layout sheets](GALLERY.html) · [Read verification details](VERIFICATION.md)**

## Executive summary

The original dashboard displayed invented capacity, sensor readings, network health, vision metrics and dispatch outcomes. The replacement connects reporting and coordination workflows to an authenticated API, a persistent local database, real upstream services and CPU inference. The reviewed database starts empty. Only test databases contain fixtures.

**Ready for local evaluation and a supervised pilot with test data.** Public deployment, official emergency-service escalation, trained staffing, field validation and radio hardware remain outside the verified scope. An SOS receipt means the selected installation accepted a report. Staff acknowledgement is a second, explicit event. Contact emergency services directly for urgent help.

## Feature verification

| Capability | Original | Implementation and evidence | Limit |
|---|---|---|---|
| Accounts and roles | Dashboard identity only | Citizen signup and session login, administrator promotion, role changes, logout and session revocation verified by API tests and separate browser contexts | No mailbox verification, MFA or external identity provider |
| Persistence and health | Volatile objects and constant infrastructure status | SQLite WAL, two ordered migrations, real database and schema probe, OpenAPI, transactional audit, restart and backup tests | One host and process, no high availability |
| Incidents and SOS | Local packet IDs and timed confirmation | Create, view, edit, withdraw, image upload, acknowledge, assign, start, resolve, release and inspect history. Duplicate UUID replay and role isolation tested. Browser run tracked SOS through resolution | Notifications use foreground polling. No official dispatch or external paging |
| Hospitals | Static arrays | Operator registration and updates, administrator verification, proximity search, separate capacity timestamps, reserved beds and history. Browser tests and concurrent last-bed checks passed | Operator-reported availability requires timely confirmation |
| Fleet | Fixed units and locations | Registered vehicle, capacity and operator assignment, permission-based single position update, availability and mission transitions tested | Browser test used controlled coordinates. No physical GPS or continuous tracking claim |
| Allocation | Prewritten plan and invented improvement percentages | Priority-ordered nearest feasible combinations using seats, active operators, position freshness and verified beds. API tests cover infeasibility, manual selections and concurrent assignments | Greedy great-circle estimate. Review road conditions separately |
| Weather and river context | Random readings and simulated surge | Open-Meteo weather, rainfall interval, wind, temperature, elevation, three forecast days and GloFAS discharge. Verified live calls, cached responses, offline saved copy and provider failure cases | Model estimates. No IMD, gauge, local inundation map or validated warning |
| Routing and hazards | Static route lines and travel times | OSRM road geometry, metres, duration and alternatives on Leaflet. Operator road circles, closure marking and recalculation. Live browser result returned two routes. Publication and clearing also tested | Checks returned candidates only. Missing hazards or road closures remain possible. No safety guarantee |
| Image analysis | Scripted feed, confidence and performance | Hash-verified YOLOX Nano ONNX on CPU. Positive sample, empty image, invalid files, boxes, latency and overload checks passed | Generic objects only. Manual stills, no connected feed or disaster-specific assessment |
| Installable client and offline reports | Phone simulator | Manifest, local icons, versioned shell, account-scoped IndexedDB, reconnection, photo retry and honest pending states. Tested offline reload, lost response, account switch, delayed upload and denied storage | Keep app open to retry. No OS installation or physical-device guarantee. Storage-restricted online retry lasts only for this tab |
| Interface | Desktop demo plus separate simulation | One English workspace, map input, role navigation, light and dark themes, keyboard return, mobile drawer, permission errors and responsive forms. Chromium checks at 1440 × 940, 820 × 1080 and 390 × 844 | Original demo translations retired with their unsupported claims. Other languages and assistive technologies require review |
| BLE and remote imagery | Simulated mesh and feeds | Fabricated indicators removed. [BLE feasibility](OFFLINE.md) and [imagery options](PROVIDERS.md) documented | Unsupported without a native relay system, suitable hardware or authorized sources |
| Deployment | Stateless Vercel rewrite and multiple servers | Windows launcher and single-host Docker service built, migrated, started and probed. Development restart and production-setting container checks passed | No public release, TLS termination test or hosted CI run |

## Verification results

| Suite or gate | Passed | Failed | Skipped | Conditions |
|---|---:|---:|---:|---|
| Python | 46 | 0 | 0 | Includes API, database, provider, image and recovery cases with weights installed |
| Vitest | 11 | 0 | 0 | Component and input regressions |
| Playwright local suite | 8 | 0 | 0 | Final rerun in 52.9 seconds, including restricted storage and network fault injection |
| Additional live browser case | 1 | 0 | 0 | Passed in an earlier integrated 9/9 run before the last storage-only changes |

**66 distinct tests passed across the recorded runs.** The ninth browser test is opt-in. It previously failed when DNS could not resolve the route service and later passed with live services. Two injected network failures initially failed to reach requests when a worker took control. Those tests now isolate request interception. The offline reload test retains the real service worker. All four report tests and then the full eight-test local suite passed after correction.

The Vite production build, strict TypeScript, ESLint, Ruff lint and format checks, Python dependency consistency and Compose configuration passed. The screenshot gallery loaded all 19 assets including the logo. Chromium and axe checks found no violations under the selected WCAG A/AA rules in the tested states. The checks do not certify accessibility or emergency readiness.

## Security

The original gateway had unrestricted access and wildcard CORS. The new server enforces role and record checks, hashes passwords with Argon2id, stores session digests, revokes privilege changes, checks request origins and applies resource limits. Image decoders verify media and strip metadata from attachments. The browser shell excludes operational data. Private files are kept outside static serving paths.

The independent audit flagged upload blocking, stale edits and accidental public storage. These were corrected and reviewed again. A further change supports online reporting when IndexedDB is denied. An account switch never authorizes sending another account's queue. External API clients must supply expected_updated_at to get browser-equivalent stale-write protection.

npm reported zero known vulnerabilities. The initial pip-audit scan of all pinned runtime packages reported none. Subsequent PyPI and OSV refreshes encountered DNS errors. Recheck advisories at deployment. A host administrator can change the database, shared devices can expose pending data, snapshots require access controls, and foreground polling cannot substitute for staffed escalation. See [security review](SECURITY.md).

## Measured performance

On this Windows workstation, 100 sequential in-process reads after warm-up gave median/p95 latencies of 12.17/14.35 ms for health and 16.25/20.23 ms for a 50-incident list. The compiled entry was 92.86 kB gzip and the separately loaded map was 44.67 kB gzip. Database indexes support the dispatch queue, scoped reporting, active missions and history. Image data stays outside list responses.

A live probe measured 4,201.94 ms for cold weather and river data and 16.50 ms for a cached repeat. Two road alternatives took 1,308.98 ms. Local image analysis of the upstream dog sample took 214.27 ms including model initialization and 20.68 ms of inference. The returned labels were dog, car and bicycle. These are individual observations. No accuracy or time-saving percentage was inferred.

## Launch and deployment

From the checkout root on Windows with Python 3.11 and Node 24 LTS or compatible later Node installed, run

```powershell
powershell -NoProfile -File .\start.ps1
```

The local service uses [the workspace](http://127.0.0.1:8000/), [API index](http://127.0.0.1:8000/docs), [OpenAPI](http://127.0.0.1:8000/openapi.json) and [health](http://127.0.0.1:8000/api/health). Development needs no credentials or environment variables. Data defaults to data/aapda.sqlite3. Create a citizen account. To review administrative workflows, a trusted local operator must verify the registered account and promote it with `.\.venv\Scripts\python -m backend.manage promote YOUR_REGISTERED_EMAIL admin`, then sign in again. No privileged password is shipped.

Compose users can run `docker compose up -d --build --wait`. This uses a separate persistent volume. Production requires AAPDA_ENV=production and the exact HTTPS AAPDA_ORIGIN. Configure AAPDA_WEATHER_URL, AAPDA_FLOOD_URL and AAPDA_OSRM_URL with approved services to enable those integrations. Keep one worker, enforce client limits at the TLS edge, restrict access to storage and rehearse recovery. See [deployment and rollback](DEPLOYMENT.md), [.env.example](../.env.example) and [external requirements](BLOCKERS.md).

## Inventory and evidence

- [Original audit](AUDIT.md) traces the paths at 834a147. [Architecture](ARCHITECTURE.md) and [decisions](DECISIONS.md) record the new boundaries.
- Backend work lives in backend/main.py, backend/app, backend/migrations and backend/manage.py. Runtime dependencies include FastAPI, Uvicorn, Argon2, Pillow, HTTPX, NumPy and ONNX Runtime. SQLite is bundled with Python. The model installer and license are in scripts.
- The client uses React, TypeScript, Vite, Leaflet, Lucide, Manrope and Public Sans. See web/, public/, scripts/precache.mjs and [third-party notices](../public/THIRD-PARTY-NOTICES.txt). The simulated phone, mesh, telemetry and stateless gateways are removed from the release.
- Verification lives in backend/test_*.py, tests/, web/workspace.test.tsx and e2e/. [Verification log](VERIFICATION.md) records conditions and failures. [Gallery](GALLERY.html) contains 18 captures and contact sheets with test records and attributed map imagery.
- Git checkpoints are e7a2eab for the audit, e25ab7f for offline and deployment tooling, 439e0fe for backend and providers, 5c47235 for integration, b0eab22 for review fixes and 71d33c3 for the application and visual evidence. The reporting commit follows the application checkpoint. Work remains local.

## Final assessment

The verified deliverable is a functional local coordination application with real service integrations and explicit failure states. Public provider availability, physical devices, account ownership, production operations and official responder links require external arrangements. The software has not been certified for emergency use.
