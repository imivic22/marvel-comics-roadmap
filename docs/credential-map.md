# Credential map — CLIENT NAME

*Fill this in as you create the client's accounts and keys. It records **where each key comes from and which setting it fills** — your map for coming back to this project later.*

> **Never paste the actual secret values into this file.** Secrets live only in the service's own settings (Railway/Cloudflare) and your password manager. This file is the map, not the vault. This file is safe to keep in the repo; a filled-in secret would not be.

**Client:** ______________________  **Domain:** ______________________  **Set-up date:** ____________

---

## Accounts created

| Service | Login (who owns it) | 2FA on? | Notes |
|---|---|---|---|
| Railway | | | |
| Cloudflare | | | |
| Resend | | | |
| Domain registrar | | | |
| Firebase (if native) | | | |
| Anthropic (if AI) | | | |

## Where each setting comes from

*"Side" = SERVER (set on Railway) or BUILD (set in Cloudflare's build env). Tick "Set?" once it's in place.*

| Setting | What it's for | Where to get it (dashboard) | Side | Set? |
|---|---|---|---|---|
| `JWT_SECRET` | signs logins | you generate it (see .env.example) | SERVER | ☐ |
| `SERVER_PUBLIC_URL` | API's own address | the api.client.com domain you set up | SERVER | ☐ |
| `CLIENT_URL` | website address | the client's domain | SERVER | ☐ |
| `CORS_ORIGINS` | who may call the API | the client's website origins | SERVER | ☐ |
| `TRUST_PROXY_HOPS` | proxy count (=2) | fixed value | SERVER | ☐ |
| `DATABASE_URL` | database connection | Railway → Postgres plugin (as a reference) | SERVER | ☐ |
| `RESEND_API_KEY` | send email | Resend → API Keys | SERVER | ☐ |
| `EMAIL_FROM` | verified sender | Resend → verified domain | SERVER | ☐ |
| `ADMIN_EMAIL` | admin notifications | the client's admin address | SERVER | ☐ |
| `CLOUDFLARE_ACCOUNT_ID` | R2 storage | Cloudflare → account home | SERVER | ☐ |
| `CLOUDFLARE_R2_ACCESS_KEY` | R2 storage | Cloudflare → R2 → Manage API Tokens | SERVER | ☐ |
| `CLOUDFLARE_R2_SECRET_KEY` | R2 storage | (shown once at token creation) | SERVER | ☐ |
| `CLOUDFLARE_R2_BUCKET` | R2 storage | the bucket name | SERVER | ☐ |
| `CLOUDFLARE_R2_PUBLIC_URL` | R2 public links | the bucket's public URL | SERVER | ☐ |
| `VAPID_*` (if push) | web push | generated (npx web-push generate-vapid-keys) | SERVER | ☐ |
| `FIREBASE_SERVICE_ACCOUNT` (if native) | native push | Firebase → service account JSON, base64'd | SERVER | ☐ |
| `VITE_API_URL` | site → API address | the api.client.com domain | BUILD | ☐ |
| `VITE_R2_PUBLIC_URL` (if images) | site image links | same as CLOUDFLARE_R2_PUBLIC_URL | BUILD | ☐ |
| `VITE_VAPID_PUBLIC_KEY` (if push) | site push key | must match server VAPID_PUBLIC_KEY | BUILD | ☐ |

## Domain / DNS

- Registrar: ______________________  · Who controls it: ______________________
- `api.client.com` CNAME → Railway target, **proxied** (orange cloud): ☐
- Email sending domain verified in Resend (SPF/DKIM records added): ☐
