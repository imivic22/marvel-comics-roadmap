// ─────────────────────────────────────────────────────────────────────────────
// PROJECT CONFIG — Road to 616. Working title: easy to change here + index.html.
// The paste-up palette matches the wireframe (design/road-to-616-wireframe.html);
// the Stage 7 polish pass may refine it per the creative brief.
// ─────────────────────────────────────────────────────────────────────────────
export default {
  name: 'Road to 616',               // WORKING TITLE — one edit renames the site
  tagline: 'A reading map of the Marvel universe. Every issue, one road.',

  brand: {
    paper: '#f3e9d2',
    paperDeep: '#e9dcba',
    ink: '#211a14',
    red: '#c92f1e',
    blue: '#1e5aa8',
    yellow: '#f2b705',
    green: '#2e7d46',
  },

  era: { id: 1, name: 'Era 1 · The birth of Marvel', yearStart: 1961, yearEnd: 1965 },

  // Attribution strings — a compliance feature, rendered site-wide (footer).
  attribution: {
    metadata: 'Comic metadata from the Grand Comics Database, licensed CC BY-SA.',
    covers: 'Cover art © Marvel Characters, Inc.',
    unofficial: 'An unofficial fan reading map. Not affiliated with or endorsed by Marvel.',
  },
};
