# Security review

This is a defensive source review with regression tests and package advisory checks. No external penetration testing, independent certification or operational approval is implied.

The image service uses pinned headless OpenCV. Build a fresh container or virtual environment when upgrading from the Pillow-based release. Installing a changed requirements file in place can leave the old package installed. Run `python -m pip check` and the CI audit against the lock. Verify native decoder updates separately as well.

Before changing the image codec, let queued photo uploads finish where possible. Stored JPEGs remain readable. A retry of an already accepted photo from an earlier encoder may produce different bytes and return 409. Check the existing attachment before discarding any pending copy. The incident receipt remains independent.

| Concern | Controls and residual risk |
|---|---|
| Identity and sessions | Argon2id password hashing, bounded hashing concurrency, high-entropy opaque cookies with SHA-256 digests in the session table, twelve-hour expiry, logout and role-change revocation. Production uses Secure, HttpOnly, SameSite Strict and the __Host- prefix. No verified email, MFA or self-service recovery. Keep access restricted to a vetted group. Verify ownership independently before any promotion. |
| Access control | Every data endpoint requires a server session. Roles and record ownership restrict reads, updates, photo access, vehicle locations, dispatch, verification and account changes. Rescue and admin roles see the shared incident queue and fleet. A verified hospital and its history are visible to signed-in users. Role changes and mutations are audited. |
| Integrity | Migrations and foreign keys, immediate write transactions, session recheck inside the lock, idempotent UUIDs, current vehicle and reservation checks, and edit-version checks for browser clients. External clients should always send expected_updated_at. SQLite triggers reject audit UPDATE and DELETE. A database administrator can still alter the file. For regulated use, export events to independently controlled immutable storage. |
| Injection, CSRF and XSS | Pydantic request models reject unknown fields. SQL binds values and limits dynamic identifiers to internal typed fields. React text rendering and DOM textContent protect map labels. CSP limits scripts to self. Same-origin credentials, required custom header, origin and host validation and no credentialed CORS. Inline CSS remains enabled for Leaflet layout. |
| Uploads | Request and image limits, decoded-format/MIME agreement, dimension checks, JPEG/PNG only, single frame and bounded concurrency. Incident images are reencoded and stripped of metadata. Inference handles images in memory or transient multipart spools. There is no malware scanner or content moderation. Keep decoders patched. |
| Availability and provider trust | Process-local rolling quotas, concurrency caps, bounded network responses, timeouts and fixed operator-configured origins. Provider failures are visible. Process restart resets quotas. Protect the edge, restrict egress, provision monitoring and size storage before traffic growth. |
| Location and retention | Exact report coordinates, contact identifiers, last vehicle position, messages and photos are sensitive. API responses are no-store. Structured request logs omit bodies and query strings. Browser map tiles disclose approximate viewport and client IP. Requested remote routes include exact endpoints. Pending reports, original photos and optional saved weather remain on-device. No encrypted browser vault. Withdrawals preserve audit history. No automatic deletion schedule is assumed. Set a retention and lawful access policy, purge process, encrypted backups and device controls before collecting real data. |
| Supply chain | Lock npm and Python runtime versions, audit after installation, verify model bytes against the pinned digest and ship the model license. Protect deployment configuration and update base images regularly. No cloud tokens or passwords are needed for development. |

## Review evidence

The independent review identified three priority issues. Device-wide submission serialization could delay an SOS behind photo uploads. Delivery now locks a single report and handles attachments separately. Stale edits could overwrite bed counts or release a mission. Browser writes carry a version and the API checks it under a transaction. Database paths could fall inside Vite's public tree. Both backups and the application reject public and dist, and Vite restricts development file access. Tests exercise these guards. Other fixes cover late geolocation, restricted storage, CLI audit attribution, refreshing history and keyboard focus.

The session and CSRF design follows the [OWASP session management guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html). See [deployment](DEPLOYMENT.md) and [provider privacy](PROVIDERS.md) for host-specific responsibilities.

## Pillow advisory resolution · 24 December 2026

The earlier review of [CVE-2026-137940](https://github.com/python-pillow/Pillow/security/advisories/GHSA-rr9w-vmjp-9cg9) found no use of the affected ImageMath operation. The integration now replaces Pillow with headless OpenCV and removes the temporary CI exception. All pinned runtime dependencies are audited without exclusions.
