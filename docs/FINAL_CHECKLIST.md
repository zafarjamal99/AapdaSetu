# AapdaSetu functionality checklist

Azure live follow-up, 23 December 2026. Deployment row 27.16 is now verified for the supported software. Public Vercel health is 200 and anonymous me is 401. Public authentication/reporting, cloud SQLite receipt, restart/redeploy/VM-restart persistence, private backup restoration, real providers, CPU inference, hospital/fleet/dispatch roles and offline synchronization passed. The historical audit tally below is preserved for its original scope. Current evidence, costs and dependency exception are in [the live deployment report](FINAL_DEPLOYMENT_REPORT.md) and [public evidence](audit-artifacts/azure-live-verification.md).

**358 of 383 applicable checks passed (93.47%).** PASS 358 · NOT APPLICABLE 11 · PARTIAL 8 · BLOCKED 17.

Public deployment follow-up for 27.16 (BLOCKED). The owner authorized deployment. Both Always Free VM launch requests in the Mumbai home region returned out-of-capacity errors. The Vercel frontend returned HTTP 200, and the health and session routes returned HTTP 404. Public sign-in and incident submission await a running backend.

Azure follow-up, 23 December 2026. 27.16 remains BLOCKED. The owner selected Azure for Students and persistent SQLite. Public HTTP and Chromium probes reproduced the 404s. Local HTTPS sign-in, incident submission and restart retrieval passed in isolation. Azure CLI sign-in is pending. Verify the student spending limit and full monthly cost before provisioning. [Deployment status](FINAL_DEPLOYMENT_REPORT.md) · [Evidence](audit-artifacts/azure-baseline.md)

Includes 387 source checkboxes and seven separately scored journeys. Procedural sections and the anti-gimmick investigation are covered in [the audit](FINAL_FUNCTIONALITY_AUDIT.md). IDs follow the original order. Each browser or API reference points to a test family and its run in [the evidence directory](audit-artifacts/). B means final-browser.log, P means final-pytest.log, U means final-test.log, Q means database.log, R means docker-restart.log, M means perf.log, V means screenshots, and L means live-providers.md. A controlled fault or fixture verifies response handling only. See the audit for scope and remaining work.

## 2 · Startup

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 2.01 | Application starts using documented instructions. | PASS | compose.yaml, backend/main.py, backend/app/db.py | Docker, HTTP, P and R | Compose launched on loopback | — |
| 2.02 | Frontend starts successfully. | PASS | compose.yaml, backend/main.py, backend/app/db.py | Docker, HTTP, P and R | Chromium loaded compiled React workspace | — |
| 2.03 | Backend starts successfully. | PASS | compose.yaml, backend/main.py, backend/app/db.py | Docker, HTTP, P and R | Uvicorn served API and assets | — |
| 2.04 | Database connects successfully. | PASS | compose.yaml, backend/main.py, backend/app/db.py | Docker, HTTP, P and R | Health returned database ok | — |
| 2.05 | Database migrations work on a clean database. | PASS | compose.yaml, backend/main.py, backend/app/db.py | Docker, HTTP, P and R | Clean install applied 001–003 to an empty file | — |
| 2.06 | Docker configuration works, if included. | PASS | compose.yaml, backend/main.py, backend/app/db.py | clean-build.log and launch.log | Isolated Compose build reached Healthy | — |
| 2.07 | Environment variables are correctly validated. | PASS | compose.yaml, backend/main.py, backend/app/db.py | Docker, HTTP, P and R | Production origin and private storage guards exercised | — |
| 2.08 | Missing credentials produce meaningful errors. | PASS | compose.yaml, backend/main.py, backend/app/db.py | Docker, HTTP, P and R | Unset production URLs returned explicit unavailable responses | — |
| 2.09 | API health endpoints perform genuine dependency checks. | PASS | compose.yaml, backend/main.py, backend/app/db.py | Docker, HTTP, P and R | Health read schema and users table | — |
| 2.10 | Database health indicators reflect actual connectivity. | PASS | compose.yaml, backend/main.py, backend/app/db.py | Docker, HTTP, P and R | Faulted SQLite open produced 503 | — |
| 2.11 | All required services communicate correctly. | PASS | compose.yaml, backend/main.py, backend/app/db.py | Docker, HTTP, P and R | Browser posted and read back reports on one origin | — |
| 2.12 | Application survives a restart. | PASS | compose.yaml, backend/main.py, backend/app/db.py | Docker, HTTP, P and R | Container restart retained original session and SOS | — |
| 2.13 | Production build succeeds. | PASS | compose.yaml, backend/main.py, backend/app/db.py | final-build.log and launch.log | TypeScript and Vite produced hashed assets and worker | — |
| 2.14 | No critical startup errors or warnings. | PASS | compose.yaml, backend/main.py, backend/app/db.py | Docker, HTTP, P and R | No fatal startup diagnostics in healthy service runs | — |

## 3 · Accounts and roles

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 3.01 | User registration works. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Browser registration returned a citizen | — |
| 3.02 | Login works with valid credentials. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Second session retrieved existing reports | — |
| 3.03 | Invalid credentials are rejected. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Wrong password returned 401 | — |
| 3.04 | Logout invalidates the appropriate session. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Replayed signed-out token rejected | — |
| 3.05 | Passwords are securely handled. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Database held Argon2id hash | — |
| 3.06 | Session expiration works. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Expired database session rejected | — |
| 3.07 | Password recovery works, if advertised. | NOT APPLICABLE | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | No password recovery workflow advertised | No reset service or account-recovery promise in this release. |
| 3.08 | Protected routes reject unauthenticated requests. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Anonymous private reads returned 401 | — |
| 3.09 | Administrator access is genuinely enforced. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Admin-only users endpoint rejected citizen with 403 | — |
| 3.10 | Citizen permissions are enforced. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Citizen could not mutate roles or register a fleet | — |
| 3.11 | Hospital operator permissions are enforced. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Hospital operator could change own capacity only | — |
| 3.12 | Rescue operator permissions are enforced. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Other operators could not reassign a vehicle | — |
| 3.13 | Users cannot access another user's private information. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Second browser got 404 on private incident | — |
| 3.14 | Users cannot modify their own role to gain administrator privileges. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Role field rejected on signup and self-promotion denied | — |
| 3.15 | Direct API requests cannot bypass frontend restrictions. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Direct role and private-record requests denied | — |
| 3.16 | Authentication remains functional after application restart. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | R verified cookie and login after restart | — |
| 3.17 | Authentication tokens and credentials are not exposed. | PASS | backend/app/security.py, web/Auth.tsx | P test_backend, B reports and audit-critical | Digest in SQLite, HttpOnly and SameSite cookie, no token in logged requests | — |

## 4 · Persistence

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 4.01 | Application uses genuine persistent storage. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | SQLite integrity returned ok | — |
| 4.02 | User records persist. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | User records and role counts read back | — |
| 4.03 | Incident records persist. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | Incident rows include category and coordinates | — |
| 4.04 | SOS reports persist. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | Persisted SOS is critical | — |
| 4.05 | Hospital information persists. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | Training hospital returned from SQL | — |
| 4.06 | Hospital availability updates persist. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | Beds changed from 3 to 5 of 12 | — |
| 4.07 | Rescue vehicle information persists. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | Training van retained capacity 4 | — |
| 4.08 | Resource assignments persist. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | Resolved incident retained vehicle and hospital references | — |
| 4.09 | Audit logs persist. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | Ordered event history stored in audit_log | — |
| 4.10 | Data survives frontend reload. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | Offline SOS remained visible once after reload | — |
| 4.11 | Data survives backend restart. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | R read the same record after restart | — |
| 4.12 | Database relationships are correctly enforced. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | No foreign-key errors and unique mission constraints exercised | — |
| 4.13 | Duplicate records are appropriately prevented. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | Replayed client UUID created no duplicate | — |
| 4.14 | Invalid data is rejected. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | Coordinates, category and capacity rejected when invalid | — |
| 4.15 | Database transactions maintain consistency. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | Concurrent assignment returned one 200 and one 409 | — |
| 4.16 | Database migrations are reproducible. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | Fresh database and populated v2 upgrade with old receipt both passed | — |
| 4.17 | No production operational records originate from hidden mock datasets. | PASS | backend/app/db.py, backend/migrations/ | Q direct SQLite, P operations, R | Initial zero counts verified, fixture data confined to isolated tests | — |

