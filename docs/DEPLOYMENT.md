# Deployment and recovery

### Community rollout (schema 4)

Before enabling community visibility, review disclosure of historical summaries and approximate locations, especially for sensitive reports. Back up the schema 3 store off-host, record the running image and rehearse recovery. The app applies migration 004 on startup. Deploy the reviewed backend first, confirm schema 4, then enable the matching frontend. Coordinate Vercel auto-deploy with this change. Verify an existing synthetic receipt, two citizen accounts and an independent operator. Confirm denied location works, contacts require consent and verification, and rejected reports remain in the operations queue. The schema 3 app refuses a schema 4 database. Use a compatible release or a separately validated matching snapshot with approval for any intervening data loss.

## Existing Azure for Students deployment

Use the [team runbook](AZURE_DEPLOYMENT.md) and `infra/azure/operate.ps1` for the Vercel-backed VM. Keep the active store at `/srv/aapdasetu/current`. The Compose overlay below is for a separate installation and would use a different store and compete for port 8000. After deploying the reviewed image, an authorized operator can run `sudo docker exec aapdasetu-api python -m backend.manage check-deployment --require-providers` on the VM.

## Separate Azure Linux VM with a persistent disk

Use one Linux VM, Docker Compose and host Caddy for a controlled demo with synthetic data. Point an authorized DNS name at the VM. Restrict SSH to administrators and expose only HTTP and HTTPS to the intended audience. Keep port 8000 on loopback. Use a persistent managed disk mounted at `/srv/aapdasetu`, never the temporary resource disk or a shared filesystem. Arrange for the disk to mount before Docker starts.

The overlay uses a separate database from the default Compose volume. For an existing installation, create and verify a snapshot first and restore it to the new disk before starting. A fresh empty records directory will initialize an empty database. Check the disk identity and existing files before each rollout.

From the project root on the VM, configure the ignored `.env` with `AAPDA_ORIGIN=https://your-real-hostname` (no path), `AAPDA_PORT=8000` and approved provider origins if available. The overlay forces production mode. Configure the Caddy service with the same hostname in `AAPDA_HOST` without the scheme and use [Caddyfile.example](../Caddyfile.example). See the proxy trust guidance below.

```bash
set -eu
mountpoint -q /srv/aapdasetu
# First deployment only, after confirming the intended managed disk is mounted.
sudo install -d -o 10001 -g 10001 -m 0700 /srv/aapdasetu/records
export COMPOSE_FILE=compose.yaml:compose.azure.yaml
docker compose config --quiet
docker compose up -d --build --wait
docker compose exec -T app python -m backend.manage check-deployment
```

Keep `COMPOSE_FILE` set for subsequent Compose commands in this shell. The deployment check runs locally inside the app container. It checks the shell files, existing SQLite tables, write-lock availability, schema version and verified CPU model loading. It never migrates a database. Invalid configured provider origins fail the check. Add `--require-providers` to require all three origins. A configured URL does not establish connectivity or approval.

Verify HTTPS externally at `/api/health` (schema 4), then register a synthetic account and submit a test incident. Check that a different citizen cannot read it. Restart the app with `docker compose restart app`, wait for health and confirm the same record is present after login. Test weather, flood context and road routing separately with approved sample coordinates. Keep disabled features marked unavailable. Confirm the snapshot and restore procedure below before accepting any data.

## One Windows workstation

Use 64-bit CPython 3.11 with the Windows launcher, Node 24 LTS or a compatible later release and npm. From the checkout root run `powershell -NoProfile -File .\start.ps1`. The first run creates .venv, installs Python and Node packages, downloads and verifies YOLOX Nano, compiles the public assets and migrates the database. It requires network access to PyPI, npm and GitHub. Use -Refresh to reinstall dependencies. Stop with Ctrl+C. The default origin is http://127.0.0.1:8000. Use the same hostname each time for sessions and local storage. The script reads process environment variables. Compose reads .env.

