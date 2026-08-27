import { memo } from 'react';
import { shortDate } from '../hooks/useEra.js';
import { useFeedback } from '../feedbackContext.js';

// Series shorthand stamped on stylized node covers.
const ABBR = {
  ff: 'FF', hulk: 'HULK', af: 'AF', asm: 'ASM', jim: 'JIM', tos: 'TOS',
  tta: 'TTA', st: 'ST', xmen: 'XM', avengers: 'AV', dd: 'DD', sgtfury: 'SF',
  ffann: 'FF-A', asmann: 'ASM-A', stann: 'ST-A', jimann: 'JIM-A', sfann: 'SF-A',
};
const TIER_CLASS = { essential: 't-e', worth_it: 't-w', completionist: 't-c' };

// Where-to-read: official Marvel link always (curated URL or an honest search
// fallback); Library/Buy only when a trade_title exists to search by — a bad
// prefilled search is worse than no chip. All legal sources, no affiliate tags.
function ReadLinks({ issue }) {
  const marvel = issue.marvel_url || `https://www.marvel.com/search?query=${encodeURIComponent(issue.display)}`;
  const trade = issue.trade_title;
  return (
    <div className="rlinks meta">
      <a href={marvel} target="_blank" rel="noopener noreferrer" title="Read on Marvel Unlimited (subscription required)">Unlimited</a>
      {trade && (
        <a href={`https://www.hoopladigital.com/search?q=${encodeURIComponent(trade)}`} target="_blank" rel="noopener noreferrer" title="Free with a library card">Library</a>
      )}
      {trade && (
        <a href={`https://bookshop.org/search?keywords=${encodeURIComponent(trade)}`} target="_blank" rel="noopener noreferrer" title={`Buy the collection: ${trade}`}>Buy</a>
      )}
    </div>
  );
}

// One issue on the road.
//   nodeColor       — the issue's own identity color (from its first lane)
//   activeLaneColor — the color of the lane being viewed (null on the full road)
//   inActiveLane    — whether this issue is on that lane
//   focused         — lane-focus mode (off-lane nodes dim but stay clickable)
// Memoized — only nodes whose state changes re-render on a read/focus flip.
function RoadNode({ issue, slot, nodeColor, activeLaneColor, inActiveLane, focused, isRead, isPin, onToggleRead }) {
  const openFeedback = useFeedback();
  const abbr = ABBR[issue.ref.split('#')[0]] || issue.series.slice(0, 2).toUpperCase();
  const laneActive = activeLaneColor !== null;
  const dimmed = laneActive && focused && !inActiveLane;
  const lanemark = laneActive && inActiveLane;

  const cls = [
    'node', TIER_CLASS[issue.tier] || 't-c', `p${slot % 4}`,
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

  return (
    <div className={cls} style={lanemark ? { '--lane': activeLaneColor } : undefined}>
      {issue.event && <div className="eburst" aria-hidden="true" />}
      <div
        className="ncover"
        style={{ '--nc': nodeColor }}
        role="button"
        tabIndex={0}
        aria-pressed={isRead}
        aria-label={`${issue.display}, mark read`}
        onClick={() => onToggleRead(issue.ref)}
        onKeyDown={key}
      >
        {issue.cover_url ? (
          <img src={issue.cover_url} alt="" loading="lazy" />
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
      {issue.blurb && <div className="nblurb">{issue.blurb}</div>}
      {issue.event && <div className="eflag meta">Event &middot; lanes converge</div>}
      <ReadLinks issue={issue} />
      <button className="flagbtn" onClick={() => openFeedback(issue.display)}>Report an error</button>
    </div>
  );
}

export default memo(RoadNode);
