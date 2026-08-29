// Harvest Era 1 from the GCD SQLite dump into client/public/era1.json.
//
//   GCD_DUMP_PATH=data/raw/gcd-YYYY-MM-DD.db node scripts/harvest-era1.js
//
// Re-runnable by design: download a newer GCD dump, point GCD_DUMP_PATH at it,
// re-run, review the diff on era1.json. The curation overlay
// (data/era1.curation.json) ALWAYS wins over harvested data.
//
// No native dependencies (LESSONS #37): queries run through the system
// `sqlite3` CLI in JSON mode via child_process.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const SCOPE = require('./scope.era1');

const ROOT = path.join(__dirname, '..');
const DB = process.env.GCD_DUMP_PATH || guessDump();
const CURATION_PATH = path.join(ROOT, 'data', 'era1.curation.json');
const OUT_PATH = path.join(ROOT, 'client', 'public', 'era1.json');

function guessDump() {
  const raw = path.join(ROOT, 'data', 'raw');
  const dumps = fs.existsSync(raw) ? fs.readdirSync(raw).filter((f) => f.endsWith('.db')).sort() : [];
  if (!dumps.length) {
    console.error('No GCD dump found. Set GCD_DUMP_PATH or place a .db in data/raw/ (see scripts/README.md).');
    process.exit(1);
  }
  return path.join(raw, dumps[dumps.length - 1]); // newest by name
}

function q(sql) {
  const out = execFileSync('sqlite3', ['-json', DB, sql], { maxBuffer: 256 * 1024 * 1024 }).toString();
  return out.trim() ? JSON.parse(out) : [];
}

// GCD's publication_date sometimes carries editorial markup ('[September] 1963',
// 'September 1962 (see Notes)'). When it does, rebuild a clean display label
// from the machine key_date instead.
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
function cleanCoverDate(publicationDate, keyDate) {
  const raw = publicationDate || '';
  if (raw && !/[\[\]()]/.test(raw)) return raw;
  const m = /^(\d{4})-(\d{2})/.exec(keyDate || '');
  if (!m) return raw || null;
  const month = parseInt(m[2], 10);
  return month >= 1 && month <= 12 ? `${MONTHS[month - 1]} ${m[1]}` : m[1];
}
const sqlList = (arr) => arr.map((x) => `'${String(x).replace(/'/g, "''")}'`).join(',');

// ── 1. Issues in scope ───────────────────────────────────────────────────────
function harvestIssues() {
  const bySeries = new Map(SCOPE.SERIES.map((s) => [s.gcdId, s]));
  const rows = q(`
    SELECT i.id AS gcd_id, i.series_id, i.number, i.publication_date, i.key_date, i.on_sale_date
    FROM gcd_issue i
    WHERE i.series_id IN (${SCOPE.SERIES.map((s) => s.gcdId).join(',')})
      AND i.variant_of_id IS NULL AND i.deleted = 0
      AND i.key_date != '' AND i.key_date <= '${SCOPE.KEY_DATE_MAX}'
  `);
  const issues = [];
  for (const r of rows) {
    const s = bySeries.get(r.series_id);
    const num = parseInt(String(r.number).replace(/[^\d]/g, ''), 10);
    if (!Number.isFinite(num)) continue; // non-numeric oddities out
    if (num < s.from && !(s.only || []).includes(num)) continue; // pre-debut anthology issues out
    issues.push({
      gcd_id: r.gcd_id,
      ref: `${s.key}#${num}`,
      series_key: s.key,
      series: s.name,
      number: num,
      cover_date: cleanCoverDate(r.publication_date, r.key_date),
      key_date: r.key_date,
      on_sale_date: r.on_sale_date || null,
      // Ordering: true on-sale date when GCD has it, else cover-month key_date.
      // Clamp GCD's day-00 placeholders ('1964-12-00') to -01 so the value is
      // both string-sortable AND parseable as a real date.
      sort_date: (r.on_sale_date || r.key_date).replace(/-00$/, '-01'),
      gcd_url: `https://www.comics.org/issue/${r.gcd_id}/`, // CC BY-SA link-back
    });
  }
  return issues;
}

