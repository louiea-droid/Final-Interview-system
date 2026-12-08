// Pure helpers for marking candidates hired (no Firebase, so node can run them).

export const HIRED = 'Hired';

export const isHired = (c) => c?.status === HIRED;

export function hirePatch(candidate, { startDate, department }) {
  const dept = (department || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate || '') || !dept) return null;
  const hired = isHired(candidate);
  return {
    status: HIRED,
    status_before_hire: (hired ? candidate.status_before_hire : candidate.status) || 'Scheduled',
    start_date: startDate,
    department: dept,
    show_on_welcome: hired ? candidate.show_on_welcome !== false : true,
  };
}

export const unhirePatch = (candidate) => ({
  status: candidate.status_before_hire || 'Scheduled',
  status_before_hire: null,
  start_date: null,
  department: null,
  show_on_welcome: null,
});

export function statusOnSave(formStatus, liveCandidate) {
  if (isHired(liveCandidate)) return HIRED;
  return formStatus === HIRED ? liveCandidate.status || 'Scheduled' : formStatus;
}

// The company's departments with their tag colours [background, text], as in the company's own list.
export const DEPARTMENT_COLORS = {
  APEX: ['#dbeafe', '#1d4ed8'],
  Aryvv: ['#1f7a4d', '#ffffff'],
  Blewmwell: ['#5b7be0', '#0b1530'],
  'Brick by Brick': ['#fdebd3', '#c2410c'],
  CorePhia: ['#1e3a8a', '#ffffff'],
  CourierConnection: ['#15803d', '#ffffff'],
  "Designer's Tee": ['#e5e5e5', '#171717'],
  'Dawn Love Publications': ['#fde2e2', '#c81e1e'],
  'Devon Office Furnitures': ['#b8920f', '#ffffff'],
  'DIG (Devon International Group)': ['#2563eb', '#ffffff'],
  'Farrington Capital Group': ['#1e2f78', '#ffffff'],
  'First Class Auto': ['#2f3e55', '#ffffff'],
  FlosR: ['#dbeafe', '#1e40af'],
  HHI: ['#262626', '#ffffff'],
  JCrew: ['#2d5a2a', '#ffffff'],
  LawFirm: ['#e5e7eb', '#171717'],
  'Logistics Software': ['#fde2e7', '#be123c'],
  'Oakwell Distribution': ['#1aa34a', '#0b1f10'],
  Oppy: ['#fef3c7', '#92400e'],
  Puregreen: ['#1f5130', '#ffffff'],
  'Rise Preparator Academy': ['#bfe3f7', '#0c2a44'],
  'Ronin Biologics': ['#7a1010', '#ffffff'],
  'Sales Department': ['#262626', '#ffffff'],
  'Sentinel Consulting Group': ['#1d4ed8', '#ffffff'],
  SILO: ['#1d4ed8', '#ffffff'],
  TGQS: ['#334155', '#ffffff'],
  'TGQS-IT': ['#ffffff', '#171717'],
  'Tough Choices Foundation': ['#f5b52e', '#1f1f1f'],
  UHAI: ['#9d1d6e', '#ffffff'],
  'VMD/ProDental': ['#e0e7ff', '#4338ca'],
  Vozarah: ['#fde8dc', '#c2410c'],
  'White Shark': ['#e5e5e5', '#171717'],
};

export const DEPARTMENTS = Object.keys(DEPARTMENT_COLORS);

const key = (name) => (name || '').trim().toLowerCase();
const HEX = /^#[0-9a-f]{6}$/i;

/*
 * A department list is [{ name, bg, fg }] (bg/fg null = plain grey tag), A–Z,
 * one entry per name ignoring case. Admins edit it in Settings (settings/departments).
 */
export function normalizeDepartments(list) {
  const seen = new Map();
  for (const d of Array.isArray(list) ? list : []) {
    const name = typeof d?.name === 'string' ? d.name.trim().slice(0, 80) : '';
    if (!name || seen.has(key(name))) continue;
    const colored = HEX.test(d.bg) && HEX.test(d.fg);
    seen.set(key(name), { name, bg: colored ? d.bg : null, fg: colored ? d.fg : null });
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// Before anything is saved: the company's list plus any other department already used on a hire.
export function startingDepartments(rows = []) {
  return normalizeDepartments([
    ...Object.entries(DEPARTMENT_COLORS).map(([name, [bg, fg]]) => ({ name, bg, fg })),
    ...rows.filter(isHired).map((r) => ({ name: r.department })),
  ]);
}

// [background, text] for a department's tag; null for one not in the list (drawn as a plain grey tag).
export function departmentColor(name, list = startingDepartments()) {
  const d = list.find((entry) => key(entry.name) === key(name));
  return d?.bg ? [d.bg, d.fg] : null;
}

// Why `name` can't be used in `list` ('' when it can). `except` is the entry being renamed.
export function departmentNameError(list, name, except) {
  if (!name.trim()) return 'Type a department name.';
  if (list.some((d) => d.name !== except && key(d.name) === key(name))) return `"${name.trim()}" is already in the list.`;
  return '';
}

export const addDepartment = (list, name) => normalizeDepartments([...list, { name }]);
export const removeDepartment = (list, name) => list.filter((d) => d.name !== name);
export const recolorDepartment = (list, name, bg, fg) =>
  normalizeDepartments(list.map((d) => (d.name === name ? { ...d, bg, fg } : d)));
export const renameDepartment =(list, from, to) =>
  normalizeDepartments(list.map((d) => (d.name === from ? { ...d, name: to } : d)));

// The hired rows that carry `name` (case and spaces ignored), for a rename to follow.
export const hiresIn = (rows, name) => rows.filter((r) => isHired(r) && key(r.department) === key(name));

export function hiredSections(rows, now) {
  const today = now.slice(0, 10);
  const hired = rows.filter(isHired);
  const byName = (a, b) => (a.name || '').localeCompare(b.name || '');
  return {
    today: hired.filter((c) => c.start_date === today).sort(byName),
    others: hired
      .filter((c) => c.start_date !== today)
      .sort((a, b) => (b.start_date || '').localeCompare(a.start_date || '') || byName(a, b)),
  };
}
