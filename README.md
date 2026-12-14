# AapdaSetu

A single-host workspace for reporting incidents, coordinating volunteer response and reviewing local conditions. It includes an installable browser client and a Python API. Public signup creates a citizen account. There are no seeded incidents, users, hospitals or vehicles.

**Use this for evaluation with a trusted team.** Reports go to this installation's operators. No official dispatcher, emergency number or BLE relay receives them. Contact local emergency services directly for urgent help. Route alternatives, modelled discharge and ordinary object detection have not been validated for emergency decisions.

## Start locally

From the repository root on Windows with Python 3.11, its launcher and Node 24 LTS installed, run

```powershell
powershell -NoProfile -File .\start.ps1
```

Or run `docker compose up -d --build --wait` with Docker Compose v2. Use one launcher at a time. Each has separate persistent storage. First use requires access to package registries and the upstream model release.

- [Open the workspace](http://127.0.0.1:8000/) and choose **Create account**.
- [Database health](http://127.0.0.1:8000/api/health) and [API index](http://127.0.0.1:8000/docs) are available on the same origin.
- For the first administrator, verify the registered identity, then use the local maintenance command below and sign in again. Replace the example address with that account. Docker users can replace the executable with `docker compose exec app python`.

```powershell
.\.venv\Scripts\python -m backend.manage promote coordinator@example.org admin
```

Staff roles can then be granted in **Administration**. Promotion invalidates the affected account's sessions. A hospital operator registers a facility, an administrator verifies it, and a rescue operator registers a vehicle, shares a position and marks it available. Acknowledging a report opens it for dispatch. Check current conditions before committing an assignment.

## Development and verification

The starter script installs runtime requirements only. With the local environment created, run the following for development and testing.

```powershell
.\.venv\Scripts\python -m pip install -r requirements-dev.txt
.\.venv\Scripts\python scripts/fetch_model.py
.\.venv\Scripts\ruff check backend scripts tests
.\.venv\Scripts\ruff format --check backend scripts tests
.\.venv\Scripts\python -m pytest -q
npm.cmd ci
npm.cmd run lint
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium --only-shell
npm.cmd run e2e
```

The browser suite runs its own isolated server on port 8746. Set `$env:LIVE_PROVIDERS='1'` to include live weather and routing checks, and optionally set `$env:PROBE_IMAGE` to a local test photo with known objects. For hot reload, start the API on 8000 and run `npm.cmd run dev`. Service worker testing requires the compiled build.

See [Final report](docs/FINAL_REPORT.md), [verification](docs/VERIFICATION.md), [deployment and recovery](docs/DEPLOYMENT.md), [offline operation](docs/OFFLINE.md), [data providers](docs/PROVIDERS.md), [security](docs/SECURITY.md), [operations API](docs/API.md) and [architecture](docs/ARCHITECTURE.md).
