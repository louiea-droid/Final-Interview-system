import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Download, RefreshCw } from 'lucide-react';

import { makeNewLink, setLinkActive, subscribeCurrentLink, uploadLinkUrl } from '../lib/firebase/uploads';
import { useToast } from './ToastProvider';

/*
 * The photo upload link: on/off, the URL, its QR code, and "Make a new link".
 * Full on the Settings page; `compact` (the Records inbox's Share link) shows
 * just the QR, the URL and Copy.
 */
export default function UploadLinkPanel({ compact = false }) {
  const showToast = useToast();
  const [link, setLink] = useState(undefined); // undefined = loading, null = none yet
  const [qr, setQr] = useState('');
  const [busy, setBusy] = useState(false);
  const url = link ? uploadLinkUrl(link.code) : '';

  useEffect(
    () =>
      subscribeCurrentLink(setLink, () => {
        setLink(null);
        showToast.error('Could not load the upload link - check that you are signed in as an admin.');
      }),
    [showToast]
  );

  useEffect(() => {
    if (!url) return setQr('');
    let live = true;
    QRCode.toDataURL(url, { margin: 1, width: 240 }).then((data) => live && setQr(data));
    return () => {
      live = false;
    };
  }, [url]);

  async function run(action, failure) {
    setBusy(true);
    try {
      await action();
    } catch {
      showToast.error(failure);
    } finally {
      setBusy(false);
    }
  }

  function copy() {
    navigator.clipboard.writeText(url).then(
      () => showToast.success('Link copied'),
      () => showToast.error('Could not copy - select the link and copy it by hand.')
    );
  }

  function makeNew() {
    if (link && !window.confirm('Make a new link? The old link and QR will stop working.')) return;
    run(() => makeNewLink(link?.code ?? null), 'Could not make a new link.');
  }

  if (link === undefined) return <p className="upload-link-hint">Loading…</p>;

  if (!link) {
    return compact ? (
      <p className="upload-link-hint">No upload link yet. Create one in Settings.</p>
    ) : (
      <div className="upload-link">
        <p className="upload-link-hint">
          Make a link (and QR code) that candidates and staff open on their phone to send photos.
          Everything sent waits in the Interviews inbox until you add it.
        </p>
        <button type="button" className="primary-button upload-link-create" disabled={busy} onClick={makeNew}>
          Create upload link
        </button>
      </div>
    );
  }

  return (
    <div className={`upload-link${compact ? ' is-compact' : ''}`}>
      {!compact && (
        <label className="settings-option settings-option-check" htmlFor="upload-link-active">
          <input
            id="upload-link-active"
            type="checkbox"
            className="settings-checkbox"
            checked={link.active}
            disabled={busy}
            onChange={(event) =>
              run(() => setLinkActive(link.code, event.target.checked), 'Could not change the link.')
            }
          />
          <span>
            <strong>Accept photos through this link</strong>
            <small>Switch off to stop new uploads. The link and QR start working again when switched back on.</small>
          </span>
        </label>
      )}

      <div className="upload-link-body">
        <figure className={`upload-link-qr${link.active ? '' : ' is-off'}`}>
          {qr && <img src={qr} alt="QR code for the photo upload link" width={160} height={160} />}
          {!link.active && <figcaption>Link is off</figcaption>}
        </figure>

        <div className="upload-link-actions">
          <div className="upload-link-url">
            <input
              className="form-input"
              readOnly
              value={url}
              aria-label="Upload link"
              onFocus={(event) => event.target.select()}
            />
            <button type="button" className="secondary-button" onClick={copy}>
              <Copy size={13} aria-hidden="true" />
              Copy
            </button>
          </div>
          {!compact && (
            <div className="upload-link-buttons">
              <a className="secondary-button" href={qr || undefined} download="upload-qr.png" aria-disabled={!qr}>
                <Download size={13} aria-hidden="true" />
                Download QR
              </a>
              <button type="button" className="secondary-button" disabled={busy} onClick={makeNew}>
                <RefreshCw size={13} aria-hidden="true" />
                Make a new link
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
