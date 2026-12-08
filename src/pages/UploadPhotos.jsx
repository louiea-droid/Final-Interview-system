import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, ImagePlus, X } from 'lucide-react';

import DateField from '../components/DateField';
import {
  MAX_PHOTOS,
  PHOTO_TYPES,
  canSend,
  cardFromFile,
  cardProblem,
  checkSelection,
  isLinkCode,
  markUploaded,
  remainingAfterFailure,
  stageAfterSendError,
} from '../lib/uploadSubmissions';
import { isLinkActive, sendSubmission } from '../lib/firebase/uploads';

const PROBLEM_TEXT = {
  'name-missing': 'Type the full name',
  'name-long': 'Name is too long',
  'course-long': 'Course is too long',
};

/*
 * The public page behind the shared link / QR code: pick the interview date
 * once, choose photos, check each card's name and course (read from the
 * file name), send. Everything lands in the Records inbox, never on the board.
 */
export default function UploadPhotos() {
  const { code } = useParams();
  const [stage, setStage] = useState('checking'); // checking | offline | inactive | form | sending | done
  const [checkTry, setCheckTry] = useState(0);
  /* the link closed during a send: how many photos got through first */
  const [closedMidSend, setClosedMidSend] = useState(null);
  const [date, setDate] = useState('');
  const [cards, setCards] = useState([]);
  const [notice, setNotice] = useState('');
  const [progress, setProgress] = useState({ sent: 0, total: 0 });
  const [sentCount, setSentCount] = useState(0);
  const [dragging, setDragging] = useState(false);
  const thumbs = useRef(new Map());

  useEffect(() => {
    document.title = 'Send candidate photos';
    if (!isLinkCode(code)) {
      setStage('inactive');
      return;
    }
    let live = true;
    setStage('checking');
    isLinkActive(code)
      .then((active) => live && setStage(active ? 'form' : 'inactive'))
      // couldn't reach the server (bad signal): offer a retry, not "link closed"
      .catch(() => live && setStage('offline'));
    return () => {
      live = false;
    };
  }, [code, checkTry]);

  // revoke every thumbnail URL when the page goes away
  useEffect(() => {
    const urls = thumbs.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function thumbFor(card) {
    if (!thumbs.current.has(card.localId)) thumbs.current.set(card.localId, URL.createObjectURL(card.file));
    return thumbs.current.get(card.localId);
  }

  function dropThumbs(ids) {
    for (const id of ids) {
      const url = thumbs.current.get(id);
      if (url) URL.revokeObjectURL(url);
      thumbs.current.delete(id);
    }
  }

  function addFiles(files) {
    const { accepted, rejected } = checkSelection(files, cards.length);
    setCards((current) => [...current, ...accepted.map(cardFromFile)]);
    const wrongType = rejected.filter((entry) => entry.reason === 'type').length;
    const overLimit = rejected.filter((entry) => entry.reason === 'limit').length;
    setNotice(
      [
        wrongType && `${wrongType} file${wrongType > 1 ? 's' : ''} skipped: only PNG, JPG or WEBP photos.`,
        overLimit && `${overLimit} skipped: up to ${MAX_PHOTOS} photos per send.`,
      ]
        .filter(Boolean)
        .join(' ')
    );
  }

  function updateCard(localId, field, value) {
    setCards((current) => current.map((card) => (card.localId === localId ? { ...card, [field]: value } : card)));
  }

  function removeCard(localId) {
    dropThumbs([localId]);
    setCards((current) => current.filter((card) => card.localId !== localId));
  }

  async function send(event) {
    event.preventDefault();
    if (!canSend(cards, date) || stage === 'sending') return;
    setStage('sending');
    setNotice('');
    const sent = new Set();
    setProgress({ sent: 0, total: cards.length });
    try {
      // ponytail: one at a time keeps phones on weak signal responsive; parallel if sends feel slow
      for (const card of cards) {
        await sendSubmission(code, card, date, (upload) =>
          setCards((current) => markUploaded(current, card.localId, upload))
        );
        sent.add(card.localId);
        setProgress({ sent: sent.size, total: cards.length });
      }
      dropThumbs([...sent]);
      setSentCount(sent.size);
      setCards([]);
      setStage('done');
    } catch (error) {
      dropThumbs([...sent]);
      setCards((current) => remainingAfterFailure(current, sent));
      const next = await stageAfterSendError(error, () => isLinkActive(code));
      setNotice(`${sent.size} sent, ${cards.length - sent.size} not sent. Check your connection and try again.`);
      if (next === 'inactive') setClosedMidSend({ sent: sent.size, total: cards.length });
      setStage(next);
    }
  }

  if (stage === 'checking') {
    return (
      <UploadShell>
        <p className="upload-page-lede" role="status">Opening the upload page…</p>
      </UploadShell>
    );
  }

  if (stage === 'offline') {
    return (
      <UploadShell>
        <section className="upload-sheet upload-sheet-message">
          <h1 className="upload-page-title">Can't reach the server</h1>
          <p className="upload-page-lede">Check your signal or Wi-Fi, then try again.</p>
          <button type="button" className="upload-page-send" onClick={() => setCheckTry((n) => n + 1)}>
            Try again
          </button>
        </section>
      </UploadShell>
    );
  }

  if (stage === 'inactive') {
    return (
      <UploadShell>
        <section className="upload-sheet upload-sheet-message">
          <h1 className="upload-page-title">This link is closed</h1>
          <p className="upload-page-lede">This upload link isn't active. Ask the organiser for a new one.</p>
          {closedMidSend && (
            <p className="upload-page-lede">
              {closedMidSend.sent} of {closedMidSend.total} photo{closedMidSend.total > 1 ? 's were' : ' was'} sent
              before it closed. Send the other {closedMidSend.total - closedMidSend.sent} through the new link.
            </p>
          )}
        </section>
      </UploadShell>
    );
  }

  if (stage === 'done') {
    return (
      <UploadShell>
        <section className="upload-sheet upload-page-done" role="status">
          <CheckCircle2 className="upload-page-done-icon" size={40} strokeWidth={1.5} aria-hidden="true" />
          <h1 className="upload-page-title">Thanks, received.</h1>
          <p className="upload-page-lede">
            {sentCount} photo{sentCount > 1 ? 's' : ''} sent for {longDate(date)}. The organiser will check
            {sentCount > 1 ? ' them' : ' it'} before the board is updated.
          </p>
          <button type="button" className="upload-page-send" onClick={() => setStage('form')}>
            Send more photos
          </button>
        </section>
      </UploadShell>
    );
  }

  const sending = stage === 'sending';
  /* what still stands between the uploader and Send */
  const sendHint = !date
    ? 'Pick the interview date first.'
    : !cards.length
      ? 'Choose at least one photo.'
      : cards.some(cardProblem)
        ? 'Type the names marked above.'
        : '';

  return (
    <UploadShell>
      <h1 className="upload-page-title">Send candidate photos</h1>
      <p className="upload-page-lede">
        For the final interview board. The organiser checks every photo before it goes up.
      </p>

      <form className="upload-sheet upload-page-form" onSubmit={send}>
        <div className="upload-step">
          <label className="upload-step-title" htmlFor="upload-date">
            <span className="upload-step-number" aria-hidden="true">1</span>
            Interview date
          </label>
          <DateField id="upload-date" value={date} onChange={setDate} disabled={sending} />
        </div>

        <div className="upload-step">
          <p className="upload-step-title">
            <span className="upload-step-number" aria-hidden="true">2</span>
            Photos
          </p>
          <p className="upload-tip">
            Name each file like <span className="upload-tip-file">JOHN JUAN P.&nbsp;&nbsp;BS NURSING.jpg</span> and the
            name and course fill in by themselves.
          </p>

        <label
          className={`upload-page-drop${dragging ? ' is-dragging' : ''}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (!sending) addFiles(event.dataTransfer.files);
          }}
        >
          <ImagePlus size={24} strokeWidth={1.5} aria-hidden="true" />
          <span>{cards.length ? 'Add more photos' : 'Choose photos'}</span>
          <small>PNG, JPG or WEBP, up to {MAX_PHOTOS} at a time</small>
          <input
            type="file"
            multiple
            accept={PHOTO_TYPES.join(',')}
            disabled={sending}
            onChange={(event) => {
              addFiles(event.target.files);
              event.target.value = '';
            }}
          />
        </label>

        {notice && (
          <p className="upload-page-notice" role="alert">
            {notice}
          </p>
        )}

        <ul className="upload-page-cards">
          {cards.map((card, index) => {
            const problem = cardProblem(card);
            return (
              <li key={card.localId} className={`upload-card${problem ? ' has-problem' : ''}`}>
                <img src={thumbFor(card)} alt="" className="upload-card-thumb" />
                <div className="upload-card-fields">
                  <input
                    aria-label={`Full name for photo ${index + 1}`}
                    placeholder="Full name"
                    value={card.name}
                    maxLength={160}
                    disabled={sending}
                    onChange={(event) => updateCard(card.localId, 'name', event.target.value)}
                  />
                  <input
                    aria-label={`Course for photo ${index + 1}`}
                    placeholder="Course"
                    value={card.course}
                    maxLength={200}
                    disabled={sending}
                    onChange={(event) => updateCard(card.localId, 'course', event.target.value)}
                  />
                  {problem && <span className="upload-card-problem">{PROBLEM_TEXT[problem]}</span>}
                </div>
                <button
                  type="button"
                  className="upload-card-remove"
                  aria-label={`Remove photo ${index + 1}`}
                  disabled={sending}
                  onClick={() => removeCard(card.localId)}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
        </div>

        {sending && (
          <div className="upload-page-progress" role="status">
            <span>
              Sending {Math.min(progress.sent + 1, progress.total)} of {progress.total}…
            </span>
            <div className="upload-page-bar">
              <div style={{ width: `${(progress.sent / Math.max(progress.total, 1)) * 100}%` }} />
            </div>
          </div>
        )}

        <button type="submit" className="upload-page-send" disabled={!canSend(cards, date) || sending}>
          {cards.length ? `Send ${cards.length} photo${cards.length > 1 ? 's' : ''}` : 'Send photos'}
        </button>
        {!sending && sendHint && <p className="upload-send-hint">{sendHint}</p>}
      </form>
    </UploadShell>
  );
}

function UploadShell({ children }) {
  return (
    <main className="upload-page">
      <div className="upload-page-column">
        <img className="upload-page-logo" src="/visual/logo.png" alt="Hyacinth Holdings, Inc." width={640} height={172} />
        {children}
      </div>
    </main>
  );
}

function longDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}
