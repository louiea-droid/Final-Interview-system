import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

import { saveDepartments, saveRename, useDepartments } from '../lib/departments';
import { subscribeCandidates } from '../lib/firebaseBackend';
import {
  addDepartment, departmentNameError, hiresIn, recolorDepartment, removeDepartment, renameDepartment,
} from '../lib/hiring';
import { useToast } from './ToastProvider';

const FILTER_FROM = 12;
const REFUSED = 'Could not save the departments - check that you are signed in as an admin.';

/*
 * Settings > Departments: the list the Hire dialog offers. A rename also moves
 * every hire in that department to the new name; removing one leaves existing
 * hires' department as it is (shown as a grey tag).
 */
export default function DepartmentsPanel() {
  const showToast = useToast();
  const [rows, setRows] = useState([]);
  const [newName, setNewName] = useState('');
  useEffect(() => subscribeCandidates(setRows), []);
  const list = useDepartments(rows);
  const [filter, setFilter] = useState('');
  const needle = list.length > FILTER_FROM ? filter.trim().toLowerCase() : '';
  const shown = needle ? list.filter((d) => d.name.toLowerCase().includes(needle)) : list;

  function rename(input, from) {
    const to = input.value.trim();
    if (to === from) return;
    const error = departmentNameError(list, to, from);
    if (error) {
      showToast.error(error);
      input.value = from;
      return;
    }
    const moved = hiresIn(rows, from).length;
    saveRename(renameDepartment(list, from, to), rows, from, to).then(
      () => showToast.success(moved ? `Renamed to ${to} - ${moved} hire${moved === 1 ? '' : 's'} updated.` : `Renamed to ${to}.`),
      () => {
        input.value = from;
        showToast.error(REFUSED);
      }
    );
  }

  function recolor(name, bg, fg) {
    saveDepartments(recolorDepartment(list, name, bg, fg)).catch(() => showToast.error(REFUSED));
  }

  function remove(name) {
    saveDepartments(removeDepartment(list, name)).then(
      () => showToast.success(`Removed ${name}.`),
      () => showToast.error(REFUSED)
    );
  }

  function add(event) {
    event.preventDefault();
    const error = departmentNameError(list, newName);
    if (error) return showToast.error(error);
    saveDepartments(addDepartment(list, newName)).then(
      () => setNewName(''),
      () => showToast.error(REFUSED)
    );
  }

  return (
    <>
      <p className="upload-link-hint">
        Click a name to rename it - people already hired in that department move to the new name.
        The two colour boxes set the tag&apos;s colour and its text colour. Removing a department keeps it
        on people already hired, as a grey tag.
      </p>

      {list.length > FILTER_FROM && (
        <input
          type="search"
          className="form-input department-filter"
          aria-label="Filter departments"
          placeholder={`Filter ${list.length} departments`}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
      )}

      <ul className="department-list">
        {shown.map((d) => (
          <DepartmentRow
            key={d.name}
            department={d}
            count={hiresIn(rows, d.name).length}
            onRename={rename}
            onRecolor={recolor}
            onRemove={remove}
          />
        ))}
        {!shown.length && <li className="upload-link-hint">No department matches "{filter}".</li>}
      </ul>

      <form className="department-add" onSubmit={add}>
        <input
          className="form-input"
          aria-label="New department name"
          placeholder="New department"
          maxLength={80}
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
        />
        <button type="submit" className="secondary-button" disabled={!newName.trim()}>
          <Plus size={13} />
          Add
        </button>
      </form>
    </>
  );
}

const GREY = ['#e5e5e5', '#171717'];

/* One department: the name box wears the tag's own colours, so it doubles as
   the preview. Dragging in a picker fires many changes, so the save waits
   until it has been still for 400 ms. */
function DepartmentRow({ department, count, onRename, onRecolor, onRemove }) {
  const saved = department.bg ? [department.bg, department.fg] : null;
  const [draft, setDraft] = useState(null);
  const shown = draft ?? saved ?? GREY;
  const latest = useRef(onRecolor);
  latest.current = onRecolor;

  useEffect(() => {
    if (!draft) return undefined;
    const id = window.setTimeout(() => {
      latest.current(department.name, draft[0], draft[1]);
      setDraft(null);
    }, 400);
    return () => window.clearTimeout(id);
  }, [draft, department.name]);

  const pick = (index) => (event) => {
    const next = [...shown];
    next[index] = event.target.value;
    setDraft(next);
  };

  return (
    <li className="department-list-row">
      <input
        className="form-input department-name"
        aria-label={`Department name: ${department.name}`}
        title={count ? `${count} hired` : undefined}
        style={draft || saved ? { background: shown[0], color: shown[1], borderColor: shown[0] } : undefined}
        defaultValue={department.name}
        maxLength={80}
        onBlur={(event) => onRename(event.target, department.name)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.target.blur();
          if (event.key === 'Escape') {
            event.target.value = department.name;
            event.target.blur();
          }
        }}
      />
      {count > 0 && <small className="department-count">{count}</small>}
      <input
        type="color"
        className="department-color"
        aria-label={`${department.name} tag colour`}
        title="Tag colour"
        value={shown[0]}
        onChange={pick(0)}
      />
      <input
        type="color"
        className="department-color"
        aria-label={`${department.name} text colour`}
        title="Text colour"
        value={shown[1]}
        onChange={pick(1)}
      />
      <button
        type="button"
        className="secondary-button department-remove"
        aria-label={`Remove ${department.name}`}
        title="Remove"
        onClick={() => onRemove(department.name)}
      >
        <Trash2 size={13} />
      </button>
    </li>
  );
}
