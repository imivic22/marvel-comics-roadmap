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
// previous slot — an irregular wander instead of the old 4-step weave.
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

// The road. One dataset, two views: the full publication-order road, and the
// same road with one hero's lane lit (laneId in the URL). Chapters = years.
// Behavior per the wireframe + handoff §7.
export default function Road() {
  const { laneId } = useParams();
  const { era, error, loading } = useEra();
  const { read, toggle, importRefs } = useProgress();
  const trailRef = useRef(null);
  const svgRef = useRef(null);
  const [focused, setFocused] = useState(true);

  const lane = useMemo(
    () => (era && laneId ? era.lanes.find((l) => l.id === laneId && !l.locked) || null : null),
    [era, laneId]
  );
  const laneColors = useMemo(() => {
    if (!era) return {};
    return Object.fromEntries(era.lanes.map((l) => [l.id, l.color]));
  }, [era]);

  const inLane = useCallback((issue) => !lane || issue.lanes.includes(lane.id), [lane]);

  // The active sequence decides the pin: lane+focus walks lane nodes only.
  const activeSeq = useMemo(() => {
    if (!era) return [];
    return lane && focused ? era.issues.filter(inLane) : era.issues;
  }, [era, lane, focused, inLane]);
  const pinRef = useMemo(() => {
    const next = activeSeq.find((i) => !read.has(i.ref));
    return next ? next.ref : null;
  }, [activeSeq, read]);
  const pinYear = useMemo(() => {
    if (!era || !pinRef) return null;
    const i = era.issues.find((x) => x.ref === pinRef);
    return i ? i.year : null;
  }, [era, pinRef]);

  // Chapter (year) being viewed — defaults to wherever the pin is.
  const [year, setYear] = useState(null);
  useEffect(() => {
    if (era && year === null) setYear(pinYear || era.chapters[0]);
  }, [era, year, pinYear]);

  const visible = useMemo(
    () => (era && year ? era.issues.filter((i) => i.year === year) : []),
    [era, year]
  );
  const slots = useMemo(() => computeSlots(visible), [visible]);

  // ── The winding dashed road: an SVG path through visible cover centers ────
  const drawRoad = useCallback(() => {
    const svg = svgRef.current;
    const trail = trailRef.current;
    if (!svg || !trail) return;
    const box = trail.getBoundingClientRect();
    if (box.width === 0) return;
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    const nodes = [...trail.querySelectorAll('.node')].filter(
      (el) => !(lane && focused && el.classList.contains('dimmed'))
    );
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
    // One segment per hop, styled by what you're WALKING TOWARD: the road
    // thickens and its dashes tighten as a bigger stop approaches, and goes
    // thin and sparse through completionist stretches — you can feel
    // something big coming before you see it.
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
  }, [lane, focused]);

  useEffect(() => {
    const raf = requestAnimationFrame(drawRoad);
    return () => cancelAnimationFrame(raf);
  }, [drawRoad, visible, read]);
  // The trail's height changes whenever its layout settles (chapter switch,
  // font load, images) — often AFTER the rAF above has already drawn on
  // partial geometry. Observing the trail itself heals every such race.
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

  // Covers load async when real cover_urls exist — redraw once they settle.
  useEffect(() => {
    const trail = trailRef.current;
    if (!trail) return;
    const imgs = [...trail.querySelectorAll('img')];
    if (!imgs.length) return;
    let pending = imgs.filter((i) => !i.complete).length;
    if (!pending) return;
    const done = () => --pending === 0 && drawRoad();
    imgs.forEach((i) => !i.complete && i.addEventListener('load', done, { once: true }));
  }, [visible, drawRoad]);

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
          <span className="meta lsub">Lane lit &mdash; same road, same progress</span>
          <button className="meta toggle" onClick={() => setFocused((f) => !f)}>
            {focused ? 'Show full road' : 'Focus lane only'}
          </button>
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
        <div className="meta keyline">Bigger cover, bolder road = bigger stop &middot; tap a cover to stamp it read &middot; the pin moves to your next unread</div>
      </div>

      <div className="chapters" role="tablist" aria-label="Chapters by year">
        {era.chapters.map((y) => {
          const count = era.issues.filter((i) => i.year === y).length;
          return (
            <button
              key={y}
              role="tab"
              aria-selected={y === year}
              className={`chap disp ${y === year ? 'on' : ''}`}
              onClick={() => setYear(y)}
            >
              {y}
              <span className="n">{count} issues</span>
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
            focused={focused}
            isRead={read.has(issue.ref)}
            isPin={issue.ref === pinRef}
            onToggleRead={toggle}
          />
        ))}
      </div>

      <div className="meta footnote">
        {year}: {visible.length} issues &middot; the full road holds {total} &middot; order = true on-sale dates (Grand Comics Database)
      </div>
    </section>
  );
}