## 5 · Incidents

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 5.01 | Users can create incidents. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | UI-created report read through API | — |
| 5.02 | Incident categories work. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Flood category persisted and was searchable | — |
| 5.03 | Incident severity selection works. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Low severity preserved, SOS forced critical | — |
| 5.04 | Incident descriptions are saved. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | API returned exact details text | — |
| 5.05 | Incident coordinates are saved. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Stored latitude and longitude matched map selections | — |
| 5.06 | Map-based location selection works. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Leaflet click populated both fields | — |
| 5.07 | Incident image attachments work, if supported. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Image attachment survived offline replay and readback | — |
| 5.08 | Newly created incidents appear in the appropriate dashboard. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Visible to reporter and rescue session | — |
| 5.09 | Authorized operators can review incidents. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Operator opened submitted SOS | — |
| 5.10 | Incident assignment works. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Vehicle and hospital selected in dispatch | — |
| 5.11 | Incident status updates work. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Acknowledged, assigned and in progress recorded | — |
| 5.12 | Incident resolution works. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Citizen saw Resolved under Closed | — |
| 5.13 | Incident history is preserved. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Five events in the medical transport timeline | — |
| 5.14 | Incident search works. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Bridge and category terms isolated one record | — |
| 5.15 | Incident filtering works. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Closed excluded active records | — |
| 5.16 | Unauthorized users cannot edit protected incidents. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Other owner update denied | — |
| 5.17 | Invalid status transitions are rejected. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Invalid progression returned conflict or rejection | — |
| 5.18 | Dashboard statistics reflect actual incident records. | PASS | web/Incidents.tsx, backend/app/incidents.py | B audit-critical, operations and reports, P test_backend, Q | Filtered count followed two reports, then one result | — |

## 6 · SOS

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 6.01 | SOS submission genuinely creates an emergency record. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | SOS created a critical incident | — |
| 6.02 | Location permission is requested appropriately. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | Location requested on explicit button click | — |
| 6.03 | Current coordinates are obtained when permission is granted. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | Chromium test location returned 20.2961 and 85.8245 | — |
| 6.04 | Permission denial is handled. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | Browser denied geolocation and UI offered manual coordinates | — |
| 6.05 | Manual location entry works where supported. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | Manual point accepted in offline flow | — |
| 6.06 | SOS reports persist in the database. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | SQLite row and R restart readback | — |
| 6.07 | Authorized operators receive submitted reports. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | Operator saw an SOS with hospitals unavailable | — |
| 6.08 | Operators can acknowledge an SOS. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | Acknowledge wrote real server action | — |
| 6.09 | Acknowledgement updates the citizen-facing status. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | Citizen session displayed Acknowledged | — |
| 6.10 | SOS resolution works. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | Resolved SOS in Closed with timeline | — |
| 6.11 | Duplicate submissions are handled appropriately. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | Same client ID returned one receipt | — |
| 6.12 | Network failure does not silently discard an SOS. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | Lost-response retry and offline reload preserved queued SOS | — |
| 6.13 | Pending and failed submissions are clearly identified. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | Pending count and storage errors shown | — |
| 6.14 | Notification delivery status reflects actual delivery. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | Reported and acknowledged states reflect separate server actions | — |
| 6.15 | No fabricated delivery confirmation or acknowledgement exists. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | Offline count persisted until actual server receipt | — |
| 6.16 | Official emergency-service contact is never falsely claimed. | PASS | web/Incidents.tsx, web/offline.ts, web/main.tsx, backend/app/incidents.py | B operations, reports and audit-critical, P, Q, R | Form explicitly routes requests to application operators only | — |

## 7 · Maps

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 7.01 | Map tiles load from a legitimate provider. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | Loaded OpenStreetMap tile had nonzero natural width | — |
| 7.02 | Map attribution is displayed correctly. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | OpenStreetMap contributors link visible | — |
| 7.03 | Map zoom and navigation work. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | Zoom-in and fit controls exercised | — |
| 7.04 | Current location works. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | Location consent test used Chromium test coordinates | — |
| 7.05 | Incident markers represent actual records. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | Filter reduced 51 records to one matching marker | — |
| 7.06 | Hospital markers represent actual records. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | Training hospital marker matched saved name | — |
| 7.07 | Rescue vehicle markers represent recorded locations. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | Training van appeared after one position report | — |
| 7.08 | Marker selection displays relevant information. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | Marker click opened corresponding report title | — |
| 7.09 | Map filters work. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | Search changed actual marker count | — |
| 7.10 | Coordinates are validated. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | Range validation rejected 91 and 181 | — |
| 7.11 | Map updates reflect changes in backend data. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | Fresh incident appeared across accounts and filtered marker count changed | — |
| 7.12 | Missing or stale location data is clearly identified. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | Location absent before report, stale timestamp excluded from assignment | — |
| 7.13 | Map rendering works on mobile devices. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | Phone screenshot and width assertions at 360 and 390 | — |
| 7.14 | Sensitive locations are protected by appropriate permissions. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | Peer private read denied, vehicle list requires staff access | — |
| 7.15 | No fabricated live movement is displayed. | PASS | web/GeoMap.tsx, web/Operations.tsx, web/Incidents.tsx | B audit-critical, operations and layout, V, P | Stored one-shot location, reassignment cleared it | — |

## 8 · Weather

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 8.01 | Weather requests reach a genuine external provider. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | Open-Meteo returned weather and river models | — |
| 8.02 | Weather data corresponds to the requested coordinates. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | Request rounded to 20.30, 85.82 matched direct response | — |
| 8.03 | Temperature is retrieved from real data. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | 20 °C in both samples | — |
| 8.04 | Rainfall information is retrieved from real data where available. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | 0 mm for 900 seconds in both samples | — |
| 8.05 | Wind information is retrieved from real data. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | 1.8 km/h in both samples | — |
| 8.06 | Forecasts are genuinely retrieved. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | Three dated forecast entries | — |
| 8.07 | Data source is displayed. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | Forecast screen named Open-Meteo | — |
| 8.08 | Observation and forecast timestamps are displayed. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | Model valid time, UTC daily dates and retrieval shown | — |
| 8.09 | Stale data is identified. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | Three-hour fixture marked stale, offline copy labeled | — |
| 8.10 | Caching works. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | Repeated request reused fetched_at and two provider calls served two test queries | — |
| 8.11 | Timeouts are handled. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | ReadTimeout converted to bounded unavailable response | — |
| 8.12 | Provider errors are handled. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | Live 502 on first sample, later successful retry | — |
| 8.13 | Rate limits are handled. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | Upstream 429 mapped to unavailable and local quota enforced | — |
| 8.14 | Weather data is not randomly generated. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | Direct comparison and provider fault tests yielded no substitute | — |
| 8.15 | Hardcoded weather values are not presented as live observations. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | Live and test values differed as inputs changed | — |
| 8.16 | IMD integration is claimed only if genuinely connected. | PASS | backend/app/intelligence/weather.py, web/Intelligence.tsx | L live comparison, B intelligence, P test_intelligence | Screen identified Open-Meteo and GloFAS only | — |

