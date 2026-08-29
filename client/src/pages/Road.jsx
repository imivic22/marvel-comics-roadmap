import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { Link, useParams, Navigate } from 'react-router-dom';
import useEra from '../hooks/useEra.js';
import useProgress from '../hooks/useProgress.js';
import RoadNode from '../components/RoadNode.jsx';
import ProgressBackup from '../components/ProgressBackup.jsx';

// Deterministic hash — the same issue always lands in the same spot on the
// board (stable across visits), but the sequence reads hand-placed, not woven.
export function refHash(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

// Pick a lateral slot (p0..p5) per node from its hash, never repeating the
// previous slot — an irregular wander instead of a mechanical weave.
function computeSlots(issues) {
  const slots = [];
  let prev = -1;
  for (const i of issues) {
    let s = refHash(i.ref) % 6;
    if (s === prev) s = (s + 1 + (refHash(i.ref) % 3)) % 6;
    slots.push(s);
    prev = s;
  }
  return slots;
}

// A fan's one-line note for each chapter of the era.
const YEAR_NOTES = {
  1961: 'A rocket, a bet, and four changed lives. The universe begins quietly.',
  1962: 'The year it explodes: a spider bite, a gamma bomb, a hammer in a cave.',
  1963: 'The teams assemble. The lanes start crossing.',
  1964: 'The 40s come back: Cap thaws out, and a blind lawyer starts swinging.',
  1965: 'The universe settles in for the long game. Somebody even gets married.',
};

// Lane view modes: 'only' = just the lane, condensed (default — the clean fan
// walk); 'dim' = the lane lit inside the full road (context); 'full' = the
// whole road, lane ringed. No lane -> always the full road.
const MODES = [
  { id: 'only', label: 'Lane only' },
  { id: 'dim', label: 'Dim the rest' },
  { id: 'full', label: 'Full road' },
];

export default function Road() {
  const { laneId } = useParams();
  const { era, error, loading } = useEra();
  const { read, toggle, importRefs } = useProgress();
  const trailRef = useRef(null);
  const svgRef = useRef(null);
  const [mode, setMode] = useState('only');
  const [pendingMark, setPendingMark] = useState(null); // ref awaiting confirm

  const lane = useMemo(
    () => (era && laneId ? era.lanes.find((l) => l.id === laneId && !l.locked) || null : null),
    [era, laneId]
  );
  const laneColors = useMemo(() => {
    if (!era) return {};
    return Object.fromEntries(era.lanes.map((l) => [l.id, l.color]));
  }, [era]);

  const inLane = useCallback((issue) => !lane || issue.lanes.includes(lane.id), [lane]);
  const laneActive = !!lane;
  const effMode = laneActive ? mode : 'full';

  // The active sequence decides the pin and bulk-marking: in 'only'/'dim' the
  // walk is the lane; in 'full' it is the whole road.
  const activeSeq = useMemo(() => {
    if (!era) return [];
    return laneActive && effMode !== 'full' ? era.issues.filter(inLane) : era.issues;
  }, [era, laneActive, effMode, inLane]);
  const pinRef = useMemo(() => {
    const next = activeSeq.find((i) => !read.has(i.ref));
    return next ? next.ref : null;
  }, [activeSeq, read]);
  const pinYear = useMemo(() => {
    if (!era || !pinRef) return null;
    const i = era.issues.find((x) => x.ref === pinRef);
    return i ? i.year : null;
  }, [era, pinRef]);

  const [year, setYear] = useState(null);
  useEffect(() => {
    if (era && year === null) setYear(pinYear || era.chapters[0]);
  }, [era, year, pinYear]);

  // 'only' condenses: off-lane issues are not rendered at all, so the road
  // shrinks to the lane's own stops (no dead space, no mile-long dashes).
  const visible = useMemo(() => {
    if (!era || !year) return [];
    const inYear = era.issues.filter((i) => i.year === year);
    return effMode === 'only' ? inYear.filter(inLane) : inYear;
  }, [era, year, effMode, inLane]);
  const slots = useMemo(() => computeSlots(visible), [visible]);

  // Catch-up marking: stamp everything up to this stop (in the active walk)
  // in one action. Two-click inline confirm — no popups, no nagging.
  const markUpTo = useCallback(
    (issue) => {
      const refs = activeSeq
        .filter((i) => i.position <= issue.position && !read.has(i.ref))
        .map((i) => i.ref);
      importRefs(refs);
      setPendingMark(null);
    },
    [activeSeq, read, importRefs]
  );
  const pendingCount = useMemo(() => {
    if (!pendingMark || !era) return 0;
    const target = era.issues.find((i) => i.ref === pendingMark);
    if (!target) return 0;
    return activeSeq.filter((i) => i.position <= target.position && !read.has(i.ref)).length;
  }, [pendingMark, era, activeSeq, read]);

  // ── The winding dashed road ───────────────────────────────────────────────
  const drawRoad = useCallback(() => {
    const svg = svgRef.current;
    const trail = trailRef.current;
    if (!svg || !trail) return;
    const box = trail.getBoundingClientRect();
    if (box.width === 0) return;
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    const nodes = [...trail.querySelectorAll('.node')].filter((el) => !el.classList.contains('dimmed'));
    const pts = nodes.map((el) => {
      const c = el.querySelector('.ncover').getBoundingClientRect();
      return {
        x: c.left - box.left + c.width / 2,
        y: c.top - box.top + c.height / 2,
        tier: el.dataset.tier,
        event: el.dataset.event === '1',
      };
    });
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    if (pts.length < 2) return;
    // Segments styled by what you're walking TOWARD: the road thickens and
    // tightens into the big stops, thins out through the completionist miles.
    const SEG = {
      event: { w: 6, dash: '16 6' },
      essential: { w: 5, dash: '14 7' },
      worth_it: { w: 3.5, dash: '11 9' },
      completionist: { w: 2.5, dash: '6 12' },
    };
    const stroke = lane ? lane.color : '#211a14';
    for (let i = 1; i < pts.length; i++) {
      const midY = (pts[i - 1].y + pts[i].y) / 2;
      const d = `M ${pts[i - 1].x} ${pts[i - 1].y} C ${pts[i - 1].x} ${midY}, ${pts[i].x} ${midY}, ${pts[i].x} ${pts[i].y}`;
      const s = pts[i].event ? SEG.event : SEG[pts[i].tier] || SEG.worth_it;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', stroke);
      path.setAttribute('stroke-width', String(s.w));
      path.setAttribute('stroke-dasharray', s.dash);
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('opacity', '0.8');
      svg.appendChild(path);
    }
  }, [lane]);

  useEffect(() => {
    const raf = requestAnimationFrame(drawRoad);
    return () => cancelAnimationFrame(raf);
  }, [drawRoad, visible, read, effMode]);
  // Redraw whenever the trail's geometry settles (chapter switch, fonts,
  // images, pane resize) — heals every layout race.
  useEffect(() => {
    const trail = trailRef.current;
    if (!trail || typeof ResizeObserver === 'undefined') return;
    let t = null;
    const ro = new ResizeObserver(() => {
      clearTimeout(t);
      t = setTimeout(drawRoad, 80);
    });
    ro.observe(trail);
    return () => {
      clearTimeout(t);
      ro.disconnect();
    };
  }, [drawRoad]);
  useEffect(() => {
    let t = null;
    const onResize = () => {
      clearTimeout(t);
      t = setTimeout(drawRoad, 120);
    };
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', onResize);
    };
  }, [drawRoad]);

  if (loading) return <div className="meta topline">Unrolling the road&hellip;</div>;
  if (error) {
    return (
      <div className="stub">
        <div className="disp">The road is missing</div>
        <p>era1.json failed to load. Run the harvest: <span className="meta">node scripts/harvest-era1.js</span></p>
        <Link className="backlink meta" to="/">{'←'} Back to the doors</Link>
      </div>
    );
  }
  if (laneId && !lane) return <Navigate to="/road" replace />;

  const total = era.issues.length;
  const done = era.issues.reduce((n, i) => n + (read.has(i.ref) ? 1 : 0), 0);
  let progText = `Road ${done}/${total}`;
  if (lane) {
    const ln = era.issues.filter(inLane);
    const ldone = ln.reduce((n, i) => n + (read.has(i.ref) ? 1 : 0), 0);
    progText += ` · ${lane.name} ${ldone}/${ln.length}`;
  }

  return (
    <section aria-label={lane ? `${lane.name}'s lane` : 'The full road'}>
      <div className="topbar">
        <Link className="back meta" to="/">{'←'} Doors</Link>
        <div>
          <div className="disp era-title">{era.era.name}</div>
          <div className="meta">{era.era.yearStart} &ndash; {era.era.yearEnd}</div>
        </div>
        <div className="progress">
          <div className="meta">{progText}</div>
          <div className="bar"><i style={{ width: `${(done / total) * 100}%` }} /></div>
        </div>
        <ProgressBackup read={read} importRefs={importRefs} total={total} />
      </div>

      {lane && (
        <div className="laneBanner">
          <span className="chip" style={{ '--hc': lane.color }} aria-hidden="true" />
          <span className="disp lname">{lane.name}'s lane</span>
          <span className="meta lsub">Same road, same progress</span>
          <div className="seg" role="group" aria-label="Lane view">
            {MODES.map((m) => (
              <button
                key={m.id}
                className={`meta segbtn ${mode === m.id ? 'on' : ''}`}
                aria-pressed={mode === m.id}
                onClick={() => setMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="keycard">
        <div className="meta keytitle">How to read the road</div>
        <div className="keyrow">
          <span className="lg"><span className="sqc e" /><span><b>Essential</b><em>the must-reads</em></span></span>
          <span className="lg"><span className="sqc w" /><span><b>Worth it</b><em>great stops</em></span></span>
          <span className="lg"><span className="sqc c" /><span><b>Completionist</b><em>every mile</em></span></span>
          <span className="lg"><span className="star" /><span><b>Event</b><em>lanes converge</em></span></span>
          <span className="lg"><span className="pindot" /><span><b>You are here</b><em>next unread</em></span></span>
        </div>
        <div className="meta keyline">Bigger cover, bolder road = bigger stop &middot; tap a cover to stamp it read &middot; already deep in? use &ldquo;mark road to here&rdquo; under any issue</div>
      </div>

      <div className="chapters" role="tablist" aria-label="Chapters by year">
        {era.chapters.map((y) => {
          const pool = laneActive && effMode !== 'full' ? era.issues.filter(inLane) : era.issues;
          const count = pool.filter((i) => i.year === y).length;
          return (
            <button
              key={y}
              role="tab"
              aria-selected={y === year}
              className={`chap disp ${y === year ? 'on' : ''}`}
              onClick={() => setYear(y)}
              disabled={count === 0}
            >
              {y}
              <span className="n">{count} issue{count === 1 ? '' : 's'}</span>
            </button>
          );
        })}
      </div>

      {pinRef && pinYear && pinYear !== year && (
        <div className="jumpbar meta">
          <span>Your next unread stop is in {pinYear}.</span>
          <button onClick={() => setYear(pinYear)}>Jump to {pinYear}</button>
        </div>
      )}

      <div className="yearhead">
        <span className="disp yh-year">{year}</span>
        <span className="yh-note">{YEAR_NOTES[year] || ''}</span>
      </div>

      <div className="trail" ref={trailRef}>
        <svg id="roadSvg" ref={svgRef} aria-hidden="true" />
        {visible.map((issue, idx) => (
          <RoadNode
            key={issue.ref}
            issue={issue}
            slot={slots[idx]}
            nodeColor={issue.lanes.length ? laneColors[issue.lanes[0]] : '#5b7c8a'}
            activeLaneColor={lane ? lane.color : null}
            inActiveLane={!lane || issue.lanes.includes(lane.id)}
            viewMode={effMode}
            isRead={read.has(issue.ref)}
            isPin={issue.ref === pinRef}
            onToggleRead={toggle}
            markPending={pendingMark === issue.ref}
            markCount={pendingMark === issue.ref ? pendingCount : 0}
            onMarkUpTo={() => (pendingMark === issue.ref ? markUpTo(issue) : setPendingMark(issue.ref))}
          />
        ))}
      </div>

      <div className="meta footnote">
        {year}: {visible.length} stop{visible.length === 1 ? '' : 's'} &middot; the full road holds {total} issues
        &middot; order = true on-sale dates &middot; data: Grand Comics Database (CC BY-SA)
      </div>
    </section>
  );
}
