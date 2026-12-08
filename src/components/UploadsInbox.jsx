import { useEffect, useState } from 'react';
import { getDownloadURL, ref } from 'firebase/storage';
import { QrCode, Trash2, UserPlus, X } from 'lucide-react';

import { storage } from '../lib/firebase/storage';
import { removeSubmission } from '../lib/firebase/uploads';
import UploadLinkPanel from './UploadLinkPanel';
import { useToast } from './ToastProvider';

/*
 * Records' "New uploads" inbox: photos sent through the public upload link.
 * Nothing here touches the board - "Add to form" hands the chosen uploads to
 * the Add candidates form, and they leave the inbox once that form is saved.
 */
export default function UploadsInbox({ submissions, adding, onAddToForm, onClose }) {
  const showToast = useToast();
  const [selected, setSelected] = useState(() => new Set());
  const [sharing, setSharing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // drop selections whose upload has gone (deleted, or added from another tab)
  const ids = submissions.map((entry) => entry.id);
  const chosen = submissions.filter((entry) => selected.has(entry.id));
  const allChosen = submissions.length > 0 && chosen.length === submissions.length;

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function toggle(id) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function deleteChosen() {
    if (!window.confirm(`Delete ${chosen.length} upload${chosen.length > 1 ? 's' : ''}? This can't be undone.`)) return;
    setDeleting(true);
    const results = await Promise.allSettled(chosen.map(removeSubmission));
    setDeleting(false);
    setSelected(new Set());
    const failed = results.filter((result) => result.status === 'rejected').length;
    if (failed) showToast.error(`${failed} upload${failed > 1 ? 's' : ''} couldn't be deleted.`);
    else showToast.success('Deleted.');
  }

  return (
    <div className="confirmation-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="candidate-edit-popup uploads-inbox" role="dialog" aria-modal="true" aria-labelledby="uploads-inbox-title">
        <div className="modal-heading-row">
          <div>
            <h2 id="uploads-inbox-title">New uploads</h2>
            <p className="modal-subtitle">Photos sent through the upload link. Nothing here is on the board yet.</p>
          </div>
          <button type="button" className="modal-close-button" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="uploads-inbox-toolbar">
          <label className="uploads-inbox-all">
            <input
              type="checkbox"
              checked={allChosen}
              disabled={!submissions.length}
              onChange={() => setSelected(allChosen ? new Set() : new Set(ids))}
            />
            Select all
          </label>
          <button
            type="button"
            className={`secondary-button${sharing ? ' is-active' : ''}`}
            aria-expanded={sharing}
            onClick={() => setSharing((open) => !open)}
          >
            <QrCode size={13} aria-hidden="true" />
            Share link
          </button>
        </div>

        {sharing && (
          <div className="uploads-inbox-share">
            <UploadLinkPanel compact />
          </div>
        )}

        {submissions.length === 0 ? (
          <p className="uploads-inbox-empty">No uploads waiting. Share the link to collect photos.</p>
        ) : (
          <ul className="uploads-inbox-list">
            {submissions.map((entry) => (
              <li key={entry.id}>
                <label className={`uploads-inbox-row${selected.has(entry.id) ? ' is-selected' : ''}`}>
                  <input type="checkbox" checked={selected.has(entry.id)} onChange={() => toggle(entry.id)} />
                  <SubmissionThumb path={entry.photo_path} />
                  <span className="uploads-inbox-text">
                    <strong>{entry.name}</strong>
                    <small>{entry.course || 'No course'}</small>
                    <small>
                      Interview {entry.interview_date}
                      {entry.created_at?.toDate && ` · sent ${entry.created_at.toDate().toLocaleString()}`}
                    </small>
                  </span>
                  {entry.added && <span className="uploads-inbox-tag">Already added</span>}
                </label>
              </li>
            ))}
          </ul>
        )}

        <div className="uploads-inbox-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={!chosen.length || deleting || adding}
            onClick={deleteChosen}
          >
            <Trash2 size={13} aria-hidden="true" />
            Delete
          </button>
          <button
            type="button"
            className="primary-button"
            disabled={!chosen.length || deleting || adding}
            onClick={() => onAddToForm(chosen)}
          >
            <UserPlus size={13} aria-hidden="true" />
            {adding ? 'Loading photos…' : `Add to form${chosen.length ? ` (${chosen.length})` : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
}

/* A signed download URL in an <img> - showing a photo doesn't need the bucket's CORS. */
function SubmissionThumb({ path }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let live = true;
    getDownloadURL(ref(storage, path)).then((next) => live && setUrl(next), () => {});
    return () => {
      live = false;
    };
  }, [path]);
  return url ? <img src={url} alt="" className="uploads-inbox-thumb" /> : <span className="uploads-inbox-thumb" />;
}
