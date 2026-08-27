---
description: Check the project's current state before starting work (two-builder protocol)
---
Report the current state of this project so I know it's safe to start working (LESSONS #35 — check before you touch). Do all of these read-only, then summarize concisely. **Make no changes.**

1. `git status` and the current branch — is the tree clean? On which branch?
2. `git log -8 --format='%h %an %s'` — the last changes and who made them.
3. List files in `server/db/migrations/`. Flag if any look newer than the rest (a possibly-unapplied migration). Note we can't see the live DB from here.
4. Check that `.env` exists and every key in `.env.example` has a value. List any MISSING keys — **never print secret values**.
5. Are `node_modules` present in `server/` and `client/`?

End with a one-line verdict: **SAFE TO START**, or the specific thing to resolve first.
