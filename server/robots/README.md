# Robots — the chore automation

Four small scripts that keep a client safe and make our work visible, with no human in the loop. Written once here, they serve every client.

| Robot | What it does | Run how often | Where it runs |
|---|---|---|---|
| `backup.js` | Dumps the database, gzips it, uploads it to R2 (off-site), integrity-checks it, prunes old copies, records a heartbeat | **Nightly** | On/near the app host |
| `monitor.js` | Reads the backup heartbeat from R2 and **alarms by email** if backups stop | Every few hours | **A DIFFERENT host** (see below) |
| `restore-drill.js` | Restores the latest backup into a throwaway database and confirms it loads | **Monthly** | Anywhere with `psql` + the scratch DB |
| `report.js` | Emails the client a plain-English monthly summary | **Monthly** | On/near the app host |

Run them with the npm scripts: `npm run backup`, `npm run monitor`, `npm run restore-drill`, `npm run report`.

## The one rule that matters: the monitor runs somewhere else

`monitor.js` is the *bot that watches the bot*. It must run on a **different machine than the app** — a home box, a free cron host, or a hosted checker. If it ran on the app server, a server outage would take down the alarm meant to catch it. It only needs the R2 keys and email, never the database.

Belt-and-suspenders: set `HEARTBEAT_PING_URL` to a hosted dead-man's-switch (e.g. healthchecks.io). The backup pings it on success; that service alarms if the ping ever stops — a second independent watcher.

## Scheduling (cron examples)

```cron
# On the app host
0 3 * * *   cd /path/to/server && npm run backup      # 3am nightly backup
0 8 1 * *   cd /path/to/server && npm run report      # 8am on the 1st, monthly report
0 9 1 * *   cd /path/to/server && npm run restore-drill # monthly restore drill (needs scratch DB)

# On a SEPARATE machine
0 */4 * * * cd /path/to/server && npm run monitor      # every 4 hours
```

On Railway, use its Cron feature (one scheduled job per robot) for the app-host ones; run the monitor from somewhere independent.

## What they need (from `.env`)

- All robots: the `CLOUDFLARE_R2_*` keys (backups live in R2) + email (`RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_EMAIL`).
- `backup.js`: `DATABASE_URL`, the `pg_dump` binary, optional `BACKUP_RETENTION_DAYS`, optional `HEARTBEAT_PING_URL`.
- `monitor.js`: optional `BACKUP_MAX_AGE_HOURS` (default 26).
- `restore-drill.js`: `DATABASE_URL_SCRATCH` (a throwaway DB, never the live one) + the `psql` binary.
- `report.js`: `DATABASE_URL`, optional `REPORT_EMAIL` (defaults to `ADMIN_EMAIL`).
