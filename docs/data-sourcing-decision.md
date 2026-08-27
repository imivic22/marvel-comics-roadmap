# Data-sourcing decision — the Marvel API pivot

*Aug 27 2026. This supersedes handoff §5 (Marvel API harvest) and amends the §12 ship gate ("real cover from the API"). Everything else in the handoff stands.*

## What changed

The build handoff assumed the **official Marvel Developer API** would supply cover images, metadata, and the attribution string. Research on Aug 27 2026 found it **dead**: developer.marvel.com 301-redirects to marvel.com (portal, docs, key signup all gone), the gateway returns 500s, third-party monitors show ~0% uptime for ~3 months, with shutdown reports dating to Nov 2025. No successor API exists.

## The replacement plan (decided with Kaimi)

| Need | Source |
|---|---|
| Publication order + dates | **Grand Comics Database (GCD)** bulk dump — editor-vetted, includes true `on_sale_date` (Silver Age cover dates run ~2 months ahead of ship; ordering uses on-sale, cover date is a display label). **Format: the SQLite dump** (offered alongside MySQL as of Aug 2026, same freshness) — a single local file the harvest script reads directly, no MySQL server needed |
| Character lanes | GCD per-story character lists, enriched from Marvel Fandom (CC BY-SA), human-spot-checked — never shipped as authoritative without review |
| Where-to-read links | Hand-mapped official Marvel.com / Marvel Unlimited links; Library/Buy = search links by `trade_title` |
| Cover images (v1) | **Stylized paste-up covers on the road** (no third-party scans — GCD/Comic Vine/Fandom scans are fair-use-hosted and explicitly not licensed for reuse). **Real covers on the 13 hero doors only**, as official marvel.com image URLs hand-collected by Kaimi and **hotlinked** (art stays on Marvel's CDN, never rehosted). Full real covers = phase 2, pending a proven URL-collection method. |
| Attribution | Self-authored: "Comic metadata from the Grand Comics Database" (CC BY-SA, per-issue link-backs to comics.org) · "Cover art © Marvel Characters, Inc." · "An unofficial fan reading map" |

## Licensing obligations accepted

- **GCD data license CONFIRMED (Aug 27 2026, from the live download page):** Creative Commons 3.0 Unported, upgraded by GCD board resolution to **CC BY-SA 4.0**. Public use requires "specific credits and links back to our web site" — satisfied by our footer credit + per-issue comics.org link-backs. Our published dataset (`era1.json`) carries CC BY-SA. Kaimi selected "Public / Non-Commercial use" at download.
- **No third-party cover scans, ever** — not GCD's, not Comic Vine's, not Fandom's. Their scans are their own fair-use posture, not a license to us.
- Real-cover hotlinking of official Marvel URLs rests on **our own non-commercial fair-use judgment** (unofficial, clearly labeled, no money anywhere). This was a human decision by Kaimi, not an automated one.

## What Kaimi does (human-in-the-loop)

1. Free account at comics.org → download the bi-weekly MySQL dump → set `GCD_DUMP_PATH`.
2. Hand-collect the 13 door-cover official marvel.com image URLs.
3. Hand-map where-to-read links as curation proceeds.
4. Curate tiers/blurbs/positions (the curation overlay wins over harvested data).
5. Fill `.env`; review the feedback table.

## Open editorial flag — Captain America's lane start

The cap lane currently begins at **Strange Tales #114** (Aug 1963), the impostor/teaser issue where the Acrobat fakes Cap's return — GCD faithfully indexes the real Steve Rogers in the final-panel teaser, and we keep it as the historical breadcrumb (with an explanatory blurb). Cap's *door* remains Avengers #4 (Jan 1964). **If Kaimi prefers the cleaner rule "no lane before its door," add a post-filter in `scripts/harvest-era1.js` dropping lane tags dated before the lane's door issue and re-harvest.** One-line change, reversible.

## Scope rule (locked)

Start at Fantastic Four #1 (cover Nov 1961). Include the superhero line: FF, Incredible Hulk, Amazing Spider-Man (from Amazing Fantasy #15), X-Men, Avengers, Daredevil, **Sgt. Fury (included — Kaimi's call)**, plus anthology titles **from each hero's debut forward**: Journey into Mystery #83+ (Thor), Tales of Suspense #39+ (Iron Man; #58+ Cap stories), Tales to Astonish #27,#35+ (Ant-Man), Strange Tales #101+ (Torch; #110+ Dr. Strange). Exclude pre-hero monster/sci-fi issues of those anthologies, westerns, romance, humor. Chapters = calendar year (1961–1965).