## 9 · Flood and hazard intelligence

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 9.01 | Flood analysis uses identifiable input datasets. | PASS | backend/app/intelligence/weather.py, backend/app/intelligence/roads.py, web/Intelligence.tsx | B intelligence, L, P test_intelligence and V forecast | GloFAS daily model series returned | — |
| 9.02 | Rainfall inputs come from genuine observations or explicitly labelled scenarios. | PARTIAL | backend/app/intelligence/weather.py, web/Intelligence.tsx | B intelligence, L, P test_intelligence and V forecast | Open-Meteo 15-minute model explicitly labeled, no gauge claim | Inputs are labeled model estimates. Ground observations need a reliable station dataset and calibration. |
| 9.03 | Elevation inputs come from genuine datasets where supported. | PASS | backend/app/intelligence/weather.py, backend/app/intelligence/roads.py, web/Intelligence.tsx | B intelligence, L, P test_intelligence and V forecast | 54 m elevation on comparison sample | — |
| 9.04 | Hydrological information has identifiable provenance. | PASS | backend/app/intelligence/weather.py, backend/app/intelligence/roads.py, web/Intelligence.tsx | B intelligence, L, P test_intelligence and V forecast | Series names model and provider with coordinates | — |
| 9.05 | Calculations genuinely execute. | PASS | backend/app/intelligence/weather.py, backend/app/intelligence/roads.py, web/Intelligence.tsx | B intelligence, L, P test_intelligence and V forecast | 1.26 minus 1.32 yielded −0.06 m³/s | — |
| 9.06 | Changing inputs changes calculated outputs appropriately. | PASS | backend/app/intelligence/weather.py, backend/app/intelligence/roads.py, web/Intelligence.tsx | B intelligence, L, P test_intelligence and V forecast | Fixture 6.2 minus 8.4 yielded −2.2 and live grid later yielded −0.04 | — |
| 9.07 | Flood visualization corresponds to calculated or measured information. | PARTIAL | backend/app/intelligence/weather.py, backend/app/intelligence/roads.py, web/Intelligence.tsx | B intelligence, V forecast, L | Real grid marker, daily model discharge and calculated change. No mapped flood extent or depth. | A validated local inundation layer needs terrain, water levels, calibrated hydrology and permission to use the source data. |
| 9.08 | Road hazard classifications are derived from documented inputs. | PASS | backend/app/intelligence/weather.py, backend/app/intelligence/roads.py, web/Intelligence.tsx | B intelligence, L, P test_intelligence and V forecast | Operator radius intersection flags closure or caution | — |
| 9.09 | Missing datasets are clearly identified. | PASS | backend/app/intelligence/weather.py, backend/app/intelligence/roads.py, web/Intelligence.tsx | B intelligence, L, P test_intelligence and V forecast | Missing river data left weather usable and river unavailable | — |
| 9.10 | Model assumptions are documented. | PASS | backend/app/intelligence/weather.py, backend/app/intelligence/roads.py, web/Intelligence.tsx | B intelligence, L, P test_intelligence and V forecast | UTC daily difference and grid limitations documented | — |
| 9.11 | Experimental predictions are explicitly labelled. | PASS | backend/app/intelligence/weather.py, backend/app/intelligence/roads.py, web/Intelligence.tsx | B intelligence, L, P test_intelligence and V forecast | Model estimates labeled, no validated local prediction | — |
| 9.12 | No fabricated accuracy percentages exist. | PASS | backend/app/intelligence/weather.py, backend/app/intelligence/roads.py, web/Intelligence.tsx | B intelligence, L, P test_intelligence and V forecast | No accuracy percentage in rendered forecast or computation | — |
| 9.13 | No fabricated flood probabilities exist. | PASS | backend/app/intelligence/weather.py, backend/app/intelligence/roads.py, web/Intelligence.tsx | B intelligence, L, P test_intelligence and V forecast | No probability field in returned data or weather UI | — |
| 9.14 | Unvalidated predictions are not presented as authoritative forecasts. | PASS | backend/app/intelligence/weather.py, backend/app/intelligence/roads.py, web/Intelligence.tsx | B intelligence, L, P test_intelligence and V forecast | Grid disclaimer disallows water depth and local flood conclusions | — |
| 9.15 | Evacuation safety is not falsely guaranteed. | PASS | backend/app/intelligence/weather.py, backend/app/intelligence/roads.py, web/Intelligence.tsx | B intelligence, L, P test_intelligence and V forecast | Candidate routes disclose missing real-time conditions | — |

## 10 · Road routing

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 10.01 | Routes use genuine road-network data. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | Live OSRM on OSM returned route geometries | — |
| 10.02 | Source and destination selection work. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | Coordinate fields and mission handoff selected endpoints | — |
| 10.03 | Route calculation genuinely executes. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | Real provider request produced two alternatives per pair | — |
| 10.04 | Distance is calculated using genuine routing information. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | First pair 4207.9 and 4216.3 m | — |
| 10.05 | Estimated travel duration is derived from routing information. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | Provider durations changed between routes | — |
| 10.06 | Routes are displayed correctly on the map. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | Leaflet polyline asserted and photographed | — |
| 10.07 | Alternative routes work, if advertised. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | Each of three pairs returned two geometries | — |
| 10.08 | Known road closures are considered where data is available. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | Re-screened operator closure moved matching path behind clear alternative | — |
| 10.09 | Available hazard information affects routing where implemented. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | Radius intersections altered candidate order | — |
| 10.10 | Route recalculation works. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | extended.log, B and P | Actual recalculate fetched a new 3111.6 m route, changing longitude produced 5767.4 and 8073.6 m. Closure screening only. | — |
| 10.11 | Unreachable destinations are handled. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | NoRoute and malformed candidates tested | — |
| 10.12 | Routing provider failure is handled. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | Controlled upstream errors returned unavailable | — |
| 10.13 | Invalid coordinates are rejected. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | Invalid range rejected before routing | — |
| 10.14 | Shortest-path algorithms genuinely execute if advertised. | NOT APPLICABLE | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | Routing delegated to external OSRM | No application-owned shortest-path algorithm is claimed. OSRM is a remote provider. |
| 10.15 | Algorithm output is independently verified on small known graphs. | NOT APPLICABLE | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | No internal graph search advertised | No local shortest-path graph. Geometry and ranking use known fixtures separately. |
| 10.16 | Routes and ETAs are not hardcoded. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | Three distinct responses with varying ETA and distance | — |
| 10.17 | Missing real-time road conditions are disclosed. | PASS | backend/app/intelligence/roads.py, web/Intelligence.tsx | L three pairs, B intelligence and operations, P test_intelligence | Route panel describes limits on live conditions | — |

## 11 · Object detection

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 11.01 | An actual model is installed or downloaded from an authorized source. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | Pinned upstream YOLOX Nano fetched and SHA-256 checked | — |
| 11.02 | Model loading genuinely succeeds. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | ONNX Runtime created CPU session | — |
| 11.03 | Image upload works. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | JPEG submitted and preview visible | — |
| 11.04 | File type and size validation work. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | Limits, unsafe types and invalid payloads rejected | — |
| 11.05 | Actual inference executes. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | Session ran on distinct pixel arrays | — |
| 11.06 | CPU inference works. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | 30 warm runs per image on CPU | — |
| 11.07 | Bounding boxes originate from inference output. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | Model decoder produced bounded boxes over preview | — |
| 11.08 | Detected classes originate from inference output. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | Dog, car, bicycle from upstream JPEG | — |
| 11.09 | Confidence scores originate from inference output. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | 0.8285, 0.8094 and 0.8080 from model output | — |
| 11.10 | Different images produce appropriate different detection results. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | Second browser image differed and blank control had zero boxes | — |
| 11.11 | An image without detectable objects is handled correctly. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | Blank JPEG returned empty detections | — |
| 11.12 | Corrupted image uploads are rejected. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | Damaged PNG rejected with 415 in browser | — |
| 11.13 | Model identity is accurately displayed. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | UI matched server YOLOX identity | — |
| 11.14 | Inference duration is genuinely measured. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | Browser required positive time and M measured session.run | — |
| 11.15 | Model loading failures are handled. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | Missing model test returned controlled service error | — |
| 11.16 | No predefined detection coordinates exist in production. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | Variable detector outputs and no boxes on blank | — |
| 11.17 | No fabricated mAP or accuracy metrics exist. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | No mAP returned or displayed | — |
| 11.18 | No fake GPU utilization statistics exist. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | CPU only, no GPU statistics in result | — |
| 11.19 | Generic object detection is not misrepresented as validated disaster damage detection. | PASS | backend/app/intelligence/vision.py, scripts/fetch_model.py, web/Intelligence.tsx | M CPU runs, B intelligence, P test_intelligence, clean-build.log | Image review disclaims damage and rescue inference | — |
| 11.20 | Model licensing and operational limitations are documented. | PASS | docs/PROVIDERS.md, scripts/YOLOX-LICENSE.txt | M CPU runs, B intelligence, P test_intelligence, clean-build.log | Pinned weights, upstream license and limitations in docs/PROVIDERS.md | — |

