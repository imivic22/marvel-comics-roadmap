# Road to 616

Marvel's Era 1 (1961–1965) rendered as a walkable reading road. One dataset, two views: the full publication-order road, and hero lanes that light the same road up. Tap covers to mark them read; a you-are-here pin tracks your next stop.

An unofficial, non-commercial fan project. Comic metadata from the Grand Comics Database (CC BY-SA). Cover art © Marvel Characters, Inc.

## Stack

Vite/React (Cloudflare) · Express (Railway) · PostgreSQL (Railway). Built from the OhanaFoundry template — see `CLAUDE.md` for conventions and `docs/data-sourcing-decision.md` for how data is sourced.

## Run locally

1. `npm install` in `server/` and `client/`
2. `docker compose up -d` (Postgres), copy `.env.example` → `.env`, fill it
3. `cd server && npm run migrate && npm run dev`
4. `cd client && npm run dev`

## Layout

- `design/` — the wireframe (layout source of truth)
- `server/` — feedback API + harvest working store
- `scripts/` — the GCD harvest + curation merge (run locally, never in prod)
- `data/` — raw harvest output + `era1.curation.json` (Kaimi-authored, wins all conflicts)
- `client/` — the site; consumes the committed `client/public/era1.json`
