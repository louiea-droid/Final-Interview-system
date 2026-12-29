import { useMemo, useState } from 'react';

import NativeDialog from './NativeDialog';
import { useToast } from './ToastProvider';
import { firebaseClient } from '../lib/firebaseBackend';
import { parseStaffCsv, planImport } from '../lib/staff';

/* Import the Staff list from a spreadsheet saved as CSV: preview, then write. */
export default function StaffImportDialog({ staff, onClose }) {
  const showToast = useToast();
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState(null); // { rows, errors }
  /* planned against the live list, so after a partial failure a retry only
     writes what's still missing */
  const result = useMemo(() => parsed && { plan: planImport(staff, parsed.rows), errors: parsed.errors }, [parsed, staff]);
  const [busy, setBusy] = useState(false);

  async function pick(file) {
    if (!file) return;
    setFileName(file.name);
    setParsed(parseStaffCsv(await file.text()));
  }

  async function runImport() {
    const { creates, updates } = result.plan;
    setBusy(true);
    const created_at = new Date().toISOString();
    const results = await Promise.all([
      creates.length
        ? firebaseClient.from('staff').insert(creates.map((row) => ({ ...row, photo_url: null, photo_crop: null, created_at })))
        : { error: null },
      ...updates.map(({ id, patch }) => firebaseClient.from('staff').update(patch).eq('id', id)),
    ]);
    setBusy(false);
    const failed = results.find((r) => r.error);
    if (failed) {
      showToast.error(`Import didn't finish: ${failed.error.message}`);
      return;
    }
    showToast.success(`${creates.length} added, ${updates.length} updated.`);
    onClose();
  }

  const nothing = result && !result.plan.creates.length && !result.plan.updates.length;

  return (
    <NativeDialog title="Import staff spreadsheet" onClose={onClose}>
      <p className="vb-properties-hint">
        Save your spreadsheet as CSV. Columns: name, department, birthday, start date. People already listed are
        matched by name and updated; empty cells never erase anything.
      </p>
      <label className="secondary-button staff-import-pick">
        {fileName || 'Choose CSV file'}
        <input type="file" accept=".csv,text/csv" hidden onChange={(e) => pick(e.target.files?.[0])} />
      </label>

      {result && (
        <div className="staff-import-summary" aria-live="polite">
          <p>
            <strong>{result.plan.creates.length}</strong> new · <strong>{result.plan.updates.length}</strong> updated
            {result.errors.length > 0 && <> · <strong>{result.errors.length}</strong> to check</>}
          </p>
          {result.errors.length > 0 && (
            <ul className="staff-import-errors">
              {result.errors.map((item) => (
                <li key={item.line}>Line {item.line}: {item.reason}</li>
              ))}
            </ul>
          )}
          {nothing && <p>Nothing to change.</p>}
        </div>
      )}

      <div className="confirmation-actions">
        <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
        <button type="button" className="primary-button" disabled={!result || nothing || busy} onClick={runImport}>
          {busy ? 'Importing…' : 'Import'}
        </button>
      </div>
    </NativeDialog>
  );
}