## 12 · Imagery

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 12.01 | Genuine image ingestion works. | PASS | web/Intelligence.tsx, backend/app/intelligence/vision.py | B intelligence, M, V detection, docs/PROVIDERS.md | Real local JPEG accepted | — |
| 12.02 | Uploaded imagery can be processed. | PASS | web/Intelligence.tsx, backend/app/intelligence/vision.py | B intelligence, M, V detection, docs/PROVIDERS.md | CPU pipeline processed uploaded pixels | — |
| 12.03 | Analysis executes on the actual image. | PASS | web/Intelligence.tsx, backend/app/intelligence/vision.py | B intelligence, M, V detection, docs/PROVIDERS.md | Changing image changed model results | — |
| 12.04 | Image provenance is displayed where available. | PASS | web/Intelligence.tsx, backend/app/intelligence/vision.py | B intelligence, M, V detection, docs/PROVIDERS.md | Upload source and local filename rendered in the detection panel. | — |
| 12.05 | Image acquisition timestamps are displayed where available. | NOT APPLICABLE | web/Intelligence.tsx, backend/app/intelligence/vision.py | B intelligence, M, V detection, docs/PROVIDERS.md | No trusted acquisition time in upload contract | The supported input contract has no trusted capture timestamp. File modification time is not a substitute. |
| 12.06 | Geospatial metadata is processed when supported. | NOT APPLICABLE | web/Intelligence.tsx, backend/app/intelligence/vision.py | B intelligence, M, V detection, docs/PROVIDERS.md | Orientation applied and location metadata omitted | Location metadata is deliberately omitted from this upload-only workflow. |
| 12.07 | Missing imagery is handled. | PASS | web/Intelligence.tsx, backend/app/intelligence/vision.py | B intelligence, M, V detection, docs/PROVIDERS.md | Required input and cleared preview leave no false results | — |
| 12.08 | External imagery provider errors are handled. | NOT APPLICABLE | web/Intelligence.tsx, backend/app/intelligence/vision.py | B intelligence, M, V detection, docs/PROVIDERS.md | No external imagery API | This release supports still uploads only. No external imagery connector is advertised. |
| 12.09 | Live imagery feeds are genuinely connected if advertised. | BLOCKED | web/Intelligence.tsx, backend/app/intelligence/vision.py | B intelligence, M, V detection, docs/PROVIDERS.md | No connected aircraft or satellite feed | Hardware rule in section 12. No live connector, camera or feed entitlement. Requires authorized source and acquisition adapter. |
| 12.10 | Static demonstration images are clearly labelled. | NOT APPLICABLE | web/Intelligence.tsx, backend/app/intelligence/vision.py | B intelligence, M, V detection, docs/PROVIDERS.md | No embedded demonstration scene | Only user-selected images appear in the product. Test fixtures are confined to verification. |
| 12.11 | No fabricated drone telemetry exists. | PASS | web/Intelligence.tsx, backend/app/intelligence/vision.py | B intelligence, M, V detection, docs/PROVIDERS.md | No telemetry in UI or response | — |
| 12.12 | No fabricated satellite analysis exists. | PASS | web/Intelligence.tsx, backend/app/intelligence/vision.py | B intelligence, M, V detection, docs/PROVIDERS.md | No satellite classification or associated claims | — |

## 13 · Hospitals

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 13.01 | Hospital registration works. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | Hospital role created a 12-bed facility | — |
| 13.02 | Hospital information is persisted. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | Training hospital row returned from SQLite | — |
| 13.03 | Hospital operator access works. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | Owner edited own registration | — |
| 13.04 | Hospital verification workflow works, if advertised. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | Unverified hidden from citizen then admin verified | — |
| 13.05 | Bed capacity can be updated. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | Owner changed available count from 3 to 5 | — |
| 13.06 | Occupied and available bed calculations are correct. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | 5 available, 7 occupied or unavailable, reservation temporarily reduced free by one | — |
| 13.07 | Invalid bed counts are rejected. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | Available over total and invalid downsizing rejected | — |
| 13.08 | Resource availability can be updated. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | Resource-only edit preserved bed freshness | — |
| 13.09 | Authorized updates appear in relevant dashboards. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | Citizen search saw verified changes | — |
| 13.10 | Hospital location search works. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | Nearby query returned training facility | — |
| 13.11 | Availability timestamps are accurate. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | Bed update timestamp retained through verification | — |
| 13.12 | Hospital update history is available. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | History available to owner and denied to other hospital | — |
| 13.13 | Unauthorized users cannot modify hospital records. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | Cross-operator edit and self-verification returned 403 | — |
| 13.14 | Stale availability information is identified. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | Old bed timestamp excluded from eligibility | — |
| 13.15 | Hospital data is not silently hardcoded. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | Empty initial view and created SQL row agree | — |
| 13.16 | Availability is not falsely described as officially verified. | PASS | web/Operations.tsx, backend/app/resources.py | B operations, P test_operations, Q, U | Capacity labeled reported, verification distinct from update time | — |

## 14 · Fleet

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 14.01 | Vehicle registration works. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | Vehicle created from rescue account | — |
| 14.02 | Vehicle capacity is stored. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | Capacity 4 read back | — |
| 14.03 | Vehicle availability can be updated. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | Unavailable to available after position | — |
| 14.04 | Driver or operator assignment works. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | Admin reassignment reset location and availability | — |
| 14.05 | Authorized location reporting works. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | Owner published one browser sample | — |
| 14.06 | Reported coordinates persist. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | 20.31, 85.84 persisted | — |
| 14.07 | Vehicle markers reflect actual reported positions. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | Vehicle label attached to Leaflet marker | — |
| 14.08 | Last-known location timestamps are accurate. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | Database location_at stored with one-time position | — |
| 14.09 | Mission assignment works. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | Assignment committed against eligible operator | — |
| 14.10 | Mission status changes work. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | Started assigned mission | — |
| 14.11 | Mission completion works. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | Resolution released reservation and changed vehicle state | — |
| 14.12 | Unavailable vehicles are excluded from inappropriate assignments. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | Ineligible vehicles excluded | — |
| 14.13 | Stale vehicle coordinates are identified. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | Backdated location removed from candidate set | — |
| 14.14 | Unauthorized users cannot modify vehicle information. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | Nonowner changes denied | — |
| 14.15 | Vehicle movement is not fabricated. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | No synthetic movement between reports | — |
| 14.16 | Tracking does not falsely claim dedicated GPS hardware integration. | PASS | web/Operations.tsx, backend/app/resources.py, backend/app/incidents.py | B operations, P test_operations, Q, V vehicle | One-time device sharing explicitly labeled | — |

