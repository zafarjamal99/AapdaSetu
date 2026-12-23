# Azure migration verification

The initial 404 baseline below was superseded by the successful [live Azure deployment verification](azure-live-verification.md) on 23 December 2026. Retained for comparison.

Collected on 2026-12-23 around 10:51 UTC from Git checkpoint `f27c80f`.

| Target | Observation |
| --- | --- |
| Public Vercel root | HTTP 200, text/html, 0.887 s on a single curl request. Headless Chromium rendered the sign-in button and title “AapdaSetu · Response workspace”. |
| Public Vercel /api/health | HTTP 404, text/plain, 0.226 s. Vercel header `X-Vercel-Error: NOT_FOUND`; body included `The page could not be found`. |
| Public Vercel /api/me | HTTP 404, text/plain, 0.468 s. Chromium independently confirmed both API status codes and a console error for /api/me. The public smoke probe exited 1 as intended. |
| Existing local app on 8852 | HTTP 200, `{"status":"ok","database":"ok","schema":3}`. Docker reported healthy, 66.96 MiB in use of 2 GiB and 0.22% CPU in one sample. |
| Existing local SQLite | Docker named volume `aapda-local-review_records` mounted at `/data`. File `/data/aapda.sqlite3` was 118784 bytes with permissions 0600. The app runs as UID/GID 10001. Read-only SQLite inspection returned schema 3, WAL and quick_check ok. |

Prior local [performance samples](perf.log) measured 87.94 MiB process RSS with one incident and up to 131.35 MiB across the recorded CPU inference batches. An earlier [isolated Docker restart](docker-restart.log) preserved its test session and receipt. Azure resource usage and Azure restart persistence require a provisioned VM.

## Public verification commands

Run from the repository root in PowerShell. The default read-only probe fails on missing routes. The create mode registers a fresh test citizen, signs out and in, verifies the session cookie and staff access denial, and submits one low-severity, non-SOS report. Verify mode opens a fresh browser, signs in again and checks the original receipt ID, title and owner. It does not create another report.

```powershell
node scripts/public-smoke.mjs probe
# Only after the probe passes, in the same shell for all remaining steps
$env:AAPDA_SMOKE_PASSWORD = node -p "require('node:crypto').randomBytes(32).toString('hex')"
node scripts/public-smoke.mjs create
# Set this from the actual synthetic incident receipt printed above
$env:AAPDA_SMOKE_INCIDENT_ID = Read-Host 'Synthetic receipt ID'
node scripts/public-smoke.mjs verify
```

Use the receipt ID for a read-only SQLite check on the Azure VM. Repeat verify after each service restart, container replacement, VM restart and backend redeploy. Save timestamp, stage, account and receipt ID; keep the temporary password within the operator shell. Remove the two environment variables after all checks.

The public create and verify stages remain pending. The harness itself was exercised on an isolated HTTPS loopback FastAPI application with a newly generated self-signed test certificate, schema 3 and an empty SQLite file. The local-only copy used the loopback origin and accepted its test certificate. Real UI registration returned 201, login 200, staff access 403, ordinary incident POST 200 (receipt 1, account 1), receipt retrieval 200 and signed-out access 401. The ASGI server was stopped and restarted over the same file. Verify mode signed in again and read receipt 1. Both harness stages exited 0. Some third-party tile requests were cancelled or failed during page transitions; this run establishes no map or provider availability result.
