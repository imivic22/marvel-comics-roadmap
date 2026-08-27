import { Link, useParams } from 'react-router-dom';
import useEra from '../hooks/useEra.js';

// Stage 4 builds the real road here (chapters, tiers, lanes, the pin).
// This stub keeps every door honest in the meantime.
export default function Road() {
  const { laneId } = useParams();
  const { era } = useEra();
  const lane = era && laneId ? era.lanes.find((l) => l.id === laneId) : null;

  return (
    <section className="stub" aria-label="The road">
      <div className="disp">{lane ? `${lane.name}'s lane` : 'The full road'}</div>
      <p>
        The road itself is under construction &mdash; {era ? era.issues.length : 'all'} issues are
        harvested, ordered by true on-sale dates, and waiting to be drawn.
      </p>
      <Link className="backlink meta" to="/">{'←'} Back to the doors</Link>
    </section>
  );
}
