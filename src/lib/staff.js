// Pure helpers for the Staff list (no Firebase, so node can run them).
// Birthdays are stored as "MM-DD" only - no year, so the board never shows an age.

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function monthDay(month, day) {
  if (!(month >= 1 && month <= 12) || !(day >= 1 && day <= MONTH_DAYS[month - 1])) return null;
  return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const monthFromName = (word) => MONTHS.indexOf(word.slice(0, 3).toLowerCase()) + 1;

/** "03-05", "1990-03-05", "3/5/1990", "Mar 5", "5 March"... -> "MM-DD", or null. */
export function parseBirthday(text) {
  const value = String(text ?? '').trim();
  let m;
  if ((m = value.match(/^\d{4}[-/](\d{1,2})[-/](\d{1,2})$/))) return monthDay(+m[1], +m[2]);
  // Excel's own date cells: "5-Mar", "05-Mar-90", "Mar-05"
  if ((m = value.match(/^(\d{1,2})-([a-z]{3,})(?:-\d{2,4})?$/i))) return monthDay(monthFromName(m[2]), +m[1]);
  if ((m = value.match(/^([a-z]{3,})-(\d{1,2})$/i))) return monthDay(monthFromName(m[1]), +m[2]);
  if ((m = value.match(/^(\d{1,2})[-/](\d{1,2})(?:[-/]\d{2,4})?$/))) return monthDay(+m[1], +m[2]);
  if ((m = value.match(/^([a-z]+)\.?\s+(\d{1,2})(?:,?\s+\d{4})?$/i))) return monthDay(monthFromName(m[1]), +m[2]);
  if ((m = value.match(/^(\d{1,2})\s+([a-z]+)(?:,?\s+\d{4})?$/i))) return monthDay(monthFromName(m[2]), +m[1]);
  return null;
}

/** "2024-03-05", "3/5/2024", "Mar 5, 2024", "5-Mar-24"... -> "YYYY-MM-DD", or null (a year is needed). */
export function parseStartDate(text) {
  const value = String(text ?? '').trim();
  const monthDayPart = parseBirthday(value);
  const year = value.match(/\d{4}/)?.[0] ?? value.match(/^\d{1,2}[-/][a-z0-9]+[-/](\d{2})$/i)?.[1];
  if (!monthDayPart || !year) return null;
  const full = year.length === 4 ? year : `${Number(year) < 80 ? 20 : 19}${year}`;
  const date = `${full}-${monthDayPart}`;
  // 29 Feb of a year without one rolls over, so it doesn't survive the round trip
  return new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date ? date : null;
}

export const nameKey = (name) => String(name ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

/* One CSV file into lines of fields: quoted fields may hold commas, "" and line breaks. */
function csvLines(text) {
  const lines = [];
  let fields = [];
  let field = '';
  let quoted = false;
  let line = 1;
  let start = 1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else { if (ch === '\n') line++; field += ch; }
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { fields.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      fields.push(field);
      lines.push({ line: start, fields });
      fields = []; field = ''; line++; start = line;
    } else field += ch;
  }
  fields.push(field);
  lines.push({ line: start, fields });
  return lines.filter((entry) => entry.fields.some((f) => f.trim()));
}

const HEADERS = {
  name: ['name', 'full name', 'employee'],
  department: ['department', 'dept', 'team'],
  birthday: ['birthday', 'birth date', 'birthdate', 'date of birth', 'dob', 'bday'],
  start: ['start date', 'started', 'date started', 'hire date', 'date hired', 'start_date'],
};

/** A staff spreadsheet saved as CSV -> rows, plus the lines that couldn't be read. */
export function parseStaffCsv(text) {
  const [header, ...body] = csvLines(String(text ?? '').replace(/^\uFEFF/, ''));
  const columns = (header?.fields ?? []).map((f) => f.trim().toLowerCase());
  const col = (key) => columns.findIndex((c) => HEADERS[key].includes(c));
  const at = { name: col('name'), department: col('department'), birthday: col('birthday'), start: col('start') };
  if (at.name < 0) return { rows: [], errors: [{ line: 1, reason: 'No "name" column' }] };

  const rows = [];
  const errors = at.birthday < 0 ? [{ line: 1, reason: 'No birthday column (birthday, birthdate or dob): people are added without birthdays' }] : [];
  for (const { line, fields } of body) {
    const get = (key) => (at[key] < 0 ? '' : (fields[at[key]] ?? '').trim());
    const name = get('name');
    if (!name) { errors.push({ line, reason: 'No name' }); continue; }
    const raw = get('birthday');
    const birthday = raw ? parseBirthday(raw) : null;
    if (raw && !birthday) errors.push({ line, reason: `Birthday "${raw}" not understood: ${name} added without one` });
    const rawStart = get('start');
    const start_date = rawStart ? parseStartDate(rawStart) : null;
    if (rawStart && !start_date) errors.push({ line, reason: `Start date "${rawStart}" not understood: ${name} added without one` });
    rows.push({ name, department: get('department'), birthday, ...(start_date ? { start_date } : {}) });
  }
  return { rows, errors };
}

/** Which imported rows are new people and which update someone already listed (matched by name). */
export function planImport(existing, rows) {
  const byName = new Map(existing.map((person) => [nameKey(person.name), person]));
  const creates = [];
  const updates = [];
  const seen = new Set();
  for (const row of rows) {
    const key = nameKey(row.name);
    if (seen.has(key)) continue;
    seen.add(key);
    const person = byName.get(key);
    if (!person) {
      creates.push({ name: row.name.trim(), department: row.department, birthday: row.birthday, start_date: row.start_date ?? null, active: true });
      continue;
    }
    const patch = {};
    if (row.department && row.department !== person.department) patch.department = row.department;
    if (row.birthday && row.birthday !== person.birthday) patch.birthday = row.birthday;
    if (row.start_date && row.start_date !== person.start_date) patch.start_date = row.start_date;
    if (Object.keys(patch).length) updates.push({ id: person.id, patch });
  }
  return { creates, updates };
}

/** The Staff entry a hire creates (birthday left for the admin to fill in). */
export function staffFromHire(candidate, patch = {}) {
  return {
    name: candidate.name,
    department: patch.department ?? candidate.department,
    start_date: patch.start_date ?? candidate.start_date ?? null,
    photo_url: candidate.photo_url ?? null,
    photo_crop: candidate.photo_crop ?? null,
    candidate_id: candidate.id,
    auto: true,
    active: true,
    birthday: null,
  };
}

/** Hired people with no Staff entry yet. */
export function hiresToBackfill(candidates, staff) {
  const linked = new Set(staff.map((person) => person.candidate_id).filter(Boolean));
  return candidates.filter((c) => c.status === 'Hired' && !linked.has(c.id));
}

/**
 * The Staff entry for this candidate: the one linked to them, else an unlinked
 * entry with the same name (imported from the spreadsheet), else null.
 */
export function staffFor(candidate, staff) {
  return (
    staff.find((person) => person.candidate_id === candidate.id) ??
    staff.find((person) => !person.candidate_id && nameKey(person.name) === nameKey(candidate.name)) ??
    null
  );
}

/**
 * What saving a hire (or undoing one) does to that person's Staff entry:
 * a hire creates or refreshes it; an undo removes it only if the hire made it
 * and nobody has added a birthday since. `linked` is the entry with this
 * candidate_id, or null.
 */
export function staffSyncAction(candidate, patch, linked) {
  if (patch.status === 'Hired') {
    const values = staffFromHire(candidate, patch);
    if (!linked) return { type: 'insert', values };
    // the Staff page owns the name and photo: only fill in a missing photo
    const update = { department: values.department, candidate_id: candidate.id };
    // a start date typed or imported for someone else's entry wins; this hire's own follows the hire
    if (values.start_date && (!linked.start_date || linked.candidate_id === candidate.id)) update.start_date = values.start_date;
    if (!linked.photo_url && values.photo_url) Object.assign(update, { photo_url: values.photo_url, photo_crop: values.photo_crop });
    return { type: 'update', id: linked.id, values: update };
  }
  // undo removes only an entry nobody has touched since the hire made it
  const untouched =
    linked?.auto &&
    !linked.birthday &&
    nameKey(linked.name) === nameKey(candidate.name) &&
    (linked.photo_url ?? null) === (candidate.photo_url ?? null);
  if (linked?.candidate_id === candidate.id && untouched) return { type: 'delete', id: linked.id };
  return null;
}
