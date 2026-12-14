# Engineering decisions

- Keep the AapdaSetu identity, Python, Leaflet, the Bhubaneswar map context and the reporting/dispatch concepts. The static modules bind sample arrays directly to DOM and no application database or real FastAPI router exists. Replace those modules as a unit, leaving the old simulator recoverable at Git revision 834a147.
- Serve immutable Vite assets and the API from one origin. This keeps session cookies first-party, avoids cross-site credentials and makes a bounded offline shell possible.
- SQLite on local persistent disk fits one small coordination team and a single process. Use migrations and transactions. Multiple hosts, large spatial datasets or high write contention require a separately tested server database and distributed rate limiting.
- Prefer a trusted local CLI for first-admin promotion. Public signup cannot grant operator privileges. An account's cached display identity is never a credential.
- A browser outbox is device-local convenience. Reconnect while open to retry. Never infer delivery from connectivity, a timer or a service worker event. Do not prefetch or archive third-party map tiles.
- Replace the stateless Vercel rewrite and directory-serving development servers with a persistent-volume container and the same ASGI entry point locally. No credentials, account deployment or paid infrastructure assumed.