Register through the browser first. From a trusted local console with the application database selected, run `.\.venv\Scripts\python -m backend.manage promote YOUR_REGISTERED_EMAIL admin`. Sign in again. Verify the account owner outside this application before granting access. Public signup does not verify mailbox control. Use Administration to grant hospital and rescue roles. There are no seeded accounts. Protect the workstation and database with OS access controls and disk encryption.

## Container

Run `docker compose up -d --build --wait` from this directory. The sole service binds to loopback port 8000 and stores the database and incident images together in the records volume. Run `docker compose exec app python -m backend.manage promote YOUR_REGISTERED_EMAIL admin` for the first registered administrator. Run `docker compose logs --tail=100 app` for recent request diagnostics. Stop with `docker compose down`. Preserve the volume.

For an actual deployment, provision the host and trusted TLS edge, copy .env.example to .env and set AAPDA_ENV=production and AAPDA_ORIGIN to the exact HTTPS origin without a path. Keep the public-facing origin on HTTPS. Preserve the original Host and Origin headers. Proxy only to loopback. Disable caching of /api, strip incoming forwarding headers, limit request bodies to 6 MiB and avoid query strings in logs. The container ignores standard forwarding headers. By default a proxy shares one rate budget. The example Caddyfile overwrites X-Aapda-Client-IP with the immediate client address. For per-client quotas configure AAPDA_TRUSTED_PROXY with the exact private socket peer seen by the application only if this proxy exclusively controls that path. A Docker bridge shared with other senders does not provide that assurance. Never trust a shared gateway. With any other arrangement, keep the setting blank and enforce per-client budgets at a trusted edge. Confirm independent client budgets and test total load before multi-user rollout. Use an approved OSM-compatible tile service for projected traffic, adjust the UI and CSP together, and review what coordinates leave the site.

Set the three provider origins explicitly to approved, compatible HTTPS services as described in PROVIDERS.md. Unconfigured production integrations respond unavailable. No demo endpoints are automatically enabled for production. Run `docker compose config --quiet`, rebuild, and smoke-test the origin, sign-in, database probe and providers using approved test data. The container drops capabilities and runs as UID 10001 with read-only application files. Mount local storage writable by that user. Use one worker and one replica on one disk. Monitor disk usage, latency, rejection counts, provider quotas, backup age and /api/health. The health probe reports database and schema readiness only. Loss of this host interrupts service.

## Backup and rollback

Treat all snapshots as sensitive. Use a new file name every time. The SQLite online backup API includes committed WAL transactions, checks database integrity and foreign keys, and removes sessions from the copy. For Windows use `.\.venv\Scripts\python -m scripts.backup data/backups/release-01.sqlite3`. In Compose use `docker compose exec app python -m scripts.backup /data/backups/release-01.sqlite3` then copy that file to protected off-host storage with `docker compose cp app:/data/backups/release-01.sqlite3 ./data/release-01.sqlite3`. Encrypt and restrict off-host copies. Test restoration in isolation regularly and before migrations. Set a retention period and deletion process with the deploying organization, including replicas, incident photos and backups.

Quiesce writes before rollback. Keep a final copy of the current database and retain the existing volume. Restore to a fresh path with `python -m scripts.backup --source data/backups/release-01.sqlite3 data/recovered.sqlite3`. Point AAPDA_DB at the restored file. For Compose use `docker compose stop app`, then `docker compose run --rm app python -m scripts.backup --source /data/backups/release-01.sqlite3 /data/recovered.sqlite3`. Use a Compose override for AAPDA_DB=/data/recovered.sqlite3. Rebuild or select the matching prior release, run its migration check and verify records before reopening traffic. Restoring a snapshot loses later changes. Reconcile outstanding submissions and client queues before reopening. Never run an older binary against a newer schema. Keep host secrets and backed-up files out of the build context.