## 15 · Allocation

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 15.01 | A genuine allocation algorithm executes. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | Greedy planner ran on real resources | — |
| 15.02 | Incident priority affects allocation. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | Scenario ordered IDs 2, 3, 1 | — |
| 15.03 | Vehicle availability affects allocation. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | No eligible vehicle after stale location change | — |
| 15.04 | Vehicle capacity affects allocation. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | 20 people exceeded candidate capacity | — |
| 15.05 | Resource availability affects allocation. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | Admission required verified recent free beds | — |
| 15.06 | Relevant distance information affects allocation. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | Zero and positive distance choices tested | — |
| 15.07 | Implemented operational constraints are respected. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | Driver uniqueness, bed freshness and assignment guarded | — |
| 15.08 | Infeasible allocation requests are handled. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | Unserviceable request received no vehicle | — |
| 15.09 | Duplicate or conflicting assignments are prevented. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | Concurrent writes yielded 200 and 409 | — |
| 15.10 | Authorized manual overrides work. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | Authorized choice used vehicle 3 with recorded reason | — |
| 15.11 | Allocation results are persisted. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | Mission references persisted | — |
| 15.12 | Optimization results are explainable. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | Dispatch showed explanation and distance | — |
| 15.13 | Changing inputs produces appropriately different results. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | Eligibility changed with capacity and time | — |
| 15.14 | Efficiency metrics are genuinely calculated. | NOT APPLICABLE | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | Haversine km displayed. No efficiency or time-saving figure promised | Only route-independent distance is displayed. No efficiency improvement or optimality claim. |
| 15.15 | Rescue assignments are not hardcoded. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | Created resources determined candidate IDs | — |
| 15.16 | Algorithm correctness is tested against known small scenarios. | PASS | backend/app/planning.py, web/Operations.tsx | P test_operations, B operations, Q | Known scenario returned 1, none, 3 vehicles in order | — |

## 16 · Cross-session updates

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 16.01 | WebSocket or Server-Sent Events connections genuinely operate if advertised. | NOT APPLICABLE | web/main.tsx, web/offline.ts, backend/app/security.py | B audit-critical, operations and reports, P | No stream endpoint required | Product documents authenticated polling. No WebSocket or SSE service advertised. |
| 16.02 | Connections are authenticated where required. | PASS | web/main.tsx, web/offline.ts, backend/app/security.py | B audit-critical, operations and reports, P | Session cookie authenticated polling | — |
| 16.03 | Users subscribe only to authorized information. | PASS | web/main.tsx, web/offline.ts, backend/app/security.py | B audit-critical, operations and reports, P | Private data rejected for other accounts | — |
| 16.04 | Incident updates reach relevant connected clients. | PASS | web/main.tsx, web/offline.ts, backend/app/security.py | B audit-critical, operations and reports, P | Operator saw reporter submission 28,863 ms after receipt without a manual refresh. | — |
| 16.05 | SOS acknowledgement updates reach relevant clients. | PASS | web/main.tsx, web/offline.ts, backend/app/security.py | B audit-critical, operations and reports, P | Citizen saw server acknowledgement | — |
| 16.06 | Hospital availability updates propagate. | PASS | web/main.tsx, web/offline.ts, backend/app/security.py | extended.log, four browser sessions | Open hospital dashboard transitioned from 3 to 7 free beds without navigation or refresh. | — |
| 16.07 | Rescue vehicle location updates propagate. | PASS | web/main.tsx, web/offline.ts, backend/app/security.py | extended.log, four browser sessions | Fleet dashboard received 20.31000, 85.84000 without navigation. Both updates visible by 30,227 ms. | — |
| 16.08 | Disconnected clients reconnect appropriately. | PASS | web/main.tsx, web/offline.ts, backend/app/security.py | B audit-critical, operations and reports, P | Reconnect triggered session check and resync | — |
| 16.09 | Duplicate events are handled. | PASS | web/main.tsx, web/offline.ts, backend/app/security.py | B audit-critical, operations and reports, P | Stable client IDs prevented duplicate receipt and unchanged status produced no new event | — |
| 16.10 | Connection errors are handled. | PASS | web/main.tsx, web/offline.ts, backend/app/security.py | B audit-critical, operations and reports, P | Hospital failure remained visible without hiding new SOS | — |
| 16.11 | Stale connection states are identified. | PASS | web/main.tsx, web/offline.ts, backend/app/security.py | B audit-critical, operations and reports, P | Offline and failed refresh messages plus last incident time | — |
| 16.12 | Unnecessary polling is avoided. | PASS | web/main.tsx, web/offline.ts, backend/app/security.py | B audit-critical, operations and reports, P | Fresh route switches reused completed reads. Polling paused on hidden workspace | — |
| 16.13 | No artificial timers simulate real-time operational updates. | PASS | web/main.tsx, web/offline.ts, backend/app/security.py | B audit-critical, operations and reports, P | Actual requests on interval, arrival times dictated by server data | — |

## 17 · Offline and PWA

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 17.01 | PWA manifest is valid. | PASS | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B reports, audit-critical and intelligence, U | Manifest parsed, standalone mode and icon URLs checked | — |
| 17.02 | Application is installable on supported browsers. | PASS | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B audit-critical 229–243 and public-shell.log | Chromium 160 returned Page.getInstallabilityErrors [] on port 8852. Physical installation untested. | — |
| 17.03 | Service worker registers successfully. | PASS | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B reports, audit-critical and intelligence, U | serviceWorker.ready resolved | — |
| 17.04 | Application shell loads offline. | PASS | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B reports, audit-critical and intelligence, U | App navigated offline after reload | — |
| 17.05 | Previously cached permitted information is accessible offline. | PASS | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B reports, audit-critical and intelligence, U | Opt-in weather restored offline and removed | — |
| 17.06 | Offline incident submission enters a persistent local queue. | PASS | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B reports, audit-critical and intelligence, U | Offline regular incident survived reload | — |
| 17.07 | Offline SOS submission enters a persistent local queue. | PASS | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B reports, audit-critical and intelligence, U | SOS and attachment remained queued | — |
| 17.08 | Pending submissions survive browser reload. | PASS | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B reports, audit-critical and intelligence, U | Pending count survived forced offline reload | — |
| 17.09 | Synchronization occurs after reconnection. | PASS | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B reports, audit-critical and intelligence, U | One report after network restored | — |
| 17.10 | Duplicate synchronization is prevented. | PASS | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B reports, audit-critical and intelligence, U | Lost-response retry retained one incident | — |
| 17.11 | Failed synchronization can be retried. | PASS | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B reports, audit-critical and intelligence, U | Manual retry after account recovery succeeded | — |
| 17.12 | Offline and online states are accurately displayed. | PASS | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B reports, audit-critical and intelligence, U | Browser offline indicator and reconnect exercised | — |
| 17.13 | Pending reports are not falsely marked delivered. | PASS | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B reports, audit-critical and intelligence, U | No receipt shown until server answered | — |
| 17.14 | Sensitive cached data is appropriately protected. | PARTIAL | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B reports, audit-critical and intelligence, U | Cache Storage excluded /api and cross-account replay failed | Pending reports and optional weather remain readable within the local browser profile. Shared-device confidentiality requires protected device storage and an approved local retention policy. |
| 17.15 | Logout clears sensitive local data where required. | PASS | public/manifest.webmanifest, scripts/worker.js, web/offline.ts, web/main.tsx | B reports, audit-critical and intelligence, U | Logout clears offline identity and weather, retains unsent work with explicit warning | — |

