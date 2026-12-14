# Verification log · 14 December 2026

Commands run from the repository root on Windows with Python 3.11.9 and Node 26.15.0. In PowerShell use .\.venv\Scripts\python and .\.venv\Scripts\ruff, or activate .venv first. Use npm.cmd when script execution is restricted.

| Gate | Command or check | Evidence |
|---|---|---|
| Environment | `python -m pip check`, `npm ci`, `python scripts/fetch_model.py` | Dependencies resolved. Upstream model SHA-256 checked at download and load. |
| Python | `python -m pytest -q --tb=short --show-capture=no` | 46 passed, 0 failed, 0 skipped in 27.34 s. Includes real CPU inference, provider failures, authentication, role boundaries, input checks, concurrent assignments, idempotency, stale versions, schema replay and backup restoration. |
| Static checks | `ruff check backend scripts tests`, `ruff format --check backend scripts tests`, `npm run lint`, `npm run typecheck` | Passed. Ruff checked formatting on 29 files. ESLint targets web, browser tests and tool configuration. |
| Components | `npm test` | 11 passed, 0 failed, 0 skipped. Auth forms, API conflicts, restricted storage, coordinate validation, delayed and denied GPS, file bounds, capacity and audit refresh. |
| Production bundle | `npm run build` | TypeScript, Vite and content-versioned shell generation succeeded. Final entry 298.72 kB, 92.86 kB gzip. Lazy map chunk 151.70 kB, 44.67 kB gzip. |
| Windows startup | `powershell -NoProfile -File .\start.ps1` | Migrated schema 2 and served / and /docs with HTTP 200 on loopback. /api/health reported database ok. No preseeded accounts. |
| Containers | `docker compose config --quiet`, `docker compose up -d --build --wait` | Isolated project aapda-review, loopback port 8843. Development restart returned healthy. Linux model loaded with CPUExecutionProvider. Production mode with test origin ops.example.org passed internal host-header checks for /, /api/health, /sw.js and notices. Anonymous /api/me returned 401. HSTS header present. No public TLS deployment. |
| Dependencies | `npm audit --audit-level=high`, `pip-audit -r requirements.txt --disable-pip --no-deps` | npm reported zero known vulnerabilities. Initial scan of the 28 pinned runtime entries reported none. PyPI and OSV refresh attempts later failed DNS resolution. This evidence is a point-in-time check. Recheck during release. |

## Browser evidence

Run `npm run e2e` for eight Chromium tests using an ephemeral database. Set LIVE_PROVIDERS=1 for the ninth test and PROBE_IMAGE to a local photo for a positive inference check. An integrated nine-test run passed in 1.4 minutes. The opt-in test used genuine OSRM, Open-Meteo and GloFAS responses. It also saved a weather reading, reopened offline and removed it. A previously observed HTTP 502 was reproduced as temporary DNS loss. The server now retries a transient routing request once with quota enforcement. It returns explicit unavailability when the retry also fails.

The production-browser journeys used separate cookie contexts and an isolated, randomly named database. Clinical and fleet records are fixtures. The test supplied geolocation through Chromium. The suite checked the rendered accessibility tree, keyboard focus restoration and overflow, with automated axe WCAG A/AA checks for the main pages, login, dark mode and incident form. These checks do not establish full WCAG conformance.

An earlier test harness intermittently missed deliberately interrupted requests after service worker activation. The two network fault-injection contexts now use direct browser routing. Offline reload, shell caching, saved weather and other workflows still use the actual service worker. [Visual evidence](GALLERY.html) includes desktop, tablet, phone and workflow captures.

## Measured cost

- `python -m scripts.measure` used a fresh SQLite file with 50 test incidents, a signed-in FastAPI TestClient, one warm-up request per endpoint and 100 sequential reads each. Request logging was disabled. Health median 12.17 ms, p95 14.35 ms. The 18,582-byte incident list median was 16.25 ms, p95 20.23 ms. These figures include in-process client overhead.
- `python -m scripts.probe_providers --image PATH` used the upstream YOLOX dog sample and public test coordinates in a temporary database. A repeat run returned five discharge days, two routes, 4,207.9 and 4,216.3 metres, and dog, car and bicycle detections. Weather took 4,201.94 ms cold and 16.50 ms cached. Routing took 1,308.98 ms. Image processing took 214.27 ms including 20.68 ms of inference. See [provider notes](PROVIDERS.md) for the first run, terms and reproducible inputs.
- No load-capacity, mission-time savings or accuracy claim is supported by these local measurements.

## Review trail

The original static and simulated paths are traced in [AUDIT.md](AUDIT.md). A separate read-only review identified serialization behind slow uploads, stale form writes and potentially public database paths. The follow-up review at b0eab22 found those issues addressed. Other resolved findings included late GPS, audit freshness, inaccessible storage, focus restoration and missing component tests. The CI workflow was checked locally without dispatching an external Actions run. See [SECURITY.md](SECURITY.md) for remaining risks.

## Final regression

The 71d33c3 client includes the restricted-storage improvement added after the successful live run. The four report cases passed in 14.6 seconds after isolating the two request interception tests. A full local rerun then passed 8/8 in 52.9 seconds. The storage test withheld an upload, submitted another SOS, blocked IndexedDB, forced an unconfirmed response, retried from memory, and confirmed that offline submission without storage produced an explicit error. All other client workflows used the actual service worker. A separate check of the running Windows service decoded the gallery assets and inspected sign-in at 390 and 820 pixels.
