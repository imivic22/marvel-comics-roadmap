import { memo, useState } from 'react';
import { shortDate } from '../hooks/useEra.js';
import { useFeedback } from '../feedbackContext.js';

// Series shorthand stamped on stylized node covers.
const ABBR = {
  ff: 'FF', hulk: 'HULK', af: 'AF', asm: 'ASM', jim: 'JIM', tos: 'TOS',
  tta: 'TTA', st: 'ST', xmen: 'XM', avengers: 'AV', dd: 'DD', sgtfury: 'SF',
  ffann: 'FF-A', asmann: 'ASM-A', stann: 'ST-A', jimann: 'JIM-A', sfann: 'SF-A',
};
const TIER_CLASS = { essential: 't-e', worth_it: 't-w', completionist: 't-c' };

// Where-to-read, all legal sources, no affiliate tags. The Marvel chip renders
// ONLY with a curated deep link (marvel_url) — the old search fallback dumped
// readers on Marvel's homepage, which is worse than no chip. GCD renders
// always: the per-issue link-back is our CC BY-SA obligation, and it is the
// issue's real detail page. Library/Buy need a trade_title to search by.
function ReadLinks({ issue }) {
  const trade = issue.trade_title;
  return (
    <div className="rlinks meta">
      {issue.marvel_url && (
        <a href={issue.marvel_url} target="_blank" rel="noopener noreferrer" title="Read on Marvel Unlimited (subscription required)">Unlimited</a>
      )}
      {trade && (
        <a href={`https://www.hoopladigital.com/search?q=${encodeURIComponent(trade)}`} target="_blank" rel="noopener noreferrer" title="Free with a library card">Library</a>
      )}
      {trade && (
        <a href={`https://bookshop.org/search?keywords=${encodeURIComponent(trade)}`} target="_blank" rel="noopener noreferrer" title={`Buy the collection: ${trade}`}>Buy</a>
      )}
      <a href={issue.gcd_url} target="_blank" rel="noopener noreferrer" title="Issue details at the Grand Comics Database">GCD</a>
    </div>
  );
}

// Paste-up board ephemera — production leftovers scattered in the blank space
// beside some nodes. Deterministic per issue (same board every visit), CSS
// only, no Marvel material: registration marks, tape, halftone patches, and
// the production desk's stamps.
const STAMPS = ['PASTE-UP · ERA 1', 'PROCESS: 4-COLOR', 'APPROVED · THE DESK', 'ON SALE 10¢', 'FILE COPY'];
function Ephemera({ hash }) {
  if (hash % 3 !== 0) return null; // roughly every third node gets one
  const kind = ['dots', 'reg', 'tape', 'stamp'][hash % 4];
  const side = hash % 2 === 0 ? 'eph-l' : 'eph-r';
  const dy = 8 + (hash % 5) * 14;
  if (kind === 'stamp') {
    return <div className={`eph eph-stamp ${side}`} style={{ top: dy }} aria-hidden="true">{STAMPS[hash % STAMPS.length]}</div>;
  }
  return <div className={`eph eph-${kind} ${side}`} style={{ top: dy }} aria-hidden="true" />;
}

// One issue on the road.
//   nodeColor       — the issue's own identity color (from its first lane)
//   activeLaneColor — the color of the lane being viewed (null on the full road)
//   inActiveLane    — whether this issue is on that lane
//   viewMode        — 'only' (off-lane not rendered), 'dim', or 'full'
//   markPending/markCount/onMarkUpTo — the two-click catch-up marker
// Memoized — only nodes whose state changes re-render on a read/mode flip.
function RoadNode({ issue, slot, nodeColor, activeLaneColor, inActiveLane, viewMode, isRead, isPin, onToggleRead, markPending, markCount, onMarkUpTo }) {
  const openFeedback = useFeedback();
  const abbr = ABBR[issue.ref.split('#')[0]] || issue.series.slice(0, 2).toUpperCase();
  const laneActive = activeLaneColor !== null;
  const dimmed = laneActive && viewMode === 'dim' && !inActiveLane;
  const lanemark = laneActive && inActiveLane;
  // Paste-up jitter: covers sit a touch crooked, like they were glued down by
  // hand. Deterministic per issue; events stand straight (they earned it).
  let hash = 5381;
  for (let i = 0; i < issue.ref.length; i++) hash = ((hash << 5) + hash + issue.ref.charCodeAt(i)) | 0;
  hash = Math.abs(hash);
  const rot = issue.event ? 0 : ((hash % 9) - 4) * 0.6; // -2.4deg .. +2.4deg

  const cls = [
    'node', TIER_CLASS[issue.tier] || 't-c', `p${slot % 6}`,
    issue.event ? 'event' : '',
    dimmed ? 'dimmed' : '',
    lanemark ? 'lanemark' : '',
  ].filter(Boolean).join(' ');

  const key = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onToggleRead(issue.ref);
    }
  };
  // Dead official-cover URL -> stylized stand-in, never a broken image.
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={cls}
      data-tier={issue.tier}
      data-event={issue.event ? '1' : '0'}
      style={lanemark ? { '--lane': activeLaneColor } : undefined}
    >
      {issue.event && <div className="eburst" aria-hidden="true" />}
      <Ephemera hash={hash} />
      <div
        className="ncover"
        style={{ '--nc': nodeColor, transform: rot ? `rotate(${rot}deg)` : undefined }}
        role="button"
        tabIndex={0}
        aria-pressed={isRead}
        aria-label={`${issue.display}, mark read`}
        onClick={() => onToggleRead(issue.ref)}
        onKeyDown={key}
      >
        {issue.cover_url && !imgFailed ? (
          <img src={issue.cover_url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setImgFailed(true)} />
        ) : (
          <>
            <div className="corner" aria-hidden="true"><b>{issue.number}</b><span>10&cent;</span></div>
            <div className="slogo disp" aria-hidden="true">{issue.series}</div>
            <div className="abbr disp" aria-hidden="true">{abbr}</div>
          </>
        )}
        <div className="datestrip">{shortDate(issue.cover_date)}</div>
        {isRead && <div className="stamp disp">Read</div>}
        {isPin && <div className="pin disp">You are here</div>}
      </div>
      <div className="meta nmeta">{issue.display} &middot; {shortDate(issue.cover_date)}</div>
      {issue.credits && <div className="meta ncredits">{issue.credits}</div>}
      {issue.debuts && issue.debuts.length > 0 && (
        <div className="debuts">
          {issue.debuts.map((d) => (
            <span key={d} className="debut meta">1st: {d}</span>
          ))}
        </div>
      )}
      {issue.blurb && <div className="nblurb">{issue.blurb}</div>}
      {issue.event && <div className="eflag meta">Event &middot; lanes converge</div>}
      <ReadLinks issue={issue} />
      <div className="nodeacts">
        {!isRead && (
          <button className={`markbtn ${markPending ? 'arm' : ''}`} onClick={onMarkUpTo}>
            {markPending ? `Confirm - stamp ${markCount} read` : 'Mark road read to here'}
          </button>
        )}
        <button className="flagbtn" onClick={() => openFeedback(issue.display)}>Report an error</button>
      </div>
    </div>
  );
}

export default memo(RoadNode);
