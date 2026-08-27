import { useState, useRef, useEffect, useCallback } from 'react';
import { postFeedback, getFeedbackToken } from '../api/client.js';

// Maps the friendly dropdown labels to the server's category enum.
const CATEGORIES = [
  { value: 'data', label: 'Wrong data (date, title, order)' },
  { value: 'tier', label: 'Tier call I disagree with' },
  { value: 'link', label: 'Broken link or image' },
  { value: 'other', label: 'Something else' },
];

// The desk: a bar that opens the report modal. Per-issue flag buttons (Stage 4)
// call open(issueRef) to prefill. Exposed via a render-prop-free simple API:
// parent holds open state through the exported hook if needed later; for now
// the bar owns it.
export default function FeedbackDesk({ prefillRef = '', onConsumedPrefill }) {
  const [open, setOpen] = useState(false);
  const [issueRef, setIssueRef] = useState('');
  const [category, setCategory] = useState('data');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // honeypot — humans never see it
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const firstField = useRef(null);
  const openBtn = useRef(null);
  // Time-trap token: fetched at modal open, so by the time a human has typed a
  // message it is comfortably past the server's 3-second minimum age.
  const token = useRef(null);
  useEffect(() => {
    if (open && !token.current) {
      getFeedbackToken().then((t) => { token.current = t; }).catch(() => {});
    }
  }, [open]);

  // A prefill arriving from a flag button opens the modal.
  useEffect(() => {
    if (prefillRef) {
      setIssueRef(prefillRef);
      setOpen(true);
      if (onConsumedPrefill) onConsumedPrefill();
    }
  }, [prefillRef, onConsumedPrefill]);

  const close = useCallback(() => {
    setOpen(false);
    setSent(false);
    setError('');
    setMessage('');
    if (openBtn.current) openBtn.current.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    if (firstField.current) firstField.current.focus();
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);

  async function send(e) {
    e.preventDefault();
    setError('');
    if (!message.trim()) {
      setError('Tell the desk what you spotted first.');
      return;
    }
    try {
      if (!token.current) {
        // Token fetch failed at open (flaky network) — grab one now; typing
        // time already covered the trap for real users in almost all cases.
        token.current = await getFeedbackToken().catch(() => null);
      }
      await postFeedback({ issue_ref: issueRef.trim(), category, message: message.trim(), website, t: token.current });
      setSent(true);
      setTimeout(close, 1800);
    } catch {
      setError('Could not reach the desk - check your connection and try again.');
    }
  }

  return (
    <>
      <div className="fbbar">
        <span className="disp">Feedback desk</span>
        <span className="meta">Wrong date? Bad tier call? Broken link? Tell the desk.</span>
        <button ref={openBtn} className="meta" onClick={() => setOpen(true)}>
          Report something {'→'}
        </button>
      </div>

      {open && (
        <div className="fbwrap" onClick={(e) => e.target.classList.contains('fbwrap') && close()}>
          <div className="fbcard" role="dialog" aria-modal="true" aria-labelledby="fbtitle">
            <h2 className="disp" id="fbtitle">Report to the desk</h2>
            <div className="meta">Human-checked before anything changes</div>
            {sent ? (
              <div className="fbok meta">Queued for review - thanks.</div>
            ) : (
              <form onSubmit={send}>
                <label className="meta" htmlFor="fbissue">Issue (if any)</label>
                <input ref={firstField} type="text" id="fbissue" maxLength={80} placeholder="e.g. Fantastic Four #1" value={issueRef} onChange={(e) => setIssueRef(e.target.value)} />
                <label className="meta" htmlFor="fbtype">What kind of problem?</label>
                <select id="fbtype" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
                <label className="meta" htmlFor="fbmsg">What did you spot?</label>
                <textarea id="fbmsg" maxLength={1000} placeholder="Keep it short - the desk reads everything." value={message} onChange={(e) => setMessage(e.target.value)} />
                {/* Honeypot: hidden from humans, tempting to bots. */}
                <div className="hp" aria-hidden="true">
                  <label htmlFor="fbwebsite">Website</label>
                  <input type="text" id="fbwebsite" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
                </div>
                {error && <div className="meta" style={{ color: 'var(--red)', marginTop: 8 }}>{error}</div>}
                <div className="fbrow">
                  <button type="submit" className="send meta">Send to the desk</button>
                  <button type="button" className="cancel meta" onClick={close}>Cancel</button>
                </div>
                <div className="meta fbnote">Nothing posts publicly. No account needed.</div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