## 18 · Bluetooth mesh

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 18.01 | Actual Bluetooth functionality exists if advertised. | BLOCKED | docs/BLOCKERS.md, web/main.tsx | Product inventory and runtime inspection only | No physical BLE evidence or implemented transport | No compatible paired devices or BLE transport in this build. Requires a device implementation and physical offline validation. |
| 18.02 | Compatible devices can genuinely be discovered. | BLOCKED | docs/BLOCKERS.md, web/main.tsx | Product inventory and runtime inspection only | No physical BLE evidence or implemented transport | No compatible paired devices or BLE transport in this build. Requires a device implementation and physical offline validation. |
| 18.03 | Required permissions are handled. | BLOCKED | docs/BLOCKERS.md, web/main.tsx | Product inventory and runtime inspection only | No physical BLE evidence or implemented transport | No compatible paired devices or BLE transport in this build. Requires a device implementation and physical offline validation. |
| 18.04 | Device connections genuinely succeed. | BLOCKED | docs/BLOCKERS.md, web/main.tsx | Product inventory and runtime inspection only | No physical BLE evidence or implemented transport | No compatible paired devices or BLE transport in this build. Requires a device implementation and physical offline validation. |
| 18.05 | Messages are transmitted between physical devices. | BLOCKED | docs/BLOCKERS.md, web/main.tsx | Product inventory and runtime inspection only | No physical BLE evidence or implemented transport | No compatible paired devices or BLE transport in this build. Requires a device implementation and physical offline validation. |
| 18.06 | Received messages are independently verified. | BLOCKED | docs/BLOCKERS.md, web/main.tsx | Product inventory and runtime inspection only | No physical BLE evidence or implemented transport | No compatible paired devices or BLE transport in this build. Requires a device implementation and physical offline validation. |
| 18.07 | Multi-hop communication works if advertised. | BLOCKED | docs/BLOCKERS.md, web/main.tsx | Product inventory and runtime inspection only | No physical BLE evidence or implemented transport | No compatible paired devices or BLE transport in this build. Requires a device implementation and physical offline validation. |
| 18.08 | Duplicate packets are handled. | BLOCKED | docs/BLOCKERS.md, web/main.tsx | Product inventory and runtime inspection only | No physical BLE evidence or implemented transport | No compatible paired devices or BLE transport in this build. Requires a device implementation and physical offline validation. |
| 18.09 | Failed transmissions are identified. | BLOCKED | docs/BLOCKERS.md, web/main.tsx | Product inventory and runtime inspection only | No physical BLE evidence or implemented transport | No compatible paired devices or BLE transport in this build. Requires a device implementation and physical offline validation. |
| 18.10 | Acknowledgement reflects actual receipt. | BLOCKED | docs/BLOCKERS.md, web/main.tsx | Product inventory and runtime inspection only | No physical BLE evidence or implemented transport | No compatible paired devices or BLE transport in this build. Requires a device implementation and physical offline validation. |
| 18.11 | RSSI values originate from real hardware. | BLOCKED | docs/BLOCKERS.md, web/main.tsx | Product inventory and runtime inspection only | No physical BLE evidence or implemented transport | No compatible paired devices or BLE transport in this build. Requires a device implementation and physical offline validation. |
| 18.12 | Network statistics are genuinely measured. | BLOCKED | docs/BLOCKERS.md, web/main.tsx | Product inventory and runtime inspection only | No physical BLE evidence or implemented transport | No compatible paired devices or BLE transport in this build. Requires a device implementation and physical offline validation. |
| 18.13 | Encryption is correctly implemented if claimed. | BLOCKED | docs/BLOCKERS.md, web/main.tsx | Product inventory and runtime inspection only | No physical BLE evidence or implemented transport | No compatible paired devices or BLE transport in this build. Requires a device implementation and physical offline validation. |
| 18.14 | Network behavior is tested without internet access where appropriate. | BLOCKED | docs/BLOCKERS.md, web/main.tsx | Product inventory and runtime inspection only | No physical BLE evidence or implemented transport | No compatible paired devices or BLE transport in this build. Requires a device implementation and physical offline validation. |
| 18.15 | No fabricated mesh nodes or delivery percentages exist. | PASS | docs/OFFLINE.md, web/main.tsx | Product inventory and runtime inspection only | No mesh nodes, network metrics or delivery claims displayed | — |

## 19 · Interface

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 19.01 | Every navigation link works. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | All eight role-authorized destinations opened | — |
| 19.02 | Every visible button has meaningful functionality. | PARTIAL | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B, extended.log, P and U, conditional.log | Core actions, history, editing, rejected photo removal, assignment release and role changes succeeded. | The suites exercise central actions. No exhaustive activation inventory exists for every conditional control. |
| 19.03 | Every form submits correctly. | PASS | web/Auth.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | 12 form declarations matched to B, extended.log and conditional.log | Auth, incident, attachment, hospital, nearby search, vehicle, assignment, role, notice, route, weather and image review all submitted. | — |
| 19.04 | Every form validates invalid input. | PARTIAL | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B, extended.log, P and U | Rejected empty incident title, missing vehicle, zero capacity, excess beds and damaged images. | Invalid states across every form, including role, notice and search controls, are not exhaustively verified. |
| 19.05 | Search functionality works. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Text and category matched reports | — |
| 19.06 | Filtering works. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Active, Closed and All changed results | — |
| 19.07 | Sorting works. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | SOS ranked before a lower priority record | — |
| 19.08 | Pagination works where required. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Show more expanded 50 records to 51 | — |
| 19.09 | Dialogs and modals work. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Open and close with Escape verified | — |
| 19.10 | Dropdowns work. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Category, severity, role and assignment options selected | — |
| 19.11 | Settings are saved where appropriate. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Theme retained after reload | — |
| 19.12 | Dark mode works if advertised. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Dark toggle switched back to light | — |
| 19.13 | Loading states are displayed. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Fetching and upload controls used during requests | — |
| 19.14 | Empty states are displayed. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Initial list and closed filter with zero results exercised | — |
| 19.15 | Error states are displayed. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Aborted hospital load showed unavailable state | — |
| 19.16 | Permission-denied states are displayed. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Location denial shown and staff API denied | — |
| 19.17 | Success messages correspond to actual successful operations. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | SQL rows match report, mission and capacity receipts | — |
| 19.18 | No unnecessary fake loading delays exist. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | Production-source search and observed HTTP timing | Search found only toast expiry, real polling and provider retry waits | — |
| 19.19 | Dashboard statistics originate from actual data. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Filtered counts changed after data writes | — |
| 19.20 | Browser refresh preserves appropriate application state. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Hash and dark preference retained | — |
| 19.21 | Direct navigation to supported routes works. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Direct reload at hospital and weather hashes worked | — |
| 19.22 | Invalid routes display an appropriate error page. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Unknown hash displayed recovery; Incidents reopened | — |
| 19.23 | No significant browser console errors exist. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | No uncaught failures in monitored workflow checks | — |
| 19.24 | No broken network requests exist during normal workflows. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Final monitored same-origin workflows had no unintended HTTP errors. Third-party availability varies. | Provider availability is intermittent. See live comparison notes. |
| 19.25 | No disconnected or nonfunctional UI components remain. | PARTIAL | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Main actions wired to persistence or provider calls | No disconnected component found in the exercised routes. Conditional controls still need exhaustive coverage. |
| 19.26 | Typography and spacing are consistent. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Desktop and phone samples reviewed | — |
| 19.27 | UI maintains a professional visual hierarchy. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Nav, panel, status and map visible in samples | — |
| 19.28 | No obvious clipping, overflow, or broken layouts exist. | PASS | web/main.tsx, web/Incidents.tsx, web/Operations.tsx, web/Intelligence.tsx | B workspace suites, U and V | Six-size workspace overflow checks passed | — |

