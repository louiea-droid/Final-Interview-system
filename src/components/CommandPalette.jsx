import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, Search, UserRound } from 'lucide-react';

import { firebaseClient } from '../lib/firebaseBackend';

const PAGES = [
  { label: 'Dashboard', to: '/admin' },
  { label: 'Interviews', to: '/admin/records', keywords: 'records candidates' },
  { label: 'Hired', to: '/admin/hired', keywords: 'interns hires' },
  { label: 'Announcements', to: '/admin/announcements' },
  { label: 'Visual Board: Candidate board', to: '/admin/visual-board?board=candidates', keywords: 'editor' },
  { label: 'Visual Board: Welcome board', to: '/admin/visual-board?board=welcome', keywords: 'editor interns' },
  { label: 'Settings', to: '/admin/settings' },
  { label: 'Help', to: '/admin/help' },
];

const matches = (text, term) => text.toLowerCase().includes(term);

/*
 * Ctrl+K (Cmd+K on a Mac) anywhere in the admin: jump to a page, run an
 * action, or find a candidate by name. A native <dialog> rendered in place,
 * so it sits in the top layer and keeps .admin-layout's theme variables.
 */
export default function CommandPalette({ lightMode, onToggleTheme }) {
  const navigate = useNavigate();
  const dialogRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  const [active, setActive] = useState(0);
  const [candidates, setCandidates] = useState([]);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('open-command-palette', onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('open-command-palette', onOpen);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setTerm('');
      setActive(0);
      dialog.showModal();
      // names are fetched fresh each time, so a just-added candidate is findable
      firebaseClient
        .from('candidates')
        .select('*')
        .then(({ data }) => setCandidates(data ?? []));
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const items = useMemo(() => {
    const q = term.trim().toLowerCase();
    const actions = [
      { label: 'Add candidate', hint: 'Action', run: () => navigate('/admin/records?add=1'), keywords: 'new interview' },
      { label: 'Open the TV board', hint: 'Action', run: () => window.open('/visual', '_blank', 'noopener'), keywords: 'live visual' },
      {
        label: lightMode ? 'Switch to dark mode' : 'Switch to light mode',
        hint: 'Action',
        run: onToggleTheme,
        keywords: 'theme',
      },
    ];
    const pages = PAGES.map((page) => ({ ...page, hint: 'Page', run: () => navigate(page.to) }));
    const listed = [...pages, ...actions].filter(
      (item) => !q || matches(`${item.label} ${item.keywords ?? ''}`, q)
    );
    const people = q
      ? candidates
          .filter((c) => c.name && matches(c.name, q))
          .slice(0, 8)
          .map((c) => ({
            label: c.name,
            hint: c.interview_date || 'Not scheduled',
            person: true,
            run: () => navigate(`/admin/records?q=${encodeURIComponent(c.name)}`),
          }))
      : [];
    return [...listed, ...people];
  }, [term, candidates, lightMode, navigate, onToggleTheme]);

  const current = Math.min(active, Math.max(0, items.length - 1));

  function run(item) {
    setOpen(false);
    item?.run();
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current + step + items.length) % Math.max(1, items.length));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      run(items[current]);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="command-palette"
      aria-label="Go to or search"
      onClose={() => setOpen(false)}
      onClick={(event) => {
        // a click on the backdrop (the dialog box itself, outside its panel) closes it
        if (event.target === dialogRef.current) setOpen(false);
      }}
    >
      <div className="command-palette-panel">
        <label className="command-palette-search">
          <Search size={16} aria-hidden="true" />
          <input
            autoFocus
            value={term}
            onChange={(event) => {
              setTerm(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Go to a page, run an action, or find a candidate…"
            aria-label="Search pages, actions and candidates"
            aria-controls="command-palette-list"
            aria-activedescendant={items.length ? `command-item-${current}` : undefined}
          />
          <kbd>Esc</kbd>
        </label>

        {items.length ? (
          <ul id="command-palette-list" role="listbox" className="command-palette-list">
            {items.map((item, index) => (
              <li
                key={`${item.label}-${index}`}
                id={`command-item-${index}`}
                role="option"
                aria-selected={index === current}
                className={index === current ? 'is-active' : undefined}
                onMouseMove={() => setActive(index)}
                onClick={() => run(item)}
              >
                {item.person && <UserRound size={14} aria-hidden="true" />}
                <span className="command-palette-label">{item.label}</span>
                <span className="command-palette-hint">{item.hint}</span>
                {index === current && <CornerDownLeft size={13} aria-hidden="true" />}
              </li>
            ))}
          </ul>
        ) : (
          <p className="command-palette-empty">Nothing matches “{term.trim()}”.</p>
        )}
      </div>
    </dialog>
  );
}
