# AapdaSetu contributor guide

- Read docs/PROGRESS.md first, then docs/API.md and docs/INTELLIGENCE_API.md. Check git status before editing. Resume the recorded next step, preserve unrelated work and update progress at each checkpoint.
- Single origin. React/TypeScript in web/, Vite output in dist/, FastAPI in backend/, SQLite schema managed by backend.manage. Public shell in public/, browser tests in e2e/. Run commands from the root.
- Use typed inputs, transaction-bound writes, server-side ownership checks, parameterized SQL and append-only audit events. Never trust a browser role, log private payloads or cache API responses in the service worker. Keep uploads private. Use real provider responses with timestamps and explicit unavailability. Fixtures belong in tests.
- Run python -m pytest backend, ruff check backend scripts, npm run typecheck, npm run lint, npm test, npm run build, npm run e2e after activating .venv. Inspect narrow layouts, browser errors, denied permissions, duplicate retries and role boundaries.
- Done means working UI to persistent storage or real provider with regression tests, current docs and recorded limitations. Never present this as emergency dispatch certification.
- Exclude .git, .venv, node_modules, dist, data, models, test-results, playwright-report and caches from routine scans. Do not commit local databases, accounts, model binaries, logs or secrets.
