# AapdaSetu independent functionality audit

15 December 2026 · Local Windows review · Baseline `c39d228` plus the changes in this checkout

## Executive summary

**Partially Functional · 358 of 383 applicable checks passed (93.47%).** The local coordination workflow works across accounts, including persistent reporting, operator acknowledgement, dispatch, hospital reservations, vehicle updates, road routing, resolution and offline retry. The release gate for public emergency operations remains closed. An SOS reaches this application's operators only. No emergency-service dispatch, live radio network, local flood-depth forecast or damage assessment was demonstrated.

[Open the reviewed build](http://127.0.0.1:8852/) · [Individual checklist](FINAL_CHECKLIST.md) · [33 screenshots](audit-artifacts/SCREENSHOTS.md) · [Evidence directory](audit-artifacts/)

| Scope | Pass | Partial | Fail | Mock | Missing | Blocked | Not applicable |
|---|---:|---:|---:|---:|---:|---:|---:|
| 394 evaluated items | 358 | 8 | 0 | 0 | 0 | 17 | 11 |

There are 387 explicit checkboxes and seven separately scored end-to-end journeys. The procedural sections are covered below. Only 11 justified exclusions leave the denominator. The calculation is 358 ÷ (394 − 11) × 100. The score weights requirements equally and conveys no safety probability. Per the hardware instructions, unsupported live acquisition and physical mesh requirements count as blocked even where the required implementation is absent. The zero in Missing must be read with that classification.

## Feature matrix

No area had a final FAIL, MOCK or MISSING classification. The per-item checklist gives implementation paths, evidence, scope and remaining issues.

| Area | Pass | Partial | Blocked | N/A |
|---|---:|---:|---:|---:|
| 2 · Startup | 14 | 0 | 0 | 0 |
| 3 · Accounts and roles | 16 | 0 | 0 | 1 |
| 4 · Persistence | 17 | 0 | 0 | 0 |
| 5 · Incidents | 18 | 0 | 0 | 0 |
| 6 · SOS | 16 | 0 | 0 | 0 |
| 7 · Maps | 15 | 0 | 0 | 0 |
| 8 · Weather | 16 | 0 | 0 | 0 |
| 9 · Flood and hazard intelligence | 13 | 2 | 0 | 0 |
| 10 · Road routing | 15 | 0 | 0 | 2 |
| 11 · Object detection | 20 | 0 | 0 | 0 |
| 12 · Imagery | 7 | 0 | 1 | 4 |
| 13 · Hospitals | 16 | 0 | 0 | 0 |
| 14 · Fleet | 16 | 0 | 0 | 0 |
| 15 · Allocation | 15 | 0 | 0 | 1 |
| 16 · Cross-session updates | 12 | 0 | 0 | 1 |
| 17 · Offline and PWA | 14 | 1 | 0 | 0 |
| 18 · Bluetooth mesh | 1 | 0 | 14 | 0 |
| 19 · Interface | 25 | 3 | 0 | 0 |
| 20 · Layout and accessibility | 16 | 0 | 0 | 0 |
| 21 · Security | 21 | 0 | 0 | 2 |
| 22 · Failure handling | 23 | 0 | 0 | 0 |
| 23 · Performance | 12 | 0 | 0 | 0 |
| 25 · Complete journeys | 6 | 1 | 0 | 0 |
| 27 · Deployment | 14 | 1 | 2 | 0 |

## What was tested

The original Git worktree was clean. The audit exercised one-origin React and FastAPI builds with isolated SQLite files, separate Chromium contexts, synthetic accounts, actual HTTP requests, direct SQL and independent provider comparisons. The Playwright server used 127.0.0.1 port 8746. Its role-management helper targets only .e2e databases. One Docker project used port 8851 for disposable restart tests and has been stopped. A second clean project serves the review build on port 8852 and has no seeded accounts. No external alert, public deployment or production data change was performed. The existing local instance on port 8000 was left alone. Use 8852 for this revision.

### Final automated results

| Command or run | Actual result |
|---|---|
| `.venv\Scripts\python.exe -m pytest -v` | [51 passed in 24.71 s](audit-artifacts/final-pytest.log), zero failed or skipped. Includes API, role, provider error, algorithm, image, recovery and database cases. |
| `npm.cmd test` | [11 passed](audit-artifacts/final-test.log), zero failed or skipped. Component and unit tests. |
| `npm.cmd run e2e` with live providers, real photo and six viewports | [15 passed in 1.8 minutes](audit-artifacts/final-browser.log), zero failed or skipped. One Chromium worker. |
| `playwright test extended` with EXTENDED_AUDIT and LIVE_PROVIDERS enabled | [3 passed in 59.2 s](audit-artifacts/extended.log), zero failed or skipped. Fresh DB. |
| `playwright test extended -g "conditional recovery"` with EXTENDED_AUDIT enabled | [1 additional case passed in 9.6 s](audit-artifacts/conditional.log). The server rejected an invalid photo with 415, its report survived removal of the failed attachment, and the administrator had to record a reason to release the assignment. |
| `npm.cmd run e2e` using the default configuration | [14 passed in 1.4 minutes](audit-artifacts/default-browser.log). Overlaps integrated cases. Live public providers and the extended group are opt-in. |
| `ruff check backend scripts tests`, `ruff format --check backend scripts tests`, `python -m pip check` | [Checks passed, 29 files formatted](audit-artifacts/final-ruff.log). [No broken dependencies](audit-artifacts/pip.log). |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | [ESLint](audit-artifacts/final-lint.log), [TypeScript](audit-artifacts/final-types.log), [production Vite build and worker generation](audit-artifacts/final-build.log) exited successfully. Git diff whitespace check passed. |
| `npm.cmd audit --audit-level=high` and `python -m pip_audit --disable-pip --no-deps -r requirements.txt --progress-spinner off` | [npm](audit-artifacts/npm-audit.log) found 0 vulnerabilities and [Python runtime scan](audit-artifacts/pypi-audit.log) found no known advisories in supplied pins. Initial sandbox DNS failure was retried with registry access. This excludes unlisted packages and OS advisories. |
| Compose config, clean build, startup and restart | [No-cache build](audit-artifacts/clean-build.log) ran npm ci, installed 226 packages and Python wheels and verified the upstream model. [Final build](audit-artifacts/launch.log) served HTTP 200 and schema 3. [Restart test](audit-artifacts/docker-restart.log) retained original cookie and SOS. |
| Chromium public shell and axe | [Installability errors were empty](audit-artifacts/public-shell.log). No tested WCAG A/AA violations. Keyboard focus outline measured 3 px. No physical installation or screen-reader certification. |

**81 distinct passing tests** across the 51 + 11 + 15 + 3 + 1 groups. The 14 default browser cases are not added again. The suite exercises actual database and session state, contention, uploads, inference and network recovery. Controlled fixtures cover errors, old timestamps, geometric intersections, stale data and retry logic. Those tests do not establish live connectivity. No line-coverage percentage was measured.

### Remediation and rerun history

- An ancillary hospital request could previously suppress the entire incident refresh. Independent section requests now merge only successful data, keep errors visible, distinguish unavailable from empty, and preserve incident notifications. The outage regression covers initial visibility and a second newly submitted SOS with its actual toast. Unknown or unauthorized hashes have a recovery view.
- Categories were missing. Typed category selection now persists through migration 003 and works in edits, search and retry. A populated schema-2 database with an original-format request digest was upgraded and retried without duplicating the report.
- The first integrated audit [failed three cases](audit-artifacts/initial-integrated.log). Repeated route changes exhausted the shared read budget and two dispatch cards matched one selector. The client now reuses recently loaded sections on navigation and polls visible data, while manual refresh remains available. The assignment test now selects the intended incident. A [second run](audit-artifacts/second-integrated.log) exposed a second ambiguous role control. Its selector now targets the exact user label.
- A [third run](audit-artifacts/third-integrated.log) hit the real authentication quota during fixture signup. The public shell check now runs signed out, and fixture creation is sequenced around the cross-session test. The server's authentication and read quotas were retained. The final 486 server request log entries contained no 429 or 5xx responses. Expected authentication, permission and damaged-upload failures remained visible. The production risk of multiple people sharing one peer address is discussed below.
- A visual check showed low-severity pins overlapping critical reports. Critical markers now render above lower priorities, with a browser regression. Large queues display 50 reports initially with a tested expansion control. The weather view exposes the actual river model cell and a route handoff. Image review displays local upload provenance. Hospital figures separate reserved beds and occupied or otherwise unavailable capacity.
- The independent review challenged refresh failures, proxy trust, migration proof, multiple matching controls, installation status and passive propagation. Regression tests or direct probes now cover each local claim. Production TLS and the installed-device experience remain unverified.

## Journey evidence

| Journey | Verdict | Observed result |
|---|---|---|
| A · Citizen emergency | PASS | Separate UI registration and map tests plus one continuous citizen session for ordinary report, SOS, acknowledgement and resolution. The multi-role test creates accounts via the registration API. |
| B · Hospital | PASS | Operator created 12 beds and changed availability from 3 to 5. Verification made it visible, one reservation was released, and SQL retained timestamps. |
| C · Rescue | PASS | Registered a four-seat vehicle, reported location, enabled availability, received a mission, plotted an OSRM route, started and resolved. |
| D · Disaster intelligence | PARTIAL | Weather, modeled discharge change, a grid marker and a follow-on OSRM route worked. No validated flood-risk or inundation product. |
| E · AI analysis | PASS | A JPEG, a different PNG and a damaged input exercised real inference, changed output, clearing and rejection. Blank control produced no boxes. |
| F · Offline SOS | PASS | Offline reload preserved one pending photo SOS. Reconnection produced one persisted report marked reported and one attachment. No false operator acknowledgement. |
| G · Role boundary | PASS | Citizen got 403 from the staff directory and 404 for another account's private incident. Self-promotion and unauthorized changes were rejected independently. |

[Direct SQL checks](audit-artifacts/database.log) on the final browser file found 21 accounts, 66 incidents, 10 SOS reports and four images. No duplicate reporter/client ID pairs or foreign-key violations were found. SQLite integrity was ok. The resolved incident retained both assignments and five events in order, from reported through acknowledged, assigned and in progress to resolved. A separate [zero-capacity test](audit-artifacts/zero-capacity.log) confirmed that no vehicle or zero available beds prevented assignment without corrupting reservations. Concurrent competing assignments produced one success and one 409.

## Authenticity and data provenance

| Feature or metric | Evidence and limitations |
|---|---|
| Incident totals, SOS delivery state, history | Authenticated, role-filtered SQLite rows and audit events. A server receipt is distinct from operator acknowledgement. Local queued counts come from the actual outbox. |
| Hospital capacity | Operator values, reservation transactions and a separate bed freshness timestamp. Free equals reported available less reserved. The remaining total can include unavailable beds. There is no patient admission ledger or official live hospital feed. |
| Fleet | One-time, permission-based browser coordinates and a stored timestamp. The tests use browser geolocation inputs. No continuous GPS, interpolated movement or dedicated hardware claim. |
| Dispatch | Priority-ordered greedy selection with distance, availability, capacity, position freshness, hospital verification, recent beds and operator exclusivity. Known small case yielded vehicle IDs 1, none, 3. These great-circle distances are advisory. Global optimality and clinical suitability are unverified. |
| Maps, road distances and ETA | OpenStreetMap tiles and attribution plus actual OSRM geometry, distance and duration. Candidate lines are checked against operator-entered radius notices. A closure can demote or flag a path. The app cannot remove graph edges or guarantee an alternate safe road. |
| Weather and river | [Independent comparison and runtime samples](audit-artifacts/live-providers.md). Current estimates matched the direct provider response. GloFAS modeled discharge change is a subtraction between daily values. The result cannot establish flooding, local water depth or road safety. No IMD, live gauge or accuracy claim. |
| Vision | Verified YOLOX Nano weights, ONNX CPU execution, decoded classes, bounds and per-detection confidence. One photograph yielded dog, car and bicycle at 0.8285, 0.8094 and 0.8080. Blank input yielded no detections. No disaster classification or mAP claim. |
| Connectivity | Authenticated polling while visible, refresh and reconnect. The offline outbox is local to one browser profile. No mesh transport, official dispatch, automatic device relay, live drone or satellite pipeline. |

Targeted searches covered operational sources, worker and model setup for random generators, fake or sample collections, placeholder, TODO, FIXME, NotImplementedError, empty handlers, fixed coordinates or boxes, fabricated success, artificial delays, proxy metrics, hardcoded health and silent fallbacks. The two search placeholders are input hints. The initial map center is a viewing default and leaves report coordinates blank. Provider retry spacing, queue retries, polling and a toast expiry are functional timers. The decoy authentication hash is not a seeded account. Confidence thresholds, class names, geometric limits and enum choices are constants. Test fixtures and permission emulation are confined to tests. Health reads SQLite schema and users and intentionally excludes provider health. No concealed operational simulation or fabricated result was identified in the inspected paths.

## Security assessment

| Severity | Finding, evidence and action |
|---|---|
| Critical | None identified in the local scope. The review covered the specified application paths and controlled local tests. |
| High · fixed locally | One failed data source could conceal incoming SOS updates. The isolated refresh path and live outage test now verify an existing and a new SOS independently of hospitals. |
| High · conditional rollout risk | Requests through one proxy can exhaust a shared peer budget. The earlier test runs actually returned 429. The middleware now accepts one validated client address only from a configured private socket peer. The example proxy replaces that header. ASGI tests separated trusted clients and rejected trust for a different peer. Keep the variable blank without exclusive proxy control. A shared container gateway is unsuitable as a trust boundary. Verify the deployed edge under representative load before opening access. |
| Medium | Unsent reports and photos persist in browser storage, with an explicit logout warning. Optional saved weather includes coordinates. The worker excludes API responses and replay checks the authenticated owner. Local browser-profile access can still expose content. Use managed, encrypted devices with user isolation and approve retention and deletion rules before a field pilot. |
| Medium | Public signup does not prove mailbox ownership. Staff roles require administrator or local CLI action and role changes revoke sessions. Confirm operator identities independently, restrict maintenance access and define an enrollment process. |
| Low | Log and Git checks were pattern-based. [Security evidence](audit-artifacts/security.log) covers 12 reachable commits, 183 text candidates, the built client and sampled HTTP output. No matches for the indicators searched. Extend scanning to protected branches, deployment secrets and historical backups before public hosting. |

Additional verified controls include Argon2id password storage, opaque cookie digest storage, logout and expiry, same-origin and request-header checks, protected image access, typed inputs, bound SQL parameters, literal markup rendering, CSP and no-sniff headers. Privileged tests ran against separate disposable accounts. No credentials or real dispatch alerts were sent to third parties. Real user locations should only be transmitted to approved map and routing providers subject to the documented data-sharing conditions.

## Performance and resource use

[Raw measurements](audit-artifacts/perf.log) · [Browser timings](audit-artifacts/final-browser.log) · [Extended results](audit-artifacts/extended.log)

Windows x64 build 26300 on AMD Ryzen 7 8840HS, 16 logical threads, Python 3.11.9, SQLite 3.45.1 and Chromium 160. The API benchmark used FastAPI TestClient and temporary local SQLite files, one process, sequential reads and synthetic data. Browser runs used loopback and one worker, with provider requests over the actual network. No production concurrency or long-duration memory test was performed.

| Measurement | Result |
|---|---|
| Production bundle | Main JS 300.89 kB / 93.48 kB gzip. Lazy map JS 151.78 kB / 44.72 kB gzip. Main and map CSS 16.43 and 15.09 kB uncompressed. |
| Initial browser navigation | 59.1 ms load event in one signed-in local navigation. This excludes time until every external tile appears. |
| 50 records, 100 reads each via `python -m scripts.measure` | Health median / p95 8.46 / 10.03 ms. Incident list 10.39 / 12.38 ms. |
| Separate size comparison | Median / p95 SQL fetch for 40 reads was 0.14 / 0.16 ms at 50 rows and 12.42 / 13.91 ms at 2,500. End-to-end TestClient reads over 20 samples were 6.49 / 9.13 and 42.56 / 67.33 ms respectively. |
| Memory | Python working set 87.94 MiB at one incident, 88.32 MiB after 50-row reads, 98.33 MiB after 2,500-row reads and 131.35 MiB after inference batches. These are snapshots. |
| Inference | 30 warm ONNX session runs per image. Dog median / p95 21.51 / 22.06 ms, blank 21.58 / 21.84 ms. CPU time / wall time 1.203 / 0.633 s and 1.281 / 0.648 s respectively, equivalent to 190.2% and 197.7% of one logical core. Excludes upload, model load and decoding. |
| Map and cross-session UI | 51 markers filtered to one in 40 ms including automation. Passive report propagation took 28,863 ms. Two already-open hospital and fleet panels both reflected separate updates by 30,227 ms. These single samples reflect a 30-second polling cycle. |
| Provider frequency and cache | Three weather API reads and three road requests in the integrated run. A warmed weather response took 10.536 ms in Chromium with unchanged retrieval time. A controlled test counted one forecast and one flood call across two repeated API queries. Cache lifetime is 600 s with river data and 120 s for weather alone. |

The large-list SQL plan used the reporter index and primary-key image lookup. Returning all 2,500 rows still cost 973,894 bytes per read. The UI limits list rendering and avoids needless recent reads on navigation. Full snapshots and Leaflet marker updates remain scaling limits. Add server-side paging or deltas, marker aggregation and long-running load monitoring before a large deployment. No unused dependency was established by this review.

## Unresolved requirements and release gate

| Checklist IDs | Gap and impact | Minimum action |
|---|---|---|
| 9.02, 9.07, 25.04 | Weather model estimates and a discharge grid cannot supply gauge observations, flood extent or validated risk. Local terrain, calibrated hydrology, measured observations and validation data were unavailable. | Obtain licensed inputs and local thresholds. Have qualified reviewers validate spatial predictions against independent flood events before using them for decisions. |
| 12.09 | Still images work. No authorized live air or space feed, credentials or acquisition adapter. | Obtain an approved source and implement and verify authenticated ingestion, observation time, georeferencing and outage handling. |
| 17.14 | A shared or compromised browser profile could disclose local drafts. Silent deletion would jeopardize pending reports. | Approve device controls, retention and recovery. Validate any future protected local key strategy through logout, reload and offline recovery. |
| 18.01–14 | No native BLE transport or paired radios. A browser queue cannot verify discovery, hops, acknowledgements, encryption, RSSI, throughput or offline radio delivery. | Provide compatible physical devices and an authorized native transport. Implement and test two-way delivery, replay handling, failures and multi-hop operation with internet disabled. |
| 19.02, 19.04, 19.25 | Successful submissions were traced for all 12 form declarations. Conditional release and rejected upload recovery also passed. Exhaustive button activation and invalid-input combinations across role, search and notice controls remain unproved. | Finish an action-by-role inventory, add remaining state-specific browser cases and perform manual assistive-technology review. This is a local coverage gap. |
| 27.11 | Local equivalents ran. No hosted CI run was authorized or retrieved. | Run the workflow on the target remote revision and retain the logs. |
| 27.14, 27.16 | No authorized host, DNS, TLS termination, monitoring destination, staff roster or provider agreements. A single host and shared rate budget pose availability risks. | Provision the edge and private storage, verify peer isolation, configure on-call monitoring and provider rights, restore a backup and conduct a supervised rehearsal. |

**Release gate remains closed.** The supported local workflow is demonstrated. No real emergency-service agreement, validated warning capability, physical-device field test, or production rollout was established. Production defaults disable unconfigured weather, hydrology and route endpoints. The local version uses public development providers, which returned an intermittent error during this audit.

## Visual evidence

[All 33 images](audit-artifacts/SCREENSHOTS.md) include the eight major destinations on phone and desktop, the SOS form, dark mode, keyboard focus, offline queue, hospital review, fleet, allocation, closure, road routes, weather, detections and resolution. Layout checks ran at 360 × 800, 390 × 844, 768 × 1024, 1024 × 768, 1366 × 768 and 1920 × 1080.

[Mobile incidents](audit-artifacts/screenshots/incidents-390.png) · [Offline SOS](audit-artifacts/screenshots/outbox.png) · [Mission route](audit-artifacts/screenshots/mission-route.png) · [Resolution](audit-artifacts/screenshots/resolution.png) · [Inference](audit-artifacts/screenshots/detection.png)

## Verified launch and account setup

The [review app](http://127.0.0.1:8852/) and [database health](http://127.0.0.1:8852/api/health) are local to the user's Windows machine. [API index](http://127.0.0.1:8852/docs). To start or rebuild the same Compose project from the repository root, use PowerShell with Docker Desktop running.

```powershell
$env:AAPDA_PORT = '8852'
docker compose -p aapda-local-review up -d --build --wait
```

Choose **Create account**. Registration grants citizen access. To bootstrap the first administrator, verify the person's identity outside the app, substitute the registered address below, run from the trusted local console and sign in again.

```powershell
docker compose -p aapda-local-review exec app python -m backend.manage promote YOUR_REGISTERED_EMAIL admin
```

Grant hospital and rescue roles through Administration. The reviewed project has separate durable storage from the prior launcher. Keep the same origin for offline data. See [deployment](DEPLOYMENT.md), [data sources](PROVIDERS.md), [offline limits](OFFLINE.md) and [API details](API.md).

### Reproducing the browser evidence

Build the client and install the repository's test dependencies first. A normal `npm.cmd run e2e` uses a fresh isolated database. The audit used TEST_LOGS=1, AUDIT_VIEWPORTS=1, LIVE_PROVIDERS=1, a CAPTURE directory and PROBE_IMAGE pointing to the upstream YOLOX dog sample. Run the supplemental cases separately with EXTENDED_AUDIT=1 and LIVE_PROVIDERS=1 using `node_modules\.bin\playwright.cmd test extended`. Do not point any test at an operational database. Live services may be unavailable or return new values. Logs are local artifacts intentionally excluded by the repository's Git rules.
