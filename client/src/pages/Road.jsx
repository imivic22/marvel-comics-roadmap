import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { Link, useParams, Navigate } from 'react-router-dom';
import useEra from '../hooks/useEra.js';
import useProgress from '../hooks/useProgress.js';
import RoadNode from '../components/RoadNode.jsx';
import ProgressBackup from '../components/ProgressBackup.jsx';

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
      return { x: c.left - box.left + c.width / 2, y: c.top - box.top + c.height / 2 };
    });
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    if (pts.length < 2) return;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const midY = (pts[i - 1].y + pts[i].y) / 2;
      d += ` C ${pts[i - 1].x} ${midY}, ${pts[i].x} ${midY}, ${pts[i].x} ${pts[i].y}`;
    }
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', lane ? lane.color : '#211a14');
    path.setAttribute('stroke-width', '3.5');
    path.setAttribute('stroke-dasharray', '11 9');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('opacity', '0.8');
    svg.appendChild(path);
  }, [lane, focused]);

  useEffect(() => {
    const raf = requestAnimationFrame(drawRoad);
    return () => cancelAnimationFrame(raf);
  }, [drawRoad, visible, read]);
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

      <div className="legend meta">
        <span className="lg"><span className="sq e" />Essential</span>
        <span className="lg"><span className="sq w" />Worth it</span>
        <span className="lg"><span className="sq c" />Completionist</span>
        <span className="lg"><span className="star" />Event</span>
        <span className="lg"><span className="pindot" />You are here</span>
      </div>
      <div className="meta hint">Tap a cover to mark it read &middot; the pin moves to your next unread stop</div>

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
            slot={idx}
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
