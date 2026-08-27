import { useState, useCallback } from 'react';

// Read-state: a Set of issue refs in localStorage, written through on every
// toggle. Shared across full-road and lane views by design (one dataset).
// Export/import arrives in Stage 5; the storage shape is already stable.
const KEY = 'r616.read.v1';

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return []; // storage blocked or corrupt — run in-memory
  }
}

function persist(set) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...set]));
  } catch {
    /* storage blocked — state still works for this session */
  }
}

// Backup file shape. Import MERGES (union) — a backup can only add reads,
// never erase them, so a stale file loses nothing and round-trips cleanly.
export function makeBackup(readSet) {
  return JSON.stringify(
    { app: 'road-to-616', version: 1, exported_at: new Date().toISOString(), read: [...readSet].sort() },
    null,
    1
  );
}

// Parse + validate backup text. Returns the refs array or throws a friendly
// message. Pure — unit-testable without a browser.
export function parseBackup(text) {
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!obj || obj.app !== 'road-to-616' || !Array.isArray(obj.read)) {
    throw new Error('That file is not a Road to 616 progress backup.');
  }
  const refs = obj.read.filter((r) => typeof r === 'string' && r.length <= 40).slice(0, 10000);
  return refs;
}

export default function useProgress() {
  const [read, setRead] = useState(() => new Set(load()));

  const toggle = useCallback((ref) => {
    setRead((prev) => {
      const next = new Set(prev);
      if (next.has(ref)) next.delete(ref);
      else next.add(ref);
      persist(next);
      return next;
    });
  }, []);

  // Union-merge imported refs; returns how many were new. Computed against the
  // current set synchronously so the count is reliable for the UI message.
  const importRefs = useCallback(
    (refs) => {
      const next = new Set(read);
      let added = 0;
      refs.forEach((r) => {
        if (!next.has(r)) {
          next.add(r);
          added++;
        }
      });
      persist(next);
      setRead(next);
      return added;
    },
    [read]
  );

  return { read, toggle, importRefs };
}
