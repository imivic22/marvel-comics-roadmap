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
        {era.era.name} &middot; {era.era.yearStart}&ndash;{era.era.yearEnd} &middot; {era.issues.length} issues indexed
      </div>
      <header className="masthead">
        <h1 className="disp">{config.name}</h1>
        <div className="meta sub">{config.tagline}</div>
      </header>

      <Link className="fullroad" to="/road">
        <span className="meta fr-eyebrow">The completionist door</span>
        <span className="disp fr-title">Walk the full road</span>
        <span className="fr-sub">
          All {era.issues.length} issues in publication order, start to finish. The road begins with
          Fantastic Four #1 &mdash; on newsstands August 8, 1961.
        </span>
        <span className="meta fr-cta">Start walking {'→'}</span>
      </Link>

      <div className="divider"><span className="disp">or follow a hero</span></div>
      <div className="meta hint">Each door is a debut cover. Open one to light that hero's lane on the same road.</div>

      <div className="grid">
        {doors.map(({ lane, issue }) => (
          <HeroDoor key={lane.id} lane={lane} issue={issue} />
        ))}
      </div>

      <div className="prologue meta">Prologue shelf &middot; 1939&ndash;1961 &middot; Timely &amp; Atlas back-matter &middot; coming later</div>
    </section>
  );
}
