import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';

import { loadDraftLayout, restoreDraftLayout } from '../lib/boardLayout';
import { BOARDS, BOARD_LABELS, normalizeBoard } from '../lib/boards';
import { candidatesCsv, fileDate, layoutFile, readLayoutFile } from '../lib/backups';
import { firebaseClient } from '../lib/firebaseBackend';
import { useToast } from './ToastProvider';

function download(text, name, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  URL.revokeObjectURL(url);
}

/* Settings > Backups: a CSV of every candidate, and each board's layout as a
   file that can be put back into the draft later. */
export default function BackupsPanel() {
  const showToast = useToast();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);

  async function exportCandidates() {
    setBusy(true);
    const { data, error } = await firebaseClient.from('candidates').select('*');
    setBusy(false);
    if (error) return showToast.error(error.message);
    download(candidatesCsv(data ?? []), `candidates-${fileDate()}.csv`, 'text/csv;charset=utf-8');
  }

  async function downloadLayout(board) {
    try {
      const name = board === 'candidates' ? 'candidate-board' : `${board}-board`;
      download(layoutFile(await loadDraftLayout(board), board), `${name}-${fileDate()}.json`, 'application/json');
    } catch {
      showToast.error('Could not load that board layout.');
    }
  }

  async function restore(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const { board: saved, layout } = readLayoutFile(await file.text());
      const board = normalizeBoard(saved);
      if (!window.confirm(`Replace the ${BOARD_LABELS[board]} draft with "${file.name}"? The live board doesn't change until you Publish.`)) return;
      await restoreDraftLayout(layout, board);
      showToast.success(`Restored into the ${BOARD_LABELS[board]} draft. Open Visual Board to check it, then Publish.`);
    } catch (error) {
      showToast.error(error?.code === 'permission-denied' ? 'Could not save the draft - check that you are signed in as an admin.' : error.message);
    }
  }

  return (
    <>
      <div className="settings-option">
        <span>
          <strong>Candidates</strong>
          <small>Every candidate as a spreadsheet file (CSV): name, course, dates, status, department and photo link.</small>
        </span>
        <button type="button" className="secondary-button" onClick={exportCandidates} disabled={busy}>
          <Download size={13} />
          {busy ? 'Preparing...' : 'Export CSV'}
        </button>
      </div>

      <div className="settings-option">
        <span>
          <strong>Board layouts</strong>
          <small>
            Download a board&apos;s current draft as a file. Restoring a file puts it into that board&apos;s draft,
            not on the TV. Close the Visual Board editor in other tabs first, or it may save over the restore.
          </small>
        </span>
        <span className="backups-actions">
          {BOARDS.map((board) => (
            <button key={board} type="button" className="secondary-button" onClick={() => downloadLayout(board)}>
              <Download size={13} />
              {BOARD_LABELS[board]}
            </button>
          ))}
          <button type="button" className="secondary-button" onClick={() => fileRef.current?.click()}>
            <Upload size={13} />
            Restore from file
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={restore} />
        </span>
      </div>
    </>
  );
}
