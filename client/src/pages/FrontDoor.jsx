import { Link } from 'react-router-dom';
import config from '../app.config.js';
import useEra, { issueByRef } from '../hooks/useEra.js';
import HeroDoor from '../components/HeroDoor.jsx';

export default function FrontDoor() {
  const { era, error, loading } = useEra();

  if (loading) return <div className="wrap meta topline">Loading the board&hellip;</div>;
  if (error) {
    return (
      <div className="wrap stub">
        <div className="disp">The board is missing</div>
        <p>era1.json failed to load. If you are developing locally, run the harvest first: <span className="meta">node scripts/harvest-era1.js</span></p>
      </div>
    );
  }

  const doors = era.lanes.map((lane) => ({ lane, issue: lane.door ? issueByRef(era, lane.door) : null }));

  return (
    <section aria-label="Front door">
      <div className="meta topline">
        {era.era.name} &middot; {era.era.yearStart}&ndash;{era.era.yearEnd} &middot; an unofficial fan reading map
      </div>
      <header className="masthead">
        <div className="mast-stamps" aria-hidden="true">
          <span className="mast-burst disp">Est. 1961</span>
          <span className="mast-stamp meta">Fan-made &middot; unofficial</span>
        </div>
        <h1 className="disp">{config.name}</h1>
        <div className="meta sub">{config.tagline}</div>
        <p className="fanline">
          Met them in the movies? This is where they were born &mdash; every issue of Marvel's first
          five years, laid out as one road you can actually walk.
        </p>
        <div className="statstrip meta">
          <span><b>{era.issues.length}</b> issues</span>
          <span><b>{era.lanes.filter((l) => !l.locked).length}</b> hero doors</span>
          <span><b>{era.chapters.length}</b> years</span>
          <span><b>{era.issues.filter((i) => i.event).length}</b> events</span>
          <span><b>{era.issues.filter((i) => i.tier === 'essential').length}</b> essentials</span>
        </div>
      </header>

      <Link className="fullroad" to="/road">
        <span className="meta fr-eyebrow">The completionist door</span>
        <span className="disp fr-title">Walk the full road</span>
        <span className="fr-sub">
          All {era.issues.length} issues in the order America actually read them &mdash; true newsstand
          dates, not cover dates. It begins with Fantastic Four #1, August 8, 1961.
        </span>
        <span className="meta fr-cta">Start walking {'→'}</span>
      </Link>

      <div className="divider"><span className="disp">or follow a hero</span></div>
      <div className="meta hint">Each door is a debut. Open one to walk just that hero's trail &mdash; same road, your progress carries over.</div>

      <div className="grid">
        {doors.map(({ lane, issue }) => (
          <HeroDoor key={lane.id} lane={lane} issue={issue} />
        ))}
      </div>

      <div className="prologue meta">Prologue shelf &middot; 1939&ndash;1961 &middot; Timely &amp; Atlas back-matter &middot; coming later</div>
    </section>
  );
}
