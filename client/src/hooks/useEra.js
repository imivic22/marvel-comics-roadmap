import { useState, useEffect } from 'react';

// era1.json is a static, committed asset served from this origin — no API
// call, cacheable by the CDN. Fetched once per session, shared module-wide.
let cache = null;
let inflight = null;

export function loadEra() {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = fetch('/era1.json')
      .then((r) => {
        if (!r.ok) throw new Error(`era1.json ${r.status}`);
        return r.json();
      })
      .then((data) => {
        cache = data;
        return data;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export default function useEra() {
  const [era, setEra] = useState(cache);
  const [error, setError] = useState(null);
  useEffect(() => {
    let alive = true;
    if (!era) {
      loadEra()
        .then((d) => alive && setEra(d))
        .catch((e) => alive && setError(e));
    }
    return () => {
      alive = false;
    };
  }, [era]);
  return { era, error, loading: !era && !error };
}

// Helpers shared by door + road screens.
export const issueByRef = (era, ref) => era.issues.find((i) => i.ref === ref) || null;

// 'September 1962' -> 'Sep 1962' (compact meta-line form).
export function shortDate(coverDate) {
  if (!coverDate) return '';
  const m = /^([A-Za-z]+)\s+(\d{4})$/.exec(coverDate.trim());
  return m ? `${m[1].slice(0, 3)} ${m[2]}` : coverDate;
}
