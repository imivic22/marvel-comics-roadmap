import { useState, useRef, useEffect, useCallback } from 'react';
import { makeBackup, parseBackup } from '../hooks/useProgress.js';

// The settings corner: export your reading progress as a JSON file, or import
// a backup (merge — importing never erases reads). No accounts by design;
// this file IS the cross-device story for v1.
export default function ProgressBackup({ read, importRefs, total }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const fileInput = useRef(null);
  const openBtn = useRef(null);

  const close = useCallback(() => {
    setOpen(false);
    setMsg('');
    if (openBtn.current) openBtn.current.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);

  function exportFile() {
    const blob = new Blob([makeBackup(read)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'road-to-616-progress.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setMsg(`Backup saved - ${read.size} issue${read.size === 1 ? '' : 's'} marked read.`);
  }

  function onFile(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!file) return;
    file
      .text()
      .then((text) => {
        const refs = parseBackup(text);
        const added = importRefs(refs);
        setMsg(added > 0 ? `Imported - ${added} new issue${added === 1 ? '' : 's'} marked read.` : 'Imported - nothing new (already up to date).');
      })
      .catch((err) => setMsg(err.message || 'Could not read that file.'));
  }

  return (
    <>
      <button ref={openBtn} className="meta backupbtn" onClick={() => setOpen(true)}>Backup</button>
      {open && (
        <div className="fbwrap" onClick={(e) => e.target.classList.contains('fbwrap') && close()}>
          <div className="fbcard" role="dialog" aria-modal="true" aria-labelledby="bktitle">
            <h2 className="disp" id="bktitle">Your progress</h2>
            <div className="meta">{read.size} of {total} marked read &middot; lives in this browser</div>
            <p style={{ fontSize: 14, margin: '12px 0' }}>
              No accounts here by design. Export a backup file to keep your progress safe or move it
              to another device; importing merges &mdash; it never erases what you have read.
            </p>
            <div className="fbrow">
              <button className="send meta" onClick={exportFile}>Export backup</button>
              <button className="cancel meta" onClick={() => fileInput.current && fileInput.current.click()}>Import backup</button>
              <button className="cancel meta" onClick={close}>Close</button>
            </div>
            <input ref={fileInput} type="file" accept="application/json,.json" onChange={onFile} className="hp" aria-label="Import a progress backup file" tabIndex={-1} />
            {msg && <div className="fbok meta">{msg}</div>}
          </div>
        </div>
      )}
    </>
  );
}