## 20 · Layout and accessibility

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 20.01 | Mobile layout works. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | B layout and accessibility, V desktop and phone | 360×800 and 390×844 passed | — |
| 20.02 | Tablet layout works. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | B layout and accessibility, V desktop and phone | 768×1024 passed | — |
| 20.03 | Desktop layout works. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | B layout and accessibility, V desktop and phone | 1024×768, 1366×768 and 1920×1080 passed | — |
| 20.04 | Navigation adapts correctly. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | B layout and accessibility, V desktop and phone | Menu exposed all eight pages at narrow widths | — |
| 20.05 | Maps remain usable. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | B layout and accessibility, V desktop and phone | Phone tiles visible and desktop zoom and fit exercised | — |
| 20.06 | Forms remain usable. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | B layout and accessibility, V desktop and phone | SOS dialog did not overflow at any requested size | — |
| 20.07 | Tables handle narrow screens. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | extended.log and V narrow-forecast | Two populated tables each measured 324, 354 and 305 px within their 360, 390 and 343 px containers. | — |
| 20.08 | No unwanted horizontal scrolling exists. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | B layout and accessibility, V desktop and phone | All eight routes checked at six widths | — |
| 20.09 | Interactive elements have accessible names. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | B layout and accessibility, V desktop and phone | Axe accessible-name checks and role selectors passed | — |
| 20.10 | Keyboard navigation works. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | B layout and accessibility, V desktop and phone | Menu and Escape focus tests passed | — |
| 20.11 | Focus indicators are visible. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | extended.log, V keyboard, B layout | Tab focused a visible element with a solid 3 px outline. Escape restored focus to SOS. | — |
| 20.12 | Text contrast is appropriate. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | B layout and accessibility, V desktop and phone | No axe A/AA contrast violations in tested states | — |
| 20.13 | Important status information does not rely exclusively on color. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | B layout and accessibility, V desktop and phone | Text labels accompany badges and notifications | — |
| 20.14 | Images have appropriate alternative text. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | B layout and accessibility, V desktop and phone | Attachment alt assertion and axe image checks passed | — |
| 20.15 | Dialog focus behavior works. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | B layout and accessibility, V desktop and phone | Escape dismissed dialog and restored invoking control | — |
| 20.16 | Automated accessibility checks are executed. | PASS | web/styles.css, web/common.tsx, web/GeoMap.tsx | B layout and accessibility, V desktop and phone | Chromium axe WCAG 2.0/2.1 A and AA tags executed | — |

## 21 · Security

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 21.01 | SQL injection protections exist. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Parameterized writes and literal apostrophe title round trip | — |
| 21.02 | XSS protections exist. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Markup appeared as text with no nested HTML element, plus production CSP | — |
| 21.03 | CSRF protections exist where applicable. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Origin, fetch metadata and required custom header enforced | — |
| 21.04 | Backend input validation works. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Extra fields, nonfinite inputs and range errors rejected | — |
| 21.05 | Broken access control is tested. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Multiple roles and anonymous sessions exercised | — |
| 21.06 | Cross-user resource access is prevented. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Private history, report and image returned 404 to peer | — |
| 21.07 | Administrator privilege escalation is prevented. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Role injection and unauthorized role change rejected | — |
| 21.08 | Rate limiting works. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Exceeded quota produced 429 and Retry-After, trusted and direct peer cases differed | — |
| 21.09 | Password handling is secure. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Argon2id database hash and wrong password checks | — |
| 21.10 | Session handling is secure. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Expiry, session rotation, role revocation and logout exercised | — |
| 21.11 | CORS configuration is appropriately restricted. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Untrusted origins denied, no permissive cross-origin middleware | — |
| 21.12 | Secrets are not committed to Git. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | Targeted Git history scan, security.log | 12 reachable commits, 183 text candidates, no hits on the four tested classes of credential indicators. | Pattern scan cannot rule out unrecognized credentials or other branches. |
| 21.13 | API keys are not exposed to the frontend. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Compiled scripts returned no key indicator matches | — |
| 21.14 | Sensitive information is not exposed in logs. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | security.log, final-browser.log | No synthetic identifiers or payload matches among 486 logged requests. | — |
| 21.15 | File upload validation works. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Size, MIME, decoder and dimensions enforced | — |
| 21.16 | Uploaded files cannot execute as application code. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Only validated images served by protected endpoint with nosniff and CSP | — |
| 21.17 | Sensitive location information is protected. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Vehicle access limited and incident hidden across owners | — |
| 21.18 | WebSocket access is authorized. | NOT APPLICABLE | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | No socket endpoint | Authenticated HTTP polling is the only live transport. |
| 21.19 | Dependency vulnerability scanning is performed. | PASS | package-lock.json, requirements.txt | npm-audit.log and pypi-audit.log | npm audit and pinned runtime pip-audit found no known advisories | — |
| 21.20 | Encryption claims match actual implementation. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Secure cookie and HTTPS configuration tested, local device storage disclosed | — |
| 21.21 | Encryption keys are managed appropriately. | NOT APPLICABLE | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | No application-managed encryption keys | No custom storage encryption or app-managed keys. Deployment TLS and disk key management belong to the host. |
| 21.22 | Audit logging accurately records relevant operations. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Append-only history resisted deletion and matched workflow | — |
| 21.23 | Production error responses do not expose sensitive internals. | PASS | backend/app/http.py, backend/app/security.py, backend/app/images.py, backend/main.py | P boundary suites, B audit-critical, security.log | Database failure returned sanitized detail and production guard checks passed | — |

## 22 · Failure handling

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 22.01 | Database disconnected. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Database open failure produced generic 503 | — |
| 22.02 | Backend unavailable. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Blocked request retained pending report | — |
| 22.03 | External weather provider unavailable. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Observed live 502, controlled timeout and recovery | — |
| 22.04 | Routing provider unavailable. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Controlled road timeout, no-route and missing configuration exercised | — |
| 22.05 | Invalid environment variables. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Invalid origins, private storage paths and proxy values rejected | — |
| 22.06 | Expired authentication session. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Stored session expired and request rejected | — |
| 22.07 | Unauthorized API requests. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Anonymous 401 and role 403 in tests | — |
| 22.08 | Invalid coordinates. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Coordinates outside ranges rejected | — |
| 22.09 | Missing required form fields. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Empty form stayed open without insert | — |
| 22.10 | Duplicate submissions. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Parallel submissions produced one row | — |
| 22.11 | Empty database. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | New database returned zero records | — |
| 22.12 | Slow network. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Held upload while new SOS went through | — |
| 22.13 | Interrupted uploads. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Aborted photo request left one pending item. Retry attached to original record | — |
| 22.14 | Oversized image uploads. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | 5 MiB file and 6 MiB body limits enforced | — |
| 22.15 | Invalid image formats. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Invalid PNG rejected, no result retained | — |
| 22.16 | Missing AI model. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Controlled model-load failure produced 503 | — |
| 22.17 | Browser location permission denied. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Actual Chromium denial showed manual fallback | — |
| 22.18 | Lost real-time connection. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Reconnect resumed authorized reads and pending writes | — |
| 22.19 | Offline operation. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Offline worker reload and sync passed | — |
| 22.20 | Concurrent updates. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Two competing assignments gave 200 and 409 | — |
| 22.21 | No available rescue vehicles. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P test_no_vehicle_or_no_free_beds and zero-capacity.log | Empty fleet returned no candidate with a concrete reason. | — |
| 22.22 | No available hospital beds. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P test_no_vehicle_or_no_free_beds and zero-capacity.log | Verified facility with zero available beds yielded no candidate and assignment 409. Unchanged vehicle and reservation verified. | — |
| 22.23 | Infeasible resource allocation. | PASS | backend/main.py, backend/app/, web/offline.ts, web/main.tsx | P isolated faults and races, B reports and audit-critical | Oversized group had no valid vehicle | — |

