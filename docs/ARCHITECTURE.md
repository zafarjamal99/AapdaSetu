# Runtime architecture

One Uvicorn process serves a compiled React client and a FastAPI API from the same origin. The persistent components are the SQLite database and a pinned local inference model. No broker, browser API key, GIS server or GPU is required.

```text
Browser
  React workspace ───── Leaflet ───────────── OSM tiles
  IndexedDB outbox        │
  public shell cache      │ same-origin requests with session cookie
                          ▼
FastAPI request limits, origin validation and role checks
  ├── accounts, incidents, resources, dispatch ── SQLite WAL + audit
  ├── intelligence ── bounded HTTPS ── weather, discharge, OSRM
  └── image validation ── local ONNX Runtime CPU
```

## Data ownership

- `backend/main.py` mounts only dist and exposes the API index and OpenAPI schema. `backend/app/config.py` rejects private state under public asset directories. `http.py` bounds uploads, applies security headers and logs status and elapsed time by route template.
- `security.py` resolves the session against the current role. The caller cannot select a role during registration. Revocation is checked again inside a write transaction. `db.py` serializes validation and mutation with BEGIN IMMEDIATE and enforces migration order. The schema version is stored in SQLite user_version.
- `incidents.py` owns the report lifecycle, scope, image access, notes and transitions. A unique reporter and client UUID plus a payload digest make network retries idempotent. Assignments, reservations and audit events commit together. History includes withdrawn reports. Photo data is separate from list responses.
- `resources.py` controls hospital verification, bed reports, vehicle ownership and position submissions. Migration 002 separates bed freshness from the record version. `planning.py` sorts by severity, SOS and time, and chooses the nearest feasible combination for each report. It accounts for available seats, other active missions, 30-minute vehicle positions, verified facilities and 24-hour unreserved capacity. Staff may override the proposed pairing within the same constraints. Distances are great-circle estimates. Check actual road results separately.
- `intelligence/` contains provider-specific parsers, quotas, bounded retries, forecast caching, spherical geometry tests and local inference. Route candidates are screened against published circles. A closure does not change the upstream road graph. See [data sources and limits](PROVIDERS.md).

## Client lifecycle

The workspace requests a role-scoped snapshot after sign-in, on visible-tab activation, after writes, on manual refresh and every 30 seconds while visible. Status changes and new SOS records can trigger in-app notices. Closing the app stops polling. No external dispatch or remote push is implied.

The production service worker uses a content-derived allowlist. API responses and OSM tiles are outside the application cache. Pending submissions are segmented by owner in IndexedDB. Retry verifies the active account and binds each write to its ID. Text reports and optional photo retries have separate delivery steps. A storage-restricted profile retains online retry state only in the current tab. [Offline behavior](OFFLINE.md) describes failure cases.

## Boundaries

The deployment suits a single small team. Collection APIs return complete authorized lists and the browser refreshes snapshots. Large jurisdictions need pagination, retention enforcement, spatial indexing, stronger identity controls and load tests. A horizontally scaled deployment additionally needs a shared transactional database, distributed quotas, worker coordination and a new recovery drill. See [operations](API.md), [intelligence](INTELLIGENCE_API.md), [security](SECURITY.md), [decisions](DECISIONS.md) and [original audit](AUDIT.md).
