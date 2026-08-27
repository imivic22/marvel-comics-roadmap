-- 0001_init — Road to 616 (Marvel Era 1 reading map) schema.
--
-- Data sourcing pivoted from the (now-dead) Marvel API to the Grand Comics
-- Database — see docs/data-sourcing-decision.md. The DB is the harvest/curation
-- WORKING STORE; the frontend consumes a committed static era1.json. The only
-- table the DEPLOYED server writes at runtime is `feedback`.

CREATE TABLE IF NOT EXISTS eras (
  id          SMALLINT PRIMARY KEY,
  name        TEXT NOT NULL,
  year_start  SMALLINT NOT NULL,
  year_end    SMALLINT NOT NULL
);

CREATE TABLE IF NOT EXISTS issues (
  id           SERIAL PRIMARY KEY,
  gcd_id       BIGINT UNIQUE,                 -- Grand Comics Database issue id (external key)
  era_id       SMALLINT REFERENCES eras(id),
  series       TEXT NOT NULL,
  issue_num    INT NOT NULL,
  title        TEXT NOT NULL,
  cover_date   DATE,                          -- printed cover date (display label only)
  on_sale_date DATE,                          -- true ship date — drives road order
  position     INT NOT NULL,                  -- publication-order slot within era (curator-overridable)
  tier         TEXT NOT NULL DEFAULT 'completionist'
                 CHECK (tier IN ('essential','worth_it','completionist')),
  is_event     BOOLEAN NOT NULL DEFAULT FALSE,
  in_scope     BOOLEAN NOT NULL DEFAULT TRUE,
  blurb        TEXT,
  trade_title  TEXT,                          -- powers the Library/Buy search links
  cover_url    TEXT,                          -- official Marvel image URL (hotlinked); NULL -> stylized cover
  marvel_url   TEXT                           -- official Marvel read link (hand-mapped); NULL -> hidden
);
CREATE UNIQUE INDEX IF NOT EXISTS issues_era_position ON issues(era_id, position);

CREATE TABLE IF NOT EXISTS lanes (
  id            TEXT PRIMARY KEY,             -- 'spiderman', 'avengers', ...
  name          TEXT NOT NULL,
  color         TEXT NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('hero','team')),
  door_issue_id INT REFERENCES issues(id),
  starts_year   SMALLINT NOT NULL,            -- a future start year (e.g. 1973) renders the locked-door state
  lock_note     TEXT
);

CREATE TABLE IF NOT EXISTS issue_lanes (
  issue_id  INT REFERENCES issues(id) ON DELETE CASCADE,
  lane_id   TEXT REFERENCES lanes(id) ON DELETE CASCADE,
  source    TEXT NOT NULL CHECK (source IN ('gcd','fandom','manual')),
  PRIMARY KEY (issue_id, lane_id)
);

-- The only table written at runtime by the deployed server.
CREATE TABLE IF NOT EXISTS feedback (
  id         SERIAL PRIMARY KEY,
  issue_ref  TEXT,                            -- free text, capped <= 80
  category   TEXT NOT NULL CHECK (category IN ('data','tier','link','other')),
  message    TEXT NOT NULL,                   -- capped <= 1000
  ip_hash    TEXT NOT NULL,                   -- salted hash, never the raw IP
  status     TEXT NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending','accepted','rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
