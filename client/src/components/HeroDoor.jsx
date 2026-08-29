import { useState } from 'react';
import { Link } from 'react-router-dom';
import { shortDate } from '../hooks/useEra.js';

// Big display monogram for each stylized door (the FF door is simply "4").
const MONOGRAMS = {
  spiderman: 'SM', ff: '4', ironman: 'IM', thor: 'T', hulk: 'H', cap: 'CA',
  avengers: 'A', blackwidow: 'BW', hawkeye: 'HW', xmen: 'X', daredevil: 'DD',
  drstrange: 'DS', guardians: '?',
};

// One hero door. `issue` is the lane's door issue from era1.json (null for the
// locked Guardians door). If Kaimi has hand-collected an official Marvel cover
// URL (issue.cover_url), it renders hotlinked; otherwise the stylized paste-up
// stand-in does the job.
export default function HeroDoor({ lane, issue }) {
  const locked = lane.locked;
  const num = issue ? issue.number : null;
  const series = issue ? issue.series : 'Classified';
  const date = issue ? shortDate(issue.cover_date) : '';
  // If a hotlinked official cover ever 404s or gets blocked, fall back to the
  // stylized stand-in instead of showing a broken image.
  const [imgFailed, setImgFailed] = useState(false);

  const cover = (
    <div className="hcover" style={{ '--hc': lane.color }}>
      {issue && issue.cover_url && !imgFailed ? (
        <img
          src={issue.cover_url}
          alt={`${issue.display} cover. Cover art copyright Marvel Characters, Inc.`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <>
          <div className="corner" aria-hidden="true"><b>{locked ? '?' : num}</b><span>10&cent;</span></div>
          <div className="slogo disp" aria-hidden="true">{series}</div>
          {!locked && <div className="seal" aria-hidden="true">a-ok</div>}
          <div className="monogram disp" aria-hidden="true">{MONOGRAMS[lane.id] || '?'}</div>
          {locked ? (
            <div className="locknote">{lane.lockNote}</div>
          ) : (
            <>
              <div className="ph">paste-up stand-in &middot; official cover t/k</div>
              <div className="burst disp">{lane.doorNote ? 'The return!' : '1st app!'}</div>
            </>
          )}
          {!locked && issue && <div className="datestrip">{date}</div>}
        </>
      )}
    </div>
  );

  const plate = (
    <>
      <div className="nameplate disp">
        <span>{lane.name}</span>
        {lane.kind === 'team' && <span className="meta teamtag">Team</span>}
        <span className="chip" style={{ '--hc': lane.color }} aria-hidden="true" />
      </div>
      <div className="meta hmeta">
        {locked
          ? 'Door not yet on the map'
          : `Door: ${issue ? issue.display : lane.door} · ${date}${lane.doorNote ? ` · ${lane.doorNote}` : ''}`}
      </div>
    </>
  );

  if (locked) {
    return (
      <div className="hcard locked" aria-disabled="true">
        {cover}
        {plate}
      </div>
    );
  }
  return (
    <Link className="hcard" to={`/road/${lane.id}`} aria-label={`Open ${lane.name}'s lane on the road`}>
      {cover}
      {plate}
    </Link>
  );
}
