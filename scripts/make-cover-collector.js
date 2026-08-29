// Generates data/cover-collector.html — a local checklist page that makes
// hand-collecting official Marvel cover URLs fast (~10s per cover).
//
//   node scripts/make-cover-collector.js     then open data/cover-collector.html
//
// For each issue still missing a cover_url (prioritized: events -> essential
// -> worth_it -> completionist, in road order), the page gives a search link,
// a paste box, and an export button that downloads covers.json. Apply with:
//   node scripts/apply-covers.js && node scripts/harvest-era1.js
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const era = JSON.parse(fs.readFileSync(path.join(ROOT, 'client', 'public', 'era1.json'), 'utf8'));

const PRIORITY = { event: 0, essential: 1, worth_it: 2, completionist: 3 };
const missing = era.issues
  .filter((i) => !i.cover_url)
  .sort((a, b) => {
    const pa = a.event ? 0 : PRIORITY[a.tier];
    const pb = b.event ? 0 : PRIORITY[b.tier];
    return pa - pb || a.position - b.position;
  })
  .map((i) => ({
    ref: i.ref,
    display: i.display,
    date: i.cover_date,
    tier: i.event ? 'EVENT' : i.tier,
    // series year helps land on the ORIGINAL series, not a modern relaunch
    q: `site:marvel.com "${i.series}" ${i.number} ${(i.cover_date || '').split(' ').pop() || ''} comics issue`,
  }));

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Cover collector - Road to 616</title>
<style>
  body{font-family:Georgia,serif;background:#f3e9d2;color:#211a14;max-width:880px;margin:0 auto;padding:24px 16px}
  h1{font-family:'Arial Black',sans-serif;text-transform:uppercase}
  .meta{font-family:'Courier New',monospace;font-size:11px;text-transform:uppercase;letter-spacing:.4px}
  .row{display:flex;gap:10px;align-items:center;border-bottom:1px dashed #211a14;padding:8px 0;flex-wrap:wrap}
  .row .t{width:92px;font-family:'Courier New',monospace;font-size:10px;text-transform:uppercase}
  .row .n{width:250px;font-size:14px}
  .row a{font-family:'Courier New',monospace;font-size:11px}
  .row input{flex:1;min-width:260px;border:2px solid #211a14;background:#fffdf5;padding:6px;font-size:12px;font-family:'Courier New',monospace}
  .row input.ok{border-color:#2e7d46;background:#eef7ee}
  .row input.bad{border-color:#c92f1e;background:#fdeeee}
  .bar{position:sticky;top:0;background:#f3e9d2;border-bottom:3px solid #211a14;padding:12px 0;display:flex;gap:14px;align-items:center;flex-wrap:wrap}
  button{font-family:'Courier New',monospace;text-transform:uppercase;border:2px solid #211a14;background:#f2b705;padding:8px 12px;cursor:pointer}
  .count{font-family:'Courier New',monospace;font-size:12px}
</style></head><body>
<h1>Cover collector</h1>
<p class="meta">${missing.length} issues still need official cover URLs &middot; priority order: events, essentials, worth-its, then the long tail</p>
<p>Workflow per row: click <b>search</b> &rarr; open the issue's marvel.com page (check the series YEAR in the link - original series, not a relaunch) &rarr; right-click the cover &rarr; Copy Image Address &rarr; paste here. Only <b>cdn.marvel.com</b> / <b>marvel.com</b> URLs are accepted - never scans from other databases.</p>
<div class="bar">
  <button id="save">Download covers.json (<span id="filled">0</span> filled)</button>
  <span class="count">Then run: <b>node scripts/apply-covers.js &amp;&amp; node scripts/harvest-era1.js</b></span>
</div>
<div id="rows"></div>
<script>
const ISSUES = ${JSON.stringify(missing)};
const rows = document.getElementById('rows');
const filled = document.getElementById('filled');
function refresh(){ filled.textContent = [...document.querySelectorAll('input')].filter(i=>i.classList.contains('ok')).length; }
for (const it of ISSUES) {
  const div = document.createElement('div'); div.className = 'row';
  const t = document.createElement('span'); t.className = 't'; t.textContent = it.tier;
  const n = document.createElement('span'); n.className = 'n'; n.textContent = it.display + ' \\u00B7 ' + (it.date || '');
  const a = document.createElement('a');
  a.href = 'https://www.google.com/search?q=' + encodeURIComponent(it.q);
  a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'search';
  const inp = document.createElement('input');
  inp.dataset.ref = it.ref; inp.placeholder = 'paste https://cdn.marvel.com/... here';
  div.append(t, n, a, inp);
  rows.appendChild(div);
}
rows.addEventListener('input', (e) => {
  const v = e.target.value.trim();
  e.target.classList.remove('ok','bad');
  if (!v) {} else if (/^https:\\/\\/(cdn\\.)?marvel\\.com\\//.test(v)) e.target.classList.add('ok');
  else e.target.classList.add('bad');
  refresh();
});
document.getElementById('save').onclick = () => {
  const out = {};
  document.querySelectorAll('input.ok').forEach(i => { out[i.dataset.ref] = i.value.trim(); });
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'covers.json'; a.click();
  URL.revokeObjectURL(a.href);
};
</script></body></html>`;

const out = path.join(ROOT, 'data', 'cover-collector.html');
fs.writeFileSync(out, html);
console.log(`[collector] ${missing.length} issues missing covers -> ${out}`);
console.log('[collector] priority head:', missing.slice(0, 8).map((m) => m.ref).join(', '));
