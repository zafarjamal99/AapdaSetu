# Progress · 14 December 2026

## GitHub Actions run 11 · 23 December 2026

All three hosted browser groups passed. The audit stopped on Pillow 13.0.0 (CVE-2026-137940). PyPI did not offer the patched 13.1.0 release. Replaced Pillow with headless OpenCV 5.1.0.95 for uploads, inference and fixtures. No audit exceptions or workflow changes.

With Pillow absent in the isolated environment, pip check, both CI dependency audits, Ruff lint and formatting, 55 Python tests and all 14 Chromium cases (9 + 1 + 4) passed. CPU inference returned detections on the existing sample screenshot. See SECURITY.md for upgrade considerations. Docker Desktop unavailable. Hosted rerun pending.

## GitHub Actions run 7 · 23 December 2026

Rescue registration hit the shared authentication quota. The next citizen test timed out waiting for the dashboard. Split CI into independent Playwright server runs and assert registration status before using the dashboard. Production quotas are unchanged. Local groups passed 9/9, 1/1 and 4/4, with the first filter passed directly to Playwright to avoid Windows npm shell quoting. Typecheck and ESLint passed. Hosted rerun pending. The separate pip-audit gate still reports Pillow CVE-2026-137940.

## Azure VM preparation · 23 December 2026

Isolated regression run passed 54 Python tests, 11 frontend tests, 14 default Chromium cases, Ruff, TypeScript, ESLint and the production build. Docker engine offline. Next verify container restart, TLS, provider access and disk persistence on an authorized VM. Extended live scenarios were not rerun in this checkpoint.

Added a production Compose overlay for a single Linux VM and a local deployment check for the built shell, existing database, model and provider configuration. Verified Compose merge and rejection of a missing origin. A production-mode TestClient exercise preserved one synthetic SOS through app restart and snapshot recovery. No cloud resources provisioned. See [deployment instructions](DEPLOYMENT.md).

**Local release verified.** Application checkpoint 71d33c3 on main. The final documentation commit follows it. Use git log -1 --oneline for the report revision. The original source is 834a147. No external push or public deployment.

- Completed the source audit, architecture, two database migrations, authenticated operations, weather and routing integration, CPU inference, responsive PWA, outbox, tests, backup tooling, Docker, CI configuration, review fixes and visual evidence.
- The Windows service was started at http://127.0.0.1:8000. Its database is separate from test accounts and the Compose review volume. Isolated review containers were stopped after checks.
- Last successful gates included python -m pytest -q, ruff check backend scripts tests, ruff format --check backend scripts tests, npm run lint, npm run typecheck, npm test, npm run build, npm run e2e, live provider probing, start.ps1 and docker compose up -d --build --wait in development and production configurations.
- 46 Python, 11 component and 8 local browser tests passed. The additional live browser case passed in the 9-test integrated run. Final local rerun confirmed retries when storage is denied. No known outstanding application test failure. Intermittent DNS affected live checks and later advisory refreshes. See VERIFICATION.md.
- Independent review fixes include per-report locking, separated photo retries, original record version checks, independent capacity freshness, protected database paths and restricted browser storage behavior.
- No ongoing implementation task. Remaining external work is described in BLOCKERS.md. Before a production pilot, verify the operator roster, approve data providers, establish a TLS host with protected storage, refresh advisories, test physical devices and conduct a supervised rehearsal. Do not deploy without authorization.

Read FINAL_REPORT.md for the acceptance matrix, GALLERY.html for visual evidence and DEPLOYMENT.md for recovery and maintenance.

## Independent audit · earlier checkpoints
Baseline c39d228, clean checkout. Independent evidence collection in progress. Next gates are automated tests, isolated browser flows, startup and security review, and checklist assembly.
- Rechecked baseline Python (46), frontend (11) and Chromium (9, including live OSRM and Open-Meteo) tests. Baseline Docker was healthy. 30 screenshots collected. npm and pip-audit returned no known advisories in the pinned packages scanned.
- Changes in progress include per-section refresh to prevent a failed hospital fetch suppressing SOS, invalid-route recovery, categories with backward-compatible receipt hashes, and exact-peer opt-in proxy throttling. Updated API regression suite passed 13 tests. New browser regressions are running. No operational data used.
- Resume with docs/audit-artifacts/ui-regression.log, complete final suite and cold Docker restart, query isolated SQLite files, measure timings, finish the individual rows, and run the independent review.
- Additional checkpoint. Schema-2 upgrade, old receipt, independent proxy quotas and unavailable SQLite regressions passed. Final Python suite 50/50. Frontend 11/11. Clean Docker install healthy. Docker restart preserved cookie and one SOS. Measured 50/2,500 rows and two 30-run model samples. Captured 31 images.
- Integrated suite first exposed ambiguous selectors and shared read/authentication quota contention. Scoped dispatch and account forms, reused fresh section reads on navigation, tested the installable shell signed out and kept throttling limits unchanged. Reviewed overlapping map markers and raised critical marker priority. New-SOS toast under hospital failure and independent permission denial both passed. Full integrated rerun in progress.
- Checklist sections 2–18 saved. Pending final run, direct SQLite assertions on the final browser database, remaining rows, release review and final report.


## Latest independent audit checkpoint · 15 December 2026

**Partially Functional.** This checkpoint supersedes earlier readiness summaries. [Audit report](FINAL_FUNCTIONALITY_AUDIT.md) · [394 individual checks](FINAL_CHECKLIST.md) · [Evidence](audit-artifacts/) · [Local build](http://127.0.0.1:8852/).

- Final tally of 358 PASS, 8 PARTIAL, 17 BLOCKED, 11 NOT APPLICABLE, 0 FAIL, 0 MOCK and 0 MISSING. The applicable denominator is 383 and the verified share is 93.47%. Hardware-dependent rows remain blocked even where the implementation is absent.
- Fixed independent incident refresh and stale reads, recovery navigation, high-priority pin order, categories and schema-2 retry compatibility, excessive route polling, scoped proxy trust, list expansion, source labeling, grid display and route handoff. Role-based scenarios, outage, replays, assignment release, custody of photos and rollback were challenged in review.
- Final verification passed 51 Python, 11 frontend and 19 browser cases (15 integrated, three extended, one additional conditional case). The default 14-case browser run also passed. Zero failures or skips in those runs. Ruff, formatter, lint, typecheck, dependency checks and scans, production assets, Compose clean build and restart passed. Earlier failures remain in the artifacts with the fixes described in the report.
- SQLite assertions on the final browser run found 21 accounts, 66 incidents, 10 SOS reports and 4 attachments. No duplicate keys or foreign-key issues. Real Open-Meteo, GloFAS, OSRM, tiles and CPU inference succeeded. Both open staff screens updated without user action within 30.227 seconds. Supervisor review requested direct installability evidence, saved in public-shell.log.
- Local launch uses project aapda-local-review on 8852 with separate storage. Test service 8851 is down. Earlier port 8000 was left unchanged. No public deployment or real emergency dispatch. All test data was isolated and disposable.
- Resume only unresolved checks. Local coverage remaining is 19.02, 19.04 and 19.25 for an exhaustive role-dependent controls and invalid-input inventory. For model and spatial data see 9.02, 9.07 and 25.04. For device protection see 17.14. For imagery and physical mesh see 12.09 and 18.01–14. Hosted CI, on-call monitoring, TLS edge and authorized deployment remain at 27.11, 27.14 and 27.16. Requirements, impacts and minimum next steps are in the release-gate table. Reuse the final logs and rerun affected tests only after changes.
