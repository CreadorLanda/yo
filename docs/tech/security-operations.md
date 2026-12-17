# Security operations

How the production host and its secrets are kept safe, and how to change them without locking yourself out. The host is a single VPS; see [deployment](deployment.md) for how it is built.

## Audit the host

Read-only, changes nothing:

```bash
ssh root@<vps> 'bash -s' < server/deploy/vps/audit.sh
```

Every line starts with `OK`, `WARN` or `INFO`. It checks the kernel and netfilter modules, the firewall, what listens on a public address, Docker-published ports, the effective SSH configuration, fail2ban, secret file permissions, whether the API runs as root, pending updates and a few settings that quietly weaken sign-in (`TRUSTED_PROXIES`, `AUTH_DEV_CODES`). Run it before touching the firewall and again after.

## Secrets

Nothing secret lives in the repository, and CI scans the whole history for keys (`.github/workflows/secret-scan.yml`). On the host, secret files are `chmod 600`, outside the repo, owned by whoever runs the service.

| Secret | Where | Rotating it |
|---|---|---|
| `JWT_SECRET` | `/opt/yo/.env` | Replace and restart. Every session becomes invalid and everyone signs in again; do it off-peak, and right away after any leak. |
| `OTP_PEPPER` | `/opt/yo/.env` | **Do not rotate as it stands.** It also peppers the account PIN hashes, so every PIN would stop matching. Needs a two-pepper migration first. |
| `MESSAGE_KEY` | `/opt/yo/.env` | **No rotation support**: changing it makes every stored message unreadable. Keep an offline backup, because losing the disk loses the key. Needs key versioning before it can be rotated. |
| `LIVEKIT_API_KEY` / `SECRET` | `/opt/yo/.env`, LiveKit config | Regenerate with `scripts/vps-livekit.sh`; calls in progress drop. |
| FCM service account | `FCM_CREDENTIALS_FILE` | Create a new key in Google Cloud IAM, swap the file, delete the old key. |
| `SMTP_PASS`, `SMS_WEBHOOK_TOKEN` | `/opt/yo/.env` | Rotate at the provider, update, restart. |
| `POSTGRES_URL`, `REDIS_URL` | `/opt/yo/.env` | Rotate the password in the Supabase / Upstash dashboard, update, restart. |
| Bot tokens | `/opt/yo-bots/*.env` | Regenerate in the app, update, `docker compose up -d --force-recreate`. |
| `EXPO_TOKEN`, `NPM_TOKEN` | GitHub Actions secrets | The npm token is granular and expires in 90 days at most: put the date in a calendar. |
| `google-services.json` | repo | Not secret (Firebase client config), but restrict its API key to the app package and signing SHA-1 in the Google Cloud console. |

Rotate on any suspicion, when someone with access leaves, and at least yearly. After each rotation, check `https://api.zwosocial.com/api/healthz` and sign in once.

## Firewall

The host runs `ufw` with 22, 80, 443 (tcp and udp), 7881/tcp and 50000-60000/udp open. Enabling it on 2026-12-05 half-applied the rules and dropped SSH, because the kernel does not autoload netfilter modules here. Never change the firewall on this host without all of these:

1. Run the audit and read the `host` and `firewall` sections.
2. Confirm the netfilter modules load: `/etc/modules-load.d/ufw.conf` exists and `lsmod | grep nft`.
3. **Arm a rollback first**, then change: `nohup sh -c 'echo $$ > /run/fw-rollback.pid; sleep 120; ufw disable' >/dev/null 2>&1 &`
4. Open a **second** SSH session and confirm it connects.
5. Only then cancel: `kill $(cat /run/fw-rollback.pid)`.

**Docker bypasses ufw.** A container that publishes a port (`-p 5432:5432`) is reachable from the Internet whatever `ufw status` says, because Docker writes its own iptables rules. Publish to loopback (`127.0.0.1:5432:5432`) or use host networking, and let the audit's Docker section confirm it.

## The API service

`server/deploy/vps/yo-api.service` is sandboxed (no capabilities, restricted syscalls and address families, read-only filesystem except `/opt/yo/data`). To apply it:

```bash
sudo cp /etc/systemd/system/yo-api.service /etc/systemd/system/yo-api.service.bak
sudo cp yo-api.service /etc/systemd/system/ && sudo systemctl daemon-reload
sudo systemctl restart yo-api && sleep 3 && curl -fsS https://api.zwosocial.com/api/healthz
systemd-analyze security yo-api --no-pager | tail -3
```

If it fails, `cp yo-api.service.bak yo-api.service`, `daemon-reload`, `restart`. The unit runs as the dedicated user `yo`; the one-time host setup (create the user, `chgrp`/`chown` of `/opt/yo`, `/opt/yo/data` and the FCM credential file) is written in the unit's comments and must be done before installing it. On 2026-12-17 exposure went from 8.7 to 3.1.

## Migrations

The database listens on loopback only and the host has no `migrate` binary, so `make migrate-up` cannot reach it. `server/deploy/vps/migrate.sh` applies pending migrations through the Postgres container: it prints a plan first, refuses a dirty database, takes a compressed backup to `/opt/yo/backups`, and runs each file in its own transaction together with the `schema_migrations` update, so a failure leaves the database at the last migration that worked.

```bash
scp -r server/migrations root@<vps>:/root/migrations-new
ssh root@<vps> 'bash -s -- /root/migrations-new' < server/deploy/vps/migrate.sh           # plan only
ssh root@<vps> 'bash -s -- /root/migrations-new --apply' < server/deploy/vps/migrate.sh   # apply
```

Check the version before and after (`select * from schema_migrations`), and watch `journalctl -u yo-api` for foreign-key or missing-column errors: a database behind the code shows up there (on 2026-12-17 the disappearing-message sweep had been failing every five minutes on a constraint that migration 0077 removes).

## Pending kernel

A newer kernel is installed than the one running. Reboot in a quiet hour: it drops calls and WebSockets for a few minutes. Afterwards run the audit, check `healthz`, and confirm `ufw status` is still active.
