import { useEffect, useMemo, useState } from 'react';
import { Cake, FileUp, Plus, UserRound, Users } from 'lucide-react';

import CandidatePhoto from '../components/CandidatePhoto';
import NativeDialog from '../components/NativeDialog';
import PhotoCropModal from '../components/PhotoCropModal';
import SkeletonRows from '../components/SkeletonRows';
import StaffImportDialog from '../components/StaffImportDialog';
import { useToast } from '../components/ToastProvider';
import { useDepartments } from '../lib/departments';
import { firebaseClient, restoreRows, subscribeCandidates, subscribeStaff, uploadImage } from '../lib/firebaseBackend';
import { departmentColor } from '../lib/hiring';
import { withStartDates } from '../lib/bulletin';
import { hiresToBackfill, nameKey, staffFor, staffSyncAction } from '../lib/staff';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function formatBirthday(birthday) {
  if (!birthday) return '—';
  const [month, day] = birthday.split('-').map(Number);
  return `${MONTH_NAMES[month - 1]} ${day}`;
}

/* "2024-03-05" -> "Mar 5, 2024" */
const formatStartDate = (date) => `${formatBirthday(date.slice(5))}, ${date.slice(0, 4)}`;

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'nobirthday', label: 'No birthday yet' },
  { id: 'archived', label: 'Archived' },
];

