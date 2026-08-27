# Client deploy checklist — CLIENT NAME

*Every client wants something different, so this checklist starts by deciding **what this client actually needs**, then only the relevant steps apply. Copy it per client, tick the boxes, fill the blanks. `DEPLOYMENT.md` is the detailed "how"; this is the "what for this client".*

---

## Step 0 · What does this client need? (decide first)

Tick what applies — it decides which services and settings below you actually set up.

- [ ] **Accounts / login** (almost always yes) → needs Postgres + `JWT_SECRET`
- [ ] **Transactional email** (verify, reset, notifications) → needs Resend + verified sender domain
- [ ] **File/photo uploads** → needs Cloudflare R2 (the 5 `CLOUDFLARE_R2_*` keys)
- [ ] **Public sign-up** on, or invite-only? → `features.registration` + `DISABLE_REGISTRATION`
- [ ] **Push notifications** → VAPID keys (rarely; leave off unless asked)
- [ ] **Native iOS app** → almost never; leave off
- [ ] **Custom domain** for the site (`client.com`) and API (`api.client.com`)? → DNS steps below
- [ ] **Data import** from their old site? → note the source + format here: ______________________

**This client's brand:** primary color ________ · accent ________ · font ________ · app name ________
→ set these in `client/src/app.config.js`, and `APP_NAME` in the server env.

---

## Step 1 · Repo

- [ ] Project created from the template (`/new-client`), fresh git repo, pushed to GitHub.
- [ ] `client/src/app.config.js` set (name, brand, feature flags matching Step 0).
- [ ] `docs/credential-map.md` started for this client.
- [ ] CI is green (the GitHub Action ran the schema + smoke test).

## Step 2 · Database (Railway)

- [ ] Add the **Postgres** plugin to the Railway project.
- [ ] `DATABASE_URL` set on the API service as a **reference** to the plugin.

## Step 3 · API service (Railway)

- [ ] New service → **Root Directory = `server`** (so it uses `server/Dockerfile` + `server/railway.json`).
- [ ] Set the vars the server **requires to boot in production** (it refuses to start without them, by design): `NODE_ENV=production`, `JWT_SECRET`, `DATABASE_URL`, `SERVER_PUBLIC_URL`, `CLIENT_URL`, `CORS_ORIGINS`, `EMAIL_FROM`, `ADMIN_EMAIL`. Plus `APP_NAME` and `TRUST_PROXY_HOPS=2`.
- [ ] Add the rest **only if** Step 0 needs them: `RESEND_API_KEY` (real email sending), the `CLOUDFLARE_R2_*` keys (uploads), VAPID keys (push).
- [ ] Deploy. Confirm it boots HEALTHY (`/api/health`), no crash-loop.

## Step 4 · File storage (only if uploads are needed)

- [ ] R2 bucket created; the 5 `CLOUDFLARE_R2_*` vars set on the API service.
- [ ] Test: upload a file, redeploy, confirm it still loads.

## Step 5 · Email (only if email is needed)

- [ ] Client's sending domain **verified** in Resend (SPF/DKIM records added to DNS).
- [ ] `EMAIL_FROM` uses that domain (never `onboarding@resend.dev`); `ADMIN_EMAIL` set.
- [ ] Click a real verification link end-to-end.

## Step 6 · Website (Cloudflare)

- [ ] Cloudflare Pages/Workers connected to the repo; build root `client`, output `dist`.
- [ ] Build env vars set: `VITE_API_URL=https://api.client.com` (no trailing slash), plus `VITE_R2_PUBLIC_URL` / `VITE_VAPID_PUBLIC_KEY` only if used.
- [ ] Deploy; deep-link test (`/login` hard refresh loads, not 404).

## Step 7 · Domains / DNS

- [ ] `api.client.com` → Railway custom domain, **proxied (orange cloud)** CNAME in Cloudflare.
- [ ] `client.com` / `www` → the Cloudflare site.
- [ ] Email domain SPF/DKIM records added (Step 5).

## Step 8 · Robots (automation)

- [ ] Nightly `backup` scheduled (Railway cron), monitor on a **separate** host, monthly `report` + `restore-drill`. See `server/robots/README.md`.

## Step 9 · Launch

- [ ] Run `/deploy-preflight` — resolve every ✗.
- [ ] Parallel-run beside their old site if replacing one; then flip DNS.
- [ ] Archive the old site; cancel old subscriptions **with the client watching**.

---

**Notes for this client:** ______________________________________________
