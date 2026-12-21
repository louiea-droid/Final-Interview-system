import { useEffect, useRef, useState } from 'react';
import { firebaseClient } from '../lib/firebaseBackend';
import { hirePatch, isHired, unhirePatch } from '../lib/hiring';
import { staffFor, staffSyncAction } from '../lib/staff';
import { useToast } from './ToastProvider';

/* Keeps each saved hire's Staff entry in step (staffSyncAction). Returns the first error, or null. */
async function syncStaff(items, patches) {
  if (!items.length) return null;
  let staff;
  try {
    staff = (await firebaseClient.from('staff').select()).data;
  } catch (error) {
    return error;
  }
  const writes = items.map((item) => {
    const linked = staffFor(item, staff);
    const action = staffSyncAction({ ...item, ...patches.get(item.id) }, patches.get(item.id), linked);
    if (!action) return { error: null };
    if (action.type === 'insert')
      return firebaseClient.from('staff').insert({ ...action.values, created_at: new Date().toISOString() });
    if (action.type === 'update') return firebaseClient.from('staff').update(action.values).eq('id', action.id);
    return firebaseClient.from('staff').delete().eq('id', action.id);
  });
  return (await Promise.all(writes)).find((result) => result.error)?.error ?? null;
}

/*
 * Mark / edit / undo a hire, for one `candidate` or several `candidates`
 * (the Interviews bulk bar). Each person gets their own patch, so each keeps
 * their own status_before_hire. Writes them itself, then calls
 * onSaved(Map of id -> patch) and onClose().
 */
export default function HireDialog({ candidate, candidates, suggestions = [], onSaved, onClose }) {
  const showToast = useToast();
  const dialogRef = useRef(null);
  const list = candidates ?? [candidate];
  const single = list.length === 1 ? list[0] : null;
  const hired = single ? isHired(single) : false;
  const [startDate, setStartDate] = useState(single?.start_date ?? '');
  const [department, setDepartment] = useState(single?.department ?? '');
  const [busy, setBusy] = useState(false);
  const patch = hirePatch(list[0], { startDate, department });

  useEffect(() => dialogRef.current?.focus(), []);

  async function write(patchFor, message) {
    setBusy(true);
    const patches = new Map(list.map((item) => [item.id, patchFor(item)]));
    const results = await Promise.all(
      [...patches].map(([id, next]) => firebaseClient.from('candidates').update(next).eq('id', id))
    );
    const savedItems = list.filter((_, index) => !results[index].error);
    const staffError = await syncStaff(savedItems, patches);
    setBusy(false);
    if (staffError) showToast.error(`Hired, but the Birthdays list couldn't be updated: ${staffError.message}`);
    const failures = results.filter((result) => result.error);
    if (failures.length) {
      // the ones that did save still update the list, so it doesn't show stale statuses
      const ids = [...patches.keys()];
      const saved = new Map([...patches].filter((_, index) => !results[index].error));
      if (saved.size) onSaved(saved);
      showToast.error(
        ids.length > 1
          ? `${failures.length} of ${ids.length} couldn't be saved: ${failures[0].error.message}`
          : failures[0].error.message
      );
      // the disabled buttons dropped focus to the page; bring it back so Esc and Tab work
      dialogRef.current?.focus();
      return;
    }
    showToast.success(message);
    onSaved(patches);
    onClose();
  }

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (!busy) onClose();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...dialogRef.current.querySelectorAll('button, input, select, textarea')].filter(
      (element) => !element.disabled && element.offsetParent !== null
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialogRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="confirmation-overlay" role="presentation">
      <form
        className="confirmation-popup hire-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hire-dialog-title"
        ref={dialogRef}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        onSubmit={(event) => {
          event.preventDefault();
          if (patch && !busy) write((item) => hirePatch(item, { startDate, department }), hired ? 'Hire updated.' : list.length > 1 ? `${list.length} people marked as hired.` : 'Marked as hired.');
        }}
      >
        <h2 id="hire-dialog-title">{hired ? 'Edit hire' : 'Mark as hired'}: {single ? single.name : `${list.length} people`}</h2>

        <div className="record-edit-field">
          <label className="form-label" htmlFor="hire-start-date">Start date</label>
          <input
            id="hire-start-date"
            type="date"
            className="form-input"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </div>

        <div className="record-edit-field">
          <label className="form-label" htmlFor="hire-department">Department</label>
          <select
            id="hire-department"
            className="form-input"
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
          >
            <option value="" disabled>
              Pick a department
            </option>
            {/* a saved department no longer in the list stays pickable */}
            {[...new Set([...suggestions, ...(department ? [department] : [])])].map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="confirmation-actions">
          {hired && (
            <button
              type="button"
              className="confirm-delete-button"
              disabled={busy}
              onClick={() => write(unhirePatch, 'Hire undone.')}
            >
              Undo hire
            </button>
          )}
          <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="primary-button" disabled={!patch || busy}>
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
