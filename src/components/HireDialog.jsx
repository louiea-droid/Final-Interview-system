import { useEffect, useRef, useState } from 'react';
import { firebaseClient } from '../lib/firebaseBackend';
import { hirePatch, isHired, unhirePatch } from '../lib/hiring';
import { useToast } from './ToastProvider';

// Mark / edit / undo a hire. Writes the patch itself, then calls onSaved(patch) and onClose().
export default function HireDialog({ candidate, suggestions = [], onSaved, onClose }) {
  const showToast = useToast();
  const dialogRef = useRef(null);
  const hired = isHired(candidate);
  const [startDate, setStartDate] = useState(candidate.start_date ?? '');
  const [department, setDepartment] = useState(candidate.department ?? '');
  const [busy, setBusy] = useState(false);
  const patch = hirePatch(candidate, { startDate, department });

  useEffect(() => dialogRef.current?.focus(), []);

  async function write(next, message) {
    setBusy(true);
    const { error } = await firebaseClient.from('candidates').update(next).eq('id', candidate.id);
    setBusy(false);
    if (error) {
      showToast.error(error.message);
      // the disabled buttons dropped focus to the page; bring it back so Esc and Tab work
      dialogRef.current?.focus();
      return;
    }
    showToast.success(message);
    onSaved(next);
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
          if (patch && !busy) write(patch, hired ? 'Hire updated.' : 'Marked as hired.');
        }}
      >
        <h2 id="hire-dialog-title">{hired ? 'Edit hire' : 'Mark as hired'}: {candidate.name}</h2>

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
              onClick={() => write(unhirePatch(candidate), 'Hire undone.')}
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
