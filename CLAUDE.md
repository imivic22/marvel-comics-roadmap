# CLAUDE.md — Road to 616 (marvel-comics-roadmap)

An OhanaFoundry project: Marvel's Era 1 comics (1961–65) as a walkable reading road. Read `docs/data-sourcing-decision.md` and `design/road-to-616-wireframe.html` before touching anything — the wireframe is the layout source of truth; the handoff doc's behavior spec (§7) governs interactions.

## What's different from the standard template

- **No accounts, no auth** — v1 is deliberately account-free. There is no JWT_SECRET, no users table. Progress lives in localStorage with export/import. Do not add auth.
- **Static-first** — the frontend consumes a committed `client/public/era1.json`. The deployed API's ONLY write path is `POST /api/feedback` (hardened: honeypot, silent validation, per-IP limit, salted ip_hash). Postgres is the harvest/curation working store.
- **Data comes from GCD, not Marvel** — Marvel's API is dead (late 2025). Never reintroduce it. Never hotlink or rehost GCD/Comic Vine/Fandom cover scans. Road covers are stylized; the 13 door covers are official marvel.com URLs hand-collected by Kaimi.
- **Attribution is a compliance feature**: GCD credit + per-issue comics.org link-backs + "Cover art © Marvel" + "unofficial fan reading map" must stay in the footer.
- **Non-commercial, forever in v1** — no ads, no affiliate tags, no paid anything.

## Conventions (inherited from the OhanaFoundry template)

- Postgres only; `$1..$n` params; `timestamptz`; real BOOLEAN; migrations as new numbered files in `server/db/migrations/` applied via `npm run migrate`.
- Secrets only in `.env` (see `.env.example`); Kaimi fills them; Claude never touches real keys.
- No emojis anywhere in UI or copy (house rule).
- Accessibility floor: AA contrast, visible focus, full keyboard operation, `prefers-reduced-motion` respected, alt text from issue titles.
- Run `/state-check` before working; `npm run smoke` stays green; code-reviewer agent before calling a stage done.

## Build stages (tracked)

1. Scaffold (schema, feedback route, bootable client) — this commit
2. Harvest: GCD dump → merge with `data/era1.curation.json` → `era1.json`
3. Front door (13 doors, full-road entrance)
4. The road (year chapters, tiers, lanes, focus, pin)
5. Progress (localStorage + export/import)
6. Feedback desk E2E + time-trap hardening
7. Polish per the creative brief (the road is the signature)
8. Smoke, review, preflight, deploy, scorecard
