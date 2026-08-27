// Era 1 scope — THE RULE BOOK. Human-edited, versioned, and the single place
// where "what counts as the road" is decided. (docs/data-sourcing-decision.md)
//
// The rule: the superhero line only. Ongoing hero titles from #1; anthology
// titles ONLY from each hero's debut issue forward (the pre-hero monster/sci-fi
// issues, westerns, romance, and humor never appear). Sgt. Fury included
// (Kaimi's call). Annuals included where they carry new superhero material.
module.exports = {
  ERA: { id: 1, name: 'Era 1 · The birth of Marvel', yearStart: 1961, yearEnd: 1965 },

  // GCD cutoff: cover-dated through Dec 1965.
  KEY_DATE_MAX: '1965-12-99',
  MARVEL_PUBLISHER_ID: 78,

  // series: gcdId verified against the 2026-08-22 dump. `from` = first in-scope
  // issue number; `only` = explicit extra issues below `from` (TTA #27 = the
  // one-off first Ant-Man story before his ongoing starts at #35).
  SERIES: [
    { key: 'ff',        gcdId: 1482, name: 'Fantastic Four',                 from: 1,  note: 'the road begins here' },
    { key: 'hulk',      gcdId: 1515, name: 'The Incredible Hulk',           from: 1,  note: 'six issues, then TTA' },
    { key: 'af',        gcdId: 1514, name: 'Amazing Fantasy',               from: 15, note: 'Spider-Man debut only' },
    { key: 'asm',       gcdId: 1570, name: 'The Amazing Spider-Man',        from: 1 },
    { key: 'jim',       gcdId: 896,  name: 'Journey into Mystery',          from: 83, note: 'Thor debut' },
    { key: 'tos',       gcdId: 1442, name: 'Tales of Suspense',             from: 39, note: 'Iron Man debut; Cap co-feature from #59' },
    { key: 'tta',       gcdId: 1443, name: 'Tales to Astonish',             from: 35, only: [27], note: '#27 first Ant-Man; ongoing from #35; Hulk joins #60' },
    { key: 'st',        gcdId: 824,  name: 'Strange Tales',                 from: 101, note: 'Torch solo from #101; Dr. Strange from #110' },
    { key: 'xmen',      gcdId: 1576, name: 'The X-Men',                     from: 1 },
    { key: 'avengers',  gcdId: 1571, name: 'The Avengers',                  from: 1 },
    { key: 'dd',        gcdId: 1636, name: 'Daredevil',                     from: 1 },
    { key: 'sgtfury',   gcdId: 7233, name: 'Sgt. Fury',                     from: 1,  note: 'included per Kaimi' },
    { key: 'ffann',     gcdId: 1572, name: 'Fantastic Four Annual',         from: 1,  note: '#3 = the 1965 wedding event' },
    { key: 'asmann',    gcdId: 1635, name: 'The Amazing Spider-Man Annual', from: 1 },
    { key: 'stann',     gcdId: 1517, name: 'Strange Tales Annual',          from: 2,  note: '#1 is pre-hero reprints — excluded' },
    { key: 'jimann',    gcdId: 1685, name: 'Journey into Mystery Annual',   from: 1 },
    { key: 'sfann',     gcdId: 1687, name: 'Sgt. Fury Annual',              from: 1 },
  ],

  // The 13 doors. `characters` = exact GCD name-detail strings (exact match
  // only — LIKE would catch 'The Stranger'/'Carla Strange'); `groups` = GCD
  // team-group names; `seriesKeys` = lanes implied by the series itself.
  LANES: [
    { id: 'spiderman',  name: 'Spider-Man',      color: '#c92f1e', kind: 'hero', door: 'af#15',
      characters: ['Spider-Man', 'Peter Parker'], seriesKeys: ['af', 'asm', 'asmann'] },
    { id: 'ff',         name: 'Fantastic Four',  color: '#1e5aa8', kind: 'team', door: 'ff#1',
      characters: ['Mister Fantastic', 'Invisible Girl', 'The Thing', 'Thing', 'Human Torch', 'The Human Torch'],
      groups: ['Fantastic Four', 'The Fantastic Four'], seriesKeys: ['ff', 'ffann'] },
    { id: 'ironman',    name: 'Iron Man',        color: '#b45309', kind: 'hero', door: 'tos#39',
      characters: ['Iron Man', 'Tony Stark'] },
    { id: 'thor',       name: 'Thor',            color: '#c98a06', kind: 'hero', door: 'jim#83',
      characters: ['Thor', 'Thor Odinson', 'Donald Blake'], seriesKeys: ['jimann'] },
    { id: 'hulk',       name: 'Hulk',            color: '#2e7d46', kind: 'hero', door: 'hulk#1',
      characters: ['Hulk', 'Bruce Banner'], seriesKeys: ['hulk'] },
    { id: 'cap',        name: 'Captain America', color: '#4a90d9', kind: 'hero', door: 'avengers#4',
      characters: ['Captain America', 'Steve Rogers'], doorNote: 'returns from the 40s' },
    { id: 'avengers',   name: 'Avengers',        color: '#a31621', kind: 'team', door: 'avengers#1',
      groups: ['Avengers', 'The Avengers'], seriesKeys: ['avengers'] },
    { id: 'blackwidow', name: 'Black Widow',     color: '#7a1f3d', kind: 'hero', door: 'tos#52',
      characters: ['Black Widow', 'Natasha Romanoff', 'Madame Natasha'] },
    { id: 'hawkeye',    name: 'Hawkeye',         color: '#6d28d9', kind: 'hero', door: 'tos#57',
      characters: ['Hawkeye', 'Clint Barton'] },
    { id: 'xmen',       name: 'X-Men',           color: '#e05e00', kind: 'team', door: 'xmen#1',
      groups: ['X-Men', 'The X-Men'], seriesKeys: ['xmen'] },
    { id: 'daredevil',  name: 'Daredevil',       color: '#8a1111', kind: 'hero', door: 'dd#1',
      characters: ['Daredevil', 'Matt Murdock'], seriesKeys: ['dd'] },
    { id: 'drstrange',  name: 'Doctor Strange',  color: '#0f766e', kind: 'hero', door: 'st#110',
      characters: ['Doctor Strange', 'Dr. Strange', 'Stephen Strange'],
      // 'Dr. Strange' is ALSO an unrelated Iron Man villain (Carlo Strange,
      // GCD character 58279, ToS #41). Exclude him by canonical id — the real
      // Doctor Strange is GCD 6428/6430. (Caught by the harvest verifier.)
      excludeCharacterIds: [58279] },
    { id: 'guardians',  name: 'Guardians of the Galaxy', color: '#6b7280', kind: 'team', locked: true,
      startsYear: 1973, lockNote: 'The road to them begins in 1973. (Groot is already hiding on the Prologue shelf — 1960.)' },
  ],
};