// ── 2. Lanes from structured character/group appearances ────────────────────
function harvestLanes(issues) {
  const ids = issues.map((i) => i.gcd_id).join(',');
  // Exact-name matches (non-flashback, in real comic stories only).
  const nameToLanes = new Map();
  const groupToLanes = new Map();
  for (const lane of SCOPE.LANES) {
    for (const n of lane.characters || []) {
      if (!nameToLanes.has(n)) nameToLanes.set(n, []);
      nameToLanes.get(n).push(lane.id);
    }
    for (const g of lane.groups || []) {
      if (!groupToLanes.has(g)) groupToLanes.set(g, []);
      groupToLanes.get(g).push(lane.id);
    }
  }
  // cnd.character_id is the CANONICAL gcd_character id — needed because
  // different characters can share a display name (the real Doctor Strange vs
  // the Iron Man villain Carlo Strange). Lanes may exclude ids.
  const charRows = q(`
    SELECT DISTINCT s.issue_id, cnd.name, cnd.character_id
    FROM gcd_story_character sc
    JOIN gcd_story s ON s.id = sc.story_id
    JOIN gcd_character_name_detail cnd ON cnd.id = sc.character_id
    JOIN gcd_story_type t ON t.id = s.type_id
    WHERE s.issue_id IN (${ids}) AND t.name = 'comic story'
      AND sc.deleted = 0 AND sc.is_flashback = 0
      AND cnd.name IN (${sqlList([...nameToLanes.keys()])})
  `);
  const groupRows = q(`
    SELECT DISTINCT s.issue_id, g.name
    FROM gcd_story_character_group scg
    JOIN gcd_story_character sc ON sc.id = scg.storycharacter_id
    JOIN gcd_story s ON s.id = sc.story_id
    JOIN gcd_group g ON g.id = scg.group_id
    JOIN gcd_story_type t ON t.id = s.type_id
    WHERE s.issue_id IN (${ids}) AND t.name = 'comic story'
      AND sc.deleted = 0 AND sc.is_flashback = 0
      AND g.name IN (${sqlList([...groupToLanes.keys()])})
  `);
  const laneMap = new Map(); // gcd_id -> Set(laneId)
  const laneById = new Map(SCOPE.LANES.map((l) => [l.id, l]));
  const add = (issueId, laneIds) => {
    if (!laneMap.has(issueId)) laneMap.set(issueId, new Set());
    laneIds.forEach((l) => laneMap.get(issueId).add(l));
  };
  charRows.forEach((r) => {
    const lanes = (nameToLanes.get(r.name) || []).filter(
      (id) => !(laneById.get(id).excludeCharacterIds || []).includes(r.character_id)
    );
    add(r.issue_id, lanes);
  });
  groupRows.forEach((r) => add(r.issue_id, groupToLanes.get(r.name) || []));
  // Series-implied lanes (an issue of The Avengers is on the Avengers lane
  // even if GCD hasn't indexed its characters yet).
  const seriesLanes = new Map();
  for (const lane of SCOPE.LANES) for (const sk of lane.seriesKeys || []) {
    if (!seriesLanes.has(sk)) seriesLanes.set(sk, []);
    seriesLanes.get(sk).push(lane.id);
  }
  for (const i of issues) add(i.gcd_id, seriesLanes.get(i.series_key) || []);
  return laneMap;
}

// ── 3. Lead stories: title + creator credits per issue ───────────────────────
// The lead comic story supplies the display title AND the credits line
// (writer · penciller) — the era's soul is literally Lee/Kirby/Ditko.
function harvestStories(issues) {
  const ids = issues.map((i) => i.gcd_id).join(',');
  const rows = q(`
    SELECT s.id, s.issue_id, s.sequence_number, s.title FROM gcd_story s
    JOIN gcd_story_type t ON t.id = s.type_id
    WHERE s.issue_id IN (${ids}) AND t.name = 'comic story' AND s.deleted = 0
    ORDER BY s.issue_id, s.sequence_number
  `);
  const titles = new Map();
  const leadStory = new Map(); // issue_id -> first comic story id
  for (const r of rows) {
    if (!leadStory.has(r.issue_id)) leadStory.set(r.issue_id, r.id);
    if (!titles.has(r.issue_id) && r.title) titles.set(r.issue_id, r.title);
  }

  const storyIds = [...leadStory.values()];
  const credRows = storyIds.length
    ? q(`
      SELECT sc.story_id, ct.name AS role, cnd.name AS person
      FROM gcd_story_credit sc
      JOIN gcd_creator_name_detail cnd ON cnd.id = sc.creator_id
      JOIN gcd_credit_type ct ON ct.id = sc.credit_type_id
      WHERE sc.story_id IN (${storyIds.join(',')}) AND sc.deleted = 0
        AND ct.name IN ('script', 'pencils', 'pencils and inks', 'pencils, inks and colors', 'pencils, inks, and letters', 'painting')
    `)
    : [];
  const byStory = new Map(); // story_id -> {writers:[], artists:[]}
  for (const r of credRows) {
    if (!byStory.has(r.story_id)) byStory.set(r.story_id, { writers: [], artists: [] });
    const slot = r.role === 'script' ? 'writers' : 'artists';
    const list = byStory.get(r.story_id)[slot];
    if (!list.includes(r.person)) list.push(r.person);
  }
  const credits = new Map(); // issue_id -> 'Stan Lee · Jack Kirby'
  for (const [issueId, storyId] of leadStory) {
    const c = byStory.get(storyId);
    if (!c) continue;
    const names = [...c.writers.slice(0, 2), ...c.artists.slice(0, 2).filter((a) => !c.writers.includes(a))];
    if (names.length) credits.set(issueId, names.join(' · '));
  }
  return { titles, credits };
}

