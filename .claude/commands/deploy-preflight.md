---
description: Run the pre-launch checklist for this client before flipping DNS
---
Walk the pre-flight checklist in `DEPLOYMENT.md` for THIS project. For each item, report ✓ (verified from here), ✗ (verified broken), or (manual — needs the live service). Cover at least:

- Every `[REQUIRED]` env var present, on the right side (server vs Cloudflare build); `NODE_ENV=production`.
- `DATABASE_URL` set; migrations applied; `timestamptz` used (not text dates).
- `TRUST_PROXY_HOPS` numeric; `CORS_ORIGINS` set to the client's real domains.
- `VITE_API_URL` set for the Cloudflare build (no trailing slash); site talks to the Cloudflare-proxied API, not the raw host.
- R2 configured so uploads survive a deploy.
- Email sender is a verified-domain address (not `onboarding@resend.dev`).
- The resilient API client (timeout + retry) and the versioned service worker are in place.
- Robots scheduled (backup nightly, monitor on a separate host).

End with a clear **GO** or **NO-GO** and the shortlist of blockers.