## 23 · Performance

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 23.01 | Frontend bundle size. | PASS | vite.config.ts, dist/assets/ | M timing probes, B browser instrumentation, final-build.log | Main JS 300.89 kB and lazy map 151.78 kB before gzip | — |
| 23.02 | Initial application loading performance. | PASS | scripts/measure.py, e2e/audit-critical.spec.ts, backend/app/intelligence/ | M timing probes, B browser instrumentation, final-build.log | Navigation Timing load event 59.1 ms on local Chromium sample. | — |
| 23.03 | API response latency. | PASS | scripts/measure.py, e2e/audit-critical.spec.ts, backend/app/intelligence/ | M timing probes, B browser instrumentation, final-build.log | 100 reads per endpoint, 10.39 ms incident median at 50 rows | — |
| 23.04 | Database query performance. | PASS | scripts/measure.py, e2e/audit-critical.spec.ts, backend/app/intelligence/ | M timing probes, B browser instrumentation, final-build.log | 40 SELECT samples per size with query plan | — |
| 23.05 | AI inference duration. | PASS | scripts/measure.py, e2e/audit-critical.spec.ts, backend/app/intelligence/ | M timing probes, B browser instrumentation, final-build.log | 30 warm CPU passes per input, dog median 21.51 ms | — |
| 23.06 | CPU usage during AI inference. | PASS | scripts/measure.py, e2e/audit-critical.spec.ts, backend/app/intelligence/ | M timing probes, B browser instrumentation, final-build.log | 1.203 CPU seconds over 0.633 wall seconds, dog batch | — |
| 23.07 | Memory usage during normal operation. | PASS | scripts/measure.py, e2e/audit-critical.spec.ts, backend/app/intelligence/ | M timing probes, B browser instrumentation, final-build.log | 87.94 MiB working set at one record and 98.33 at 2,500 | — |
| 23.08 | Map responsiveness. | PASS | scripts/measure.py, e2e/audit-critical.spec.ts, backend/app/intelligence/ | M timing probes, B browser instrumentation, final-build.log | 51 records to one matching Leaflet marker took 40 ms including automation. | — |
| 23.09 | Real-time update latency. | PASS | web/main.tsx, e2e/audit-critical.spec.ts | M timing probes, B browser instrumentation, final-build.log | Receipt to operator visibility 28,863 ms in one uncontrolled polling phase. | — |
| 23.10 | Behavior with a larger test dataset. | PASS | scripts/measure.py, e2e/audit-critical.spec.ts, backend/app/intelligence/ | M timing probes, B browser instrumentation, final-build.log | 2,500 rows returned 973,894 bytes, 42.56 ms median | — |
| 23.11 | External API request frequency. | PASS | scripts/measure.py, e2e/audit-critical.spec.ts, backend/app/intelligence/ | M timing probes, B browser instrumentation, final-build.log | Provider call counter counted one forecast and one river lookup across two repeated reads | — |
| 23.12 | Cache effectiveness. | PASS | scripts/measure.py, e2e/audit-critical.spec.ts, backend/app/intelligence/ | M timing probes, B browser instrumentation, final-build.log | Repeated weather request 10.536 ms in Chromium with same fetched_at. Two provider calls for two reads in controlled test. | — |

## 25 · Complete journeys

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 25.01 | A — Citizen emergency report | PASS | e2e/operations.spec.ts, e2e/intelligence.spec.ts, e2e/reports.spec.ts, e2e/audit-critical.spec.ts | B operations plus reports and audit-critical, Q | Registration UI and map selection exercised in companion cases. One citizen session created a regular report and SOS, received acknowledgement, then saw resolution. | — |
| 25.02 | B — Hospital management | PASS | e2e/operations.spec.ts, e2e/intelligence.spec.ts, e2e/reports.spec.ts, e2e/audit-critical.spec.ts | B complete workflows plus Q SQL checks | Hospital operator 3→5 available, admin verification, citizen search and SQL timestamps | — |
| 25.03 | C — Rescue operation | PASS | e2e/operations.spec.ts, e2e/intelligence.spec.ts, e2e/reports.spec.ts, e2e/audit-critical.spec.ts | B complete workflows plus Q SQL checks | Rescue registration, one-shot location, availability, assignment, OSRM route, start and resolve | — |
| 25.04 | D — Disaster intelligence | PARTIAL | e2e/operations.spec.ts, e2e/intelligence.spec.ts, e2e/reports.spec.ts, e2e/audit-critical.spec.ts | B complete workflows plus Q SQL checks | Weather, model grid, discharge change and road route worked, no calibrated flood risk | Discharge change is context only. Local risk scoring needs calibrated thresholds, observations and independent validation. |
| 25.05 | E — AI analysis | PASS | e2e/operations.spec.ts, e2e/intelligence.spec.ts, e2e/reports.spec.ts, e2e/audit-critical.spec.ts | B complete workflows plus Q SQL checks | Two images gave differing results and corrupt PNG rejected | — |
| 25.06 | F — Offline emergency reporting | PASS | e2e/operations.spec.ts, e2e/intelligence.spec.ts, e2e/reports.spec.ts, e2e/audit-critical.spec.ts | B complete workflows plus Q SQL checks | Offline SOS with photo survived reload, returned once as reported, no spurious acknowledgement | — |
| 25.07 | G — Security boundary | PASS | e2e/operations.spec.ts, e2e/intelligence.spec.ts, e2e/reports.spec.ts, e2e/audit-critical.spec.ts | B complete workflows plus Q SQL checks | Two distinct browser identities. Admin users denied 403 and private peer incident denied 404 | — |

## 27 · Deployment

| ID | Feature | Status | Implementation file | Verification method | Actual evidence | Remaining issue |
|---|---|---|---|---|---|---|
| 27.01 | Clean installation is reproducible. | PASS | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Clean Docker build installed 226 packages, Python wheels and pinned model | — |
| 27.02 | README instructions are accurate. | PASS | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Compose launched and role promotion exercised | — |
| 27.03 | Environment configuration is documented. | PASS | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Production origin, proxy and provider settings documented and guarded | — |
| 27.04 | .env.example contains no real secrets. | PASS | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Environment sample contains configuration names and no credentials | — |
| 27.05 | Production database configuration is supported. | PASS | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Named SQLite volume worked, single host and worker only | — |
| 27.06 | Database migrations are documented. | PASS | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Automatic migrations exercised including prior receipt | — |
| 27.07 | Production frontend configuration is correct. | PASS | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Compiled one-origin assets served with production host guards | — |
| 27.08 | Production API configuration is correct. | PASS | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | HTTPS-origin and cookie tests passed, implicit providers disabled | — |
| 27.09 | HTTPS requirements are addressed. | PASS | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Production rejects invalid origins and sets HSTS | — |
| 27.10 | Deployment configurations are valid. | PASS | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Compose config and running health checks passed | — |
| 27.11 | CI executes relevant checks. | BLOCKED | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Workflow defines local-equivalent checks | No authorized hosted CI run. Trigger on the target repository and retain the result. |
| 27.12 | Backup and recovery procedures are documented. | PASS | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Hot snapshot and restore verified against test data | — |
| 27.13 | Rollback procedure is documented. | PASS | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Documented fresh-path rollback and matching release | — |
| 27.14 | Logging and monitoring are configured appropriately. | PARTIAL | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Structured timings and real health endpoint available | No operational telemetry sink or on-call alert destination was supplied. Configure alerts and run failure drills before deployment. |
| 27.15 | Free-tier limitations and external costs are documented. | PASS | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Public service quotas and usage limits documented | — |
| 27.16 | Actual deployment is verified where credentials and authorization permit. | BLOCKED | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Loopback launch healthy only | Needs an authorized host, DNS, TLS edge, provider approvals, private storage and operator accounts. |
| 27.17 | No unsupported production-readiness claims remain. | PASS | compose.yaml, Dockerfile, README.md, docs/DEPLOYMENT.md | clean-build.log, launch.log, P recovery and production, CI review | Operational limits stated in UI and deployment guide | — |
