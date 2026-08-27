---
description: Scaffold a new owned resource (migration + API route + client usage) from the items pattern
argument-hint: <resource-name-singular>
---
Scaffold a new owned resource called **"$1"** by copying the patterns already in this repo — do NOT invent new ones. Follow `CLAUDE.md` and `LESSONS.md`.

1. **Migration**: add the next numbered file in `server/db/migrations/` creating a `$1s` table modeled on the `items` table — `BIGINT` id, `user_id` FK with `ON DELETE CASCADE`, `timestamptz` `created_at`/`updated_at`, plus sensible columns for a "$1". Ask me what columns "$1" needs if it isn't obvious.
2. **Server route**: create `server/routes/$1s.js` modeled on `server/routes/items.js` — ownership checked in EVERY query, parameterized SQL, length validation via `lib/validate`. Mount it in `server/index.js` behind `authenticateToken`.
3. **Client**: add the API calls and a simple page or section modeled on how `items` is used in `client/src/pages/Dashboard.jsx`.

Show me the plan first. Then implement. Then run `node --check` on the new server files and `npm run build` in `client/` to confirm it compiles.