// ── 3b. First appearances (computed, strict) ─────────────────────────────────
// A character gets a "1st" badge on their earliest in-scope issue IF the
// character genuinely debuted in this era (GCD year_first_published >= era
// start — Golden Age returnees like Namor and Cap are correctly excluded) AND
// they matter (3+ in-scope appearances). Max 2 badges per issue.
function harvestDebuts(issues) {
  const ids = issues.map((i) => i.gcd_id).join(',');
  const rows = q(`
    SELECT DISTINCT s.issue_id, ch.id AS char_id, ch.name, ch.year_first_published AS yfp
    FROM gcd_story_character sc
    JOIN gcd_story s ON s.id = sc.story_id
    JOIN gcd_story_type t ON t.id = s.type_id
    JOIN gcd_character_name_detail cnd ON cnd.id = sc.character_id
    JOIN gcd_character ch ON ch.id = cnd.character_id
    WHERE s.issue_id IN (${ids}) AND t.name = 'comic story'
      AND sc.deleted = 0 AND sc.is_flashback = 0
      AND ch.year_first_published >= ${SCOPE.ERA.yearStart}
  `);
  const order = new Map(issues.map((i, idx) => [i.gcd_id, idx])); // publication order
  const byChar = new Map(); // char_id -> {name, count, firstIssue}
  for (const r of rows) {
    if (!order.has(r.issue_id)) continue;
    if (!byChar.has(r.char_id)) byChar.set(r.char_id, { name: r.name, count: 0, first: r.issue_id });
    const c = byChar.get(r.char_id);
    c.count++;
    if (order.get(r.issue_id) < order.get(c.first)) c.first = r.issue_id;
  }
  // GCD stores hero and civilian identities as SEPARATE characters linked by
  // an 'alias of' relation (Doctor Doom <-> Victor Von Doom). Merge those
  // groups so a debut badges once, preferring the costumed name.
  const charIds = [...byChar.keys()];
  const aliasRows = charIds.length
    ? q(`
      SELECT r.from_character_id AS a, r.to_character_id AS b
      FROM gcd_character_relation r
      JOIN gcd_character_relation_type rt ON rt.id = r.relation_type_id
      WHERE rt.type = 'alias of'
        AND r.from_character_id IN (${charIds.join(',')})
        AND r.to_character_id IN (${charIds.join(',')})
    `)
    : [];
  const root = new Map(charIds.map((id) => [id, id]));
  const find = (x) => (root.get(x) === x ? x : (root.set(x, find(root.get(x))), root.get(x)));
  for (const { a, b } of aliasRows) root.set(find(a), find(b));

  const LANE_NAMES = new Set(SCOPE.LANES.map((l) => l.name));
  const groups = new Map(); // root -> merged {name, count, first}
  for (const [id, c] of byChar) {
    const r = find(id);
    if (!groups.has(r)) {
      groups.set(r, { ...c });
      continue;
    }
    const g = groups.get(r);
    g.count = Math.max(g.count, c.count);
    if (order.get(c.first) < order.get(g.first)) g.first = c.first;
    // Name preference: a lane/hero name wins; otherwise keep the higher count's.
    if (LANE_NAMES.has(c.name) || (!LANE_NAMES.has(g.name) && c.count > g.count)) g.name = c.name;
  }

  const debuts = new Map(); // issue_id -> [{name, count}]
  for (const c of groups.values()) {
    if (c.count < 3) continue; // one-off characters don't badge
    if (!debuts.has(c.first)) debuts.set(c.first, []);
    debuts.get(c.first).push({ name: c.name, count: c.count });
  }
  for (const [issueId, list] of debuts) {
    list.sort((a, b) => b.count - a.count);
    debuts.set(issueId, list.slice(0, 2).map((d) => d.name));
  }
  return debuts;
}

