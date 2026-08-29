// Merges data/covers.json (from the cover-collector page, {ref: url}) into
// data/era1.curation.json as cover_url entries, then reminds you to re-harvest.
//
//   node scripts/apply-covers.js && node scripts/harvest-era1.js
//
// Compliance is enforced here, not trusted: only official Marvel-hosted image
// URLs are accepted. Scans from GCD/Comic Vine/wikis are rejected loudly —
// hotlinking or rehosting those is the exposure this project is designed to avoid.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const COVERS = path.join(ROOT, 'data', 'covers.json');
const CURATION = path.join(ROOT, 'data', 'era1.curation.json');
const OFFICIAL = /^https:\/\/(cdn\.)?marvel\.com\//;

if (!fs.existsSync(COVERS)) {
  console.error('No data/covers.json found. Export it from data/cover-collector.html first');
  console.error('(generate that page with: node scripts/make-cover-collector.js)');
  process.exit(1);
}

const covers = JSON.parse(fs.readFileSync(COVERS, 'utf8'));
const curation = JSON.parse(fs.readFileSync(CURATION, 'utf8'));
const era = JSON.parse(fs.readFileSync(path.join(ROOT, 'client', 'public', 'era1.json'), 'utf8'));
const validRefs = new Set(era.issues.map((i) => i.ref));

let added = 0;
const rejected = [];
for (const [ref, url] of Object.entries(covers)) {
  if (typeof url !== 'string' || !OFFICIAL.test(url.trim())) {
    rejected.push(`${ref}: not an official marvel.com URL`);
    continue;
  }
  if (!validRefs.has(ref)) {
    rejected.push(`${ref}: unknown issue ref`);
    continue;
  }
  curation[ref] = curation[ref] || {};
  curation[ref].cover_url = url.trim();
  added++;
}

fs.writeFileSync(CURATION, JSON.stringify(curation, null, 2) + '\n');
console.log(`[covers] merged ${added} cover URL(s) into era1.curation.json`);
if (rejected.length) {
  console.log(`[covers] REJECTED ${rejected.length}:`);
  rejected.forEach((r) => console.log('  - ' + r));
}
console.log('[covers] now run: node scripts/harvest-era1.js');
