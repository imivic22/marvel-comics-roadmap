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

export default function useProgress() {
  const [read, setRead] = useState(() => new Set(load()));

  const toggle = useCallback((ref) => {
    setRead((prev) => {
      const next = new Set(prev);
      if (next.has(ref)) next.delete(ref);
      else next.add(ref);
      try {
        localStorage.setItem(KEY, JSON.stringify([...next]));
      } catch {
        /* storage blocked — state still works for this session */
      }
      return next;
    });
  }, []);

  return { read, toggle };
}
