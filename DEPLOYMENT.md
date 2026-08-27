# DEPLOYMENT.md — putting a client live

*The order here matters. It's designed so a wrong setting stops the deploy safely instead of causing a silent problem you find days later. Do the steps top to bottom.*

Banyan never had this file, and that cost real hours (LESSONS #7). Every client repo keeps its own filled-in copy.

---

## 0 · Accounts you need (once per client)

Create these and record every key in [`docs/credential-map.md`](docs/credential-map.md) as you go — that filled-in map is your memory when you come back to this project in six months.

| Service | What it's for |
|---|---|
| **Railway** | runs the API + the Postgres database |
| **Cloudflare** | hosts the website, the DNS, and R2 file storage |
| **Resend** | sends email (verification, notifications) |
| Firebase | *only if* this client gets a native iOS app |
| Anthropic | *only if* this client has an AI feature |

Also: the client's **domain** (registrar access) and their **business email**.

---

## 1 · Database first

1. Add the **Postgres plugin** to the Railway project.
2. Set `DATABASE_URL` on the API service as a **reference** to that plugin (not a copied-and-pasted string — references update themselves, literals go stale).
3. Run the migrations (Stage 2 ships the migration command).

## 2 · Set every server setting BEFORE deploying code

Fill in all `[REQUIRED]` values from `.env.example` on the Railway API service.
Confirm `NODE_ENV` is literally `production`.

> **Why before:** the app is built to refuse to start if a required setting is missing. If you deploy the code first and add settings later, it crash-loops. Settings first, then deploy. (LESSONS #2, #20)

## 3 · File storage (if the app stores uploads)

Create the R2 bucket, set the five `CLOUDFLARE_R2_*` settings, give the bucket a public URL.

> **Why it matters:** Railway wipes the server's disk on every deploy. Anything saved to disk disappears. All uploads must go to R2. (LESSONS #23)

## 4 · Point the API at a Cloudflare-proxied domain

Add `api.client.com` as a custom domain on the Railway API service, create the matching **proxied** (orange-cloud) CNAME in Cloudflare DNS.

> **Why:** talking to the raw `*.up.railway.app` host caused a login timeout that only a router restart fixed. Cloudflare's proxy fixes it and makes future host moves a one-line DNS change. (LESSONS #24)

## 5 · Build and deploy the website

Set the **build-time** settings (`VITE_API_URL`, etc.) in **Cloudflare's build environment** — not the server. `VITE_API_URL` is the API address with **no trailing slash**. Then deploy.

## 6 · Run the pre-flight checklist below before you flip DNS.

---

## Pre-flight checklist

*Each line is here because it broke on Banyan once. Run the blocks that apply.*

```
SETTINGS & BOOT
[ ] Every [REQUIRED] setting is filled on the RIGHT service (server vs Cloudflare build).
[ ] NODE_ENV = production on Railway.
[ ] The API boots and stays healthy (no "FATAL: missing required env var" loop).
[ ] Every key is this client's own; ADMIN_EMAIL is the client's address (no leftover default).

DATABASE
[ ] DATABASE_URL is a reference to the Postgres plugin; app refuses to start if it's missing.
[ ] A test count/query comes back as a number, not text.
[ ] Schema/migrations applied cleanly against the real database.

WEBSITE / API CONNECTION
[ ] Load the site, hard-refresh a deep page (e.g. /login) → the page loads, not a 404.
[ ] Do a real login → it returns data from the API, not the website's fallback page.
[ ] After a shell/logo change, the site actually updates (service-worker cache version bumped).

FILE STORAGE (if used)
[ ] Upload a file, note its link, trigger a fresh deploy, re-open the link → still works.
[ ] A known image loads on the website as an image, not as a blank/HTML page.

EMAIL
[ ] The client's sending domain is VERIFIED in Resend and EMAIL_FROM uses it.
[ ] Click a real verification link end-to-end and confirm it lands in the app.

RESILIENCE
[ ] The website talks to api.client.com (Cloudflare-proxied), not the raw Railway host.
[ ] A login on a cold connection recovers on its own (client has a timeout + retry).

PUSH (only if enabled)
[ ] Boot log shows push "initialized", not "not configured".
[ ] Server VAPID key exactly matches the website's build VAPID key.
```

---

## Robots (scheduled jobs)

Once the client is live, schedule the automation in [`server/robots/`](server/robots/README.md):

- **Nightly:** `npm run backup` (on the app host) — database backup to R2 + heartbeat.
- **Every few hours, on a DIFFERENT host:** `npm run monitor` — alarms if backups stop.
- **Monthly:** `npm run report` (client summary) and `npm run restore-drill` (proves the backups restore).

The monitor MUST run somewhere other than the app server — see the robots README for why and for cron examples.

## Rollback

Railway keeps previous deploys — redeploy the last good one from the dashboard. If a bad setting is the cause, fix the setting and redeploy; you rarely need to touch code.
