# Data pipeline

The road's data comes from the Grand Comics Database (GCD) dump plus Kaimi's curation overlay. The deployed site never queries GCD — the pipeline runs locally and outputs one static file the frontend consumes.

```
GCD SQLite dump          scripts/scope.era1.js        data/era1.curation.json
(data/raw/*.db)     +    (the rule book: what     +   (Kaimi's judgment: tiers,
downloaded by Kaimi      counts as the road)          blurbs, events - ALWAYS WINS)
        |______________________|_____________________________|
                               v
                  node scripts/harvest-era1.js
                               v
                  client/public/era1.json  (committed, CC BY-SA)
```

## Running the harvest

```
node scripts/harvest-era1.js
```

It auto-finds the newest `.db` in `data/raw/` (or set `GCD_DUMP_PATH`). Requires the `sqlite3` CLI (preinstalled on macOS) — no native Node modules by design.

## Updating when GCD releases a new dump

GCD regenerates dumps roughly every two weeks, but 1961-65 is history — it only changes when volunteers *correct* something. So this is an occasional chore, not automation:

1. Log in at comics.org → https://www.comics.org/download/ → accept license → **Download SQLite Dump**.
2. Extract with `tar -xf <zip> -C data/raw/` (Archive Utility chokes on it), rename to `gcd-YYYY-MM-DD.db`. Delete the older dump after.
3. Re-run the harvest, then **review the diff**: `git diff client/public/era1.json`. Corrections show up as changed dates/titles; curation is untouched (it always wins).
4. Commit the diff if it looks right.

## Curation (`data/era1.curation.json`)

Keys are `<seriesKey>#<number>` (series keys in `scope.era1.js`), e.g. `"ff#1"`. Fields:
`tier` (`essential|worth_it|completionist`), `event` (bool), `blurb`, `trade_title` (powers Library/Buy links), `marvel_url` (official read link), `cover_url` (official Marvel image URL only — never a database scan), `in_scope: false` (drop an issue), `lanes_add` / `lanes_remove`.

Un-curated issues render as completionist, ordered by on-sale date, lanes from GCD — the road is complete on day one and sharpens as Kaimi reads.

## Collecting real covers (the collector workflow)

Official Marvel image URLs must be human-collected (no API exists anymore, and
scraping marvel.com is off-limits). The collector makes it fast (~10s each):

1. `node scripts/make-cover-collector.js` — regenerates `data/cover-collector.html`
   listing every issue still missing a cover, priority-ordered (events,
   essentials, worth-its, then the tail).
2. Open that file in a browser. Per row: search &rarr; open the issue's
   marvel.com page (original series year!) &rarr; right-click cover &rarr; Copy Image
   Address &rarr; paste. The box turns green for official URLs, red for anything else.
3. Download `covers.json` into `data/`, then:
   `node scripts/apply-covers.js && node scripts/harvest-era1.js`

`apply-covers.js` enforces the rule mechanically: only `cdn.marvel.com` /
`marvel.com` URLs merge; scans from GCD, Comic Vine, or wikis are rejected.

## License

`era1.json` derives from GCD data and carries **CC BY-SA 4.0**: the site credits GCD and links each issue back to its comics.org page (`gcd_url`).
