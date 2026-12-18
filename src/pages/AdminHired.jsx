import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, UserRound } from 'lucide-react';

import CandidatePhoto from '../components/CandidatePhoto';
import HireDialog from '../components/HireDialog';
import SkeletonRows from '../components/SkeletonRows';
import { useToast } from '../components/ToastProvider';
import { nowKey } from '../lib/candidateVisibility';
import { firebaseClient, subscribeCandidates } from '../lib/firebaseBackend';
import { useDepartments } from '../lib/departments';
import { departmentColor, hiredSections } from '../lib/hiring';

function formatStartDate(date) {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return 'No start date';
  return new Intl.DateTimeFormat('en-US', {
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export default function AdminHired() {
  const showToast = useToast();
  const [rows, setRows] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => nowKey());
  const [editing, setEditing] = useState(null);

  useEffect(
    () =>
      subscribeCandidates((next) => {
        setRows(next);
        setLoaded(true);
      }),
    []
  );

  // "Starting today" flips at Manila midnight without a reload.
  useEffect(() => {
    const id = window.setInterval(() => setNow(nowKey()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const { today, others } = useMemo(() => hiredSections(rows, now), [rows, now]);
  const departments = useDepartments(rows);
  const suggestions = useMemo(() => departments.map((d) => d.name), [departments]);

  async function setShown(candidate, shown) {
    const { error } = await firebaseClient
      .from('candidates')
      .update({ show_on_welcome: shown })
      .eq('id', candidate.id);
    if (error) showToast.error(error.message);
  }

  function renderRow(candidate) {
    return (
      <div className="hired-row" key={candidate.id}>
        {candidate.photo_url ? (
          <CandidatePhoto
            className="candidate-directory-avatar"
            url={candidate.photo_url}
            crop={candidate.photo_crop}
            alt={candidate.name}
          />
        ) : (
          <div className="candidate-directory-avatar no-photo-avatar">
            <UserRound size={16} />
          </div>
        )}

        <div className="hired-row-details">
          <strong>{candidate.name}</strong>
          {candidate.course && <small>{candidate.course}</small>}
          {candidate.department && <DepartmentTag name={candidate.department} list={departments} />}
        </div>

        <span className="hired-row-date">{formatStartDate(candidate.start_date)}</span>

        <label className="settings-option settings-option-check" htmlFor={`hired-show-${candidate.id}`}>
          <input
            id={`hired-show-${candidate.id}`}
            type="checkbox"
            className="settings-checkbox"
            checked={candidate.show_on_welcome !== false}
            onChange={(event) => setShown(candidate, event.target.checked)}
          />
          <span>Show on Welcome &amp; Bulletin boards</span>
        </label>

        <div className="hired-row-actions">
          <button type="button" className="secondary-button" onClick={() => setEditing(candidate)}>
            Edit hire
          </button>
          <button type="button" className="secondary-button" onClick={() => setEditing(candidate)}>
            Undo hire
          </button>
        </div>
      </div>
    );
  }

  function renderSection(title, list) {
    return (
      <section className="panel form-panel" key={title}>
        <div className="panel-header">
          <div className="panel-title-area">
            <div className="panel-title-icon">
              <BadgeCheck size={14} />
            </div>
            <h2 className="panel-title">{title}</h2>
          </div>
        </div>
        {list.map(renderRow)}
      </section>
    );
  }

  return (
    <>
      {today.length > 0 && renderSection('Starting today', today)}
      {others.length > 0 && renderSection('All hires', others)}
      {!loaded && <SkeletonRows count={4} label="Loading hires" />}
      {loaded && !today.length && !others.length && (
        <div className="empty-state empty-state-action">
          <p>Nobody hired yet. Mark someone as hired from Interviews.</p>
          <Link to="/admin/records" className="secondary-button">Go to Interviews</Link>
        </div>
      )}

      {editing && (
        <HireDialog
          candidate={editing}
          suggestions={suggestions}
          onSaved={() => {}}
          onClose={() => setEditing(null)}
        />
      )}
    </>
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