// ── 4. Merge curation overlay (manual > harvested, always) ──────────────────
function loadCuration() {
  if (!fs.existsSync(CURATION_PATH)) return {};
  return JSON.parse(fs.readFileSync(CURATION_PATH, 'utf8'));
}

function main() {
  console.log(`[harvest] dump: ${DB}`);
  const issues = harvestIssues();
  const laneMap = harvestLanes(issues);
  const { titles, credits } = harvestStories(issues);
  const curation = loadCuration();

  // Order the road: on-sale date first, cover-month fallback; stable tiebreak.
  issues.sort((a, b) =>
    a.sort_date.localeCompare(b.sort_date) || a.series.localeCompare(b.series) || a.number - b.number
  );
  // Debuts need publication order — computed on the sorted road.
  const debuts = harvestDebuts(issues);

  let dropped = 0;
  const out = [];
  for (const i of issues) {
    const cur = curation[i.ref] || {};
    if (cur.in_scope === false) { dropped++; continue; }
    const lanes = new Set(laneMap.get(i.gcd_id) || []);
    (cur.lanes_add || []).forEach((l) => lanes.add(l));
    (cur.lanes_remove || []).forEach((l) => lanes.delete(l));
    out.push({
      ref: i.ref,
      gcd_id: i.gcd_id,
      series: i.series,
      number: i.number,
      display: `${i.series} #${i.number}`,
      story_title: titles.get(i.gcd_id) || null,
      credits: credits.get(i.gcd_id) || null,
      debuts: debuts.get(i.gcd_id) || [],
      cover_date: i.cover_date,
      on_sale_date: i.on_sale_date,
      sort_date: i.sort_date,
      year: parseInt(i.sort_date.slice(0, 4), 10),
      tier: cur.tier || 'completionist',
      event: cur.event === true,
      lanes: [...lanes].sort(),
      blurb: cur.blurb || null,
      trade_title: cur.trade_title || null,
      marvel_url: cur.marvel_url || null,
      cover_url: cur.cover_url || null, // official Marvel URL only, hand-collected
      gcd_url: i.gcd_url,
    });
  }
  out.forEach((issue, idx) => { issue.position = idx + 1; });

  const era1 = {
    era: SCOPE.ERA,
    generated_at: new Date().toISOString(),
    source: { name: 'Grand Comics Database', dump: path.basename(DB), license: 'CC BY-SA 4.0' },
    attribution: {
      metadata: 'Comic metadata from the Grand Comics Database, licensed CC BY-SA 4.0.',
      covers: 'Cover art (c) Marvel Characters, Inc.',
      unofficial: 'An unofficial fan reading map. Not affiliated with or endorsed by Marvel.',
    },
    lanes: SCOPE.LANES.map((l) => ({
      id: l.id, name: l.name, color: l.color, kind: l.kind,
      door: l.door || null, doorNote: l.doorNote || null,
      locked: l.locked === true, startsYear: l.startsYear || SCOPE.ERA.yearStart,
      lockNote: l.lockNote || null,
    })),
    chapters: Array.from(
      { length: SCOPE.ERA.yearEnd - SCOPE.ERA.yearStart + 1 },
      (_, k) => SCOPE.ERA.yearStart + k
    ),
    issues: out,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(era1, null, 1));

  // ── Report ────────────────────────────────────────────────────────────────
  const bySeries = {};
  out.forEach((i) => { bySeries[i.series] = (bySeries[i.series] || 0) + 1; });
  const byLane = {};
  out.forEach((i) => i.lanes.forEach((l) => { byLane[l] = (byLane[l] || 0) + 1; }));
  const noOnSale = out.filter((i) => !i.on_sale_date).length;
  console.log(`[harvest] ${out.length} issues on the road (${dropped} dropped by curation)`);
  console.log('[harvest] per series:', JSON.stringify(bySeries, null, 1));
  console.log('[harvest] per lane:', JSON.stringify(byLane));
  console.log(`[harvest] missing on_sale_date (ordered by cover month instead): ${noOnSale}`);
  console.log(`[harvest] wrote ${OUT_PATH}`);
}

main();