export default function AdminStaff() {
  const showToast = useToast();
  const [rawStaff, setStaff] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(null); // a staff row, or {} for a new person
  const [importing, setImporting] = useState(false);
  const [backfilling, setBackfilling] = useState(false);

  useEffect(
    () =>
      subscribeStaff((rows) => {
        setStaff(rows);
        setLoaded(true);
      }),
    []
  );
  useEffect(() => subscribeCandidates(setCandidates), []);

  // people hired before start dates were kept here show the one from their hire
  const staff = useMemo(() => withStartDates(rawStaff, candidates), [rawStaff, candidates]);
  const departments = useDepartments(candidates);
  const toBackfill = useMemo(() => hiresToBackfill(candidates, staff), [candidates, staff]);

  const shown = useMemo(() => {
    const term = nameKey(query);
    return staff
      .filter((person) => (filter === 'archived' ? person.active === false : person.active !== false))
      .filter((person) => filter !== 'nobirthday' || !person.birthday)
      .filter((person) => !term || nameKey(person.name).includes(term))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [staff, query, filter]);

  async function remove(person) {
    const { error } = await firebaseClient.from('staff').delete().eq('id', person.id);
    if (error) {
      showToast.error(error.message);
      return;
    }
    showToast.info(`${person.name} deleted.`, {
      duration: 8000,
      action: {
        label: 'Undo',
        onClick: async () => {
          const { error: undoError } = await restoreRows('staff', [person]);
          if (undoError) showToast.error(undoError.message);
        },
      },
    });
  }

  async function backfill() {
    setBackfilling(true);
    const created_at = new Date().toISOString();
    // someone already imported under the same name is linked, not added twice
    const results = await Promise.all(
      toBackfill.map((candidate) => {
        const action = staffSyncAction(candidate, { status: 'Hired' }, staffFor(candidate, staff));
        return action.type === 'insert'
          ? firebaseClient.from('staff').insert({ ...action.values, created_at })
          : firebaseClient.from('staff').update(action.values).eq('id', action.id);
      })
    );
    const error = results.find((result) => result.error)?.error;
    setBackfilling(false);
    if (error) showToast.error(error.message);
    else showToast.success(`${toBackfill.length} hired ${toBackfill.length === 1 ? 'person' : 'people'} added. Add their birthdays.`);
  }

  return (
    <>
      <section className="panel form-panel">
        <div className="panel-header">
          <div className="panel-title-area">
            <div className="panel-title-icon">
              <Users size={14} />
            </div>
            <h2 className="panel-title">Birthdays</h2>
          </div>
          <div className="staff-actions">
            {toBackfill.length > 0 && (
              <button type="button" className="secondary-button" disabled={backfilling} onClick={backfill}>
                Add hired people ({toBackfill.length})
              </button>
            )}
            <button type="button" className="secondary-button" onClick={() => setImporting(true)}>
              <FileUp size={14} /> Import spreadsheet
            </button>
            <button type="button" className="primary-button" onClick={() => setEditing({})}>
              <Plus size={14} /> Add person
            </button>
          </div>
        </div>

        <p className="staff-hint">
          <Cake size={14} /> Birthdays and work anniversaries from this list show on the Bulletin board. Only the month and day of a birthday are kept.
        </p>

        <div className="staff-toolbar">
          <input
            type="search"
            className="form-input"
            placeholder="Search names"
            aria-label="Search staff"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <span className="ann-seg" role="group" aria-label="Filter staff">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={filter === item.id}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </span>
        </div>

        {!loaded && <SkeletonRows count={4} label="Loading staff" />}
        {loaded &&
          shown.map((person) => (
            <div className="staff-row" key={person.id}>
              {person.photo_url ? (
                <CandidatePhoto
                  className="candidate-directory-avatar"
                  url={person.photo_url}
                  crop={person.photo_crop}
                  alt={person.name}
                />
              ) : (
                <div className="candidate-directory-avatar no-photo-avatar">
                  <UserRound size={16} />
                </div>
              )}
              <div className="hired-row-details">
                <strong>{person.name}</strong>
                {person.department && <DepartmentTag name={person.department} list={departments} />}
              </div>
              <span className="staff-birthday">
                {formatBirthday(person.birthday)}
                {person.start_date && <small>Since {formatStartDate(person.start_date)}</small>}
              </span>
              <span>{person.active === false && <span className="staff-pill">Archived</span>}</span>
              <div className="hired-row-actions">
                <button type="button" className="secondary-button" onClick={() => setEditing(person)}>
                  Edit
                </button>
                <button type="button" className="secondary-button" onClick={() => remove(person)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        {loaded && !shown.length && (
          <div className="empty-state">
            <p>
              {staff.length
                ? 'Nobody matches.'
                : 'No staff yet. Import a spreadsheet or add someone.'}
            </p>
          </div>
        )}
      </section>

      {editing && (
        <StaffDialog person={editing} departments={departments} onClose={() => setEditing(null)} />
      )}
      {importing && <StaffImportDialog staff={staff} onClose={() => setImporting(false)} />}
    </>
  );
}

function StaffDialog({ person, departments, onClose }) {
  const showToast = useToast();
  const isNew = !person.id;
  const [name, setName] = useState(person.name ?? '');
  const [department, setDepartment] = useState(person.department ?? '');
  const [month, setMonth] = useState(person.birthday ? Number(person.birthday.slice(0, 2)) : 0);
  const [day, setDay] = useState(person.birthday ? Number(person.birthday.slice(3)) : 0);
  const [startDate, setStartDate] = useState(person.start_date ?? '');
  const [archived, setArchived] = useState(person.active === false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(person.photo_url ?? null);
  const [crop, setCrop] = useState(person.photo_crop ?? null);
  const [cropping, setCropping] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!file) return undefined;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const birthday =
    month && day ? `${String(month).padStart(2, '0')}-${String(Math.min(day, MONTH_DAYS[month - 1])).padStart(2, '0')}` : null;
  // Esc only closes the form while nothing in it has changed
  const dirty =
    name !== (person.name ?? '') ||
    department !== (person.department ?? '') ||
    birthday !== (person.birthday ?? null) ||
    startDate !== (person.start_date ?? '') ||
    archived !== (person.active === false) ||
    Boolean(file) ||
    crop !== (person.photo_crop ?? null);
  const listed = departments.map((d) => d.name);
  const options = department && !listed.includes(department) ? [department, ...listed] : listed;

  async function save(event) {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    let photo_url = person.photo_url ?? null;
    if (file) {
      const uploaded = await uploadImage('staff', file);
      if (uploaded.error) {
        setBusy(false);
        showToast.error(uploaded.error.message);
        return;
      }
      photo_url = uploaded.url;
    }
    const values = {
      name: name.trim(),
      department: department || null,
      birthday,
      start_date: startDate || null,
      photo_url,
      photo_crop: photo_url ? crop : null,
      active: !archived,
    };
    const { error } = isNew
      ? await firebaseClient.from('staff').insert({ ...values, created_at: new Date().toISOString() })
      : await firebaseClient.from('staff').update(values).eq('id', person.id);
    setBusy(false);
    if (error) {
      showToast.error(error.message);
      return;
    }
    showToast.success(isNew ? `${values.name} added.` : 'Saved.');
    onClose();
  }

  return (
    <NativeDialog title={isNew ? 'Add person' : 'Edit person'} onClose={onClose} escCloses={!dirty && !busy}>
      <form className="staff-form" onSubmit={save}>
        <label className="form-label" htmlFor="staff-name">Name</label>
        <input id="staff-name" className="form-input" value={name} onChange={(e) => setName(e.target.value)} required />

        <label className="form-label" htmlFor="staff-department">Department</label>
        <select id="staff-department" className="form-input" value={department} onChange={(e) => setDepartment(e.target.value)}>
          <option value="">None</option>
          {options.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>

        <span className="form-label">Birthday</span>
        <div className="staff-birthday-fields">
          <select aria-label="Birthday month" className="form-input" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            <option value={0}>Month</option>
            {MONTH_NAMES.map((label, index) => (
              <option key={label} value={index + 1}>{label}</option>
            ))}
          </select>
          <select aria-label="Birthday day" className="form-input" value={day} onChange={(e) => setDay(Number(e.target.value))}>
            <option value={0}>Day</option>
            {Array.from({ length: month ? MONTH_DAYS[month - 1] : 31 }, (_, i) => (
              <option key={i + 1} value={i + 1}>{i + 1}</option>
            ))}
          </select>
        </div>

        <label className="form-label" htmlFor="staff-start">Start date (for work anniversaries)</label>
        <input id="staff-start" type="date" className="form-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />

        <span className="form-label">Photo</span>
        <div className="staff-photo-field">
          {preview ? (
            <CandidatePhoto className="staff-photo-preview" url={preview} crop={crop} alt="" />
          ) : (
            <div className="staff-photo-preview no-photo-avatar"><UserRound size={22} /></div>
          )}
          <label className="secondary-button">
            {preview ? 'Replace' : 'Choose photo'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={(e) => {
                const picked = e.target.files?.[0];
                if (picked) {
                  setFile(picked);
                  setCrop(null);
                }
              }}
            />
          </label>
          {preview && (
            <button type="button" className="secondary-button" onClick={() => setCropping(true)}>Crop</button>
          )}
        </div>

        <label className="settings-option settings-option-check" htmlFor="staff-archived">
          <input
            id="staff-archived"
            type="checkbox"
            className="settings-checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
          />
          <span>Archived (left the company; kept off the board)</span>
        </label>

        <div className="confirmation-actions">
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary-button" disabled={busy || !name.trim()}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>

      {cropping && (
        <PhotoCropModal
          imageSrc={preview}
          initialCrop={crop}
          onSave={setCrop}
          onClose={() => setCropping(false)}
        />
      )}
    </NativeDialog>
  );
}

function DepartmentTag({ name, list }) {
  const color = departmentColor(name, list);
  return (
    <span className="department-tag" style={color ? { background: color[0], color: color[1] } : undefined}>
      {name}
    </span>
  );
}
