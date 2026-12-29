// Pure helpers for Settings > Backups (no Firebase, so node can run them).

const COLUMNS = [
  ['name', 'Name'],
  ['course', 'Course'],
  ['interview_date', 'Interview date'],
  ['interview_time', 'Interview time'],
  ['status', 'Status'],
  ['start_date', 'Start date'],
  ['department', 'Department'],
  ['rating', 'Rating'],
  ['notes', 'Notes'],
  ['show_in_visual', 'Shown on board'],
  ['photo_url', 'Photo'],
  ['created_at', 'Added'],
];

const cell = (value) => {
  const text = value === null || value === undefined ? '' : String(value);
  // quote anything with a comma, quote or line break; a leading = + - @ is kept as text in spreadsheets
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Every candidate as CSV, by interview date then name. Starts with a BOM so Excel reads UTF-8. */
export function candidatesCsv(rows) {
  const sorted = [...rows].sort(
    (a, b) => (a.interview_date || '').localeCompare(b.interview_date || '') || (a.name || '').localeCompare(b.name || '')
  );
  const lines = [COLUMNS.map(([, title]) => title), ...sorted.map((r) => COLUMNS.map(([key]) => r[key]))];
  return '﻿' + lines.map((line) => line.map(cell).join(',')).join('\r\n');
}

const KIND = 'hyacinth-board-layout';

export const layoutFile = (layout, board, savedAt = new Date().toISOString()) =>
  JSON.stringify({ kind: KIND, board, savedAt, layout }, null, 2);

/** The { board, savedAt, layout } of a layout file's text; throws with a readable message if it isn't one. */
export function readLayoutFile(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not a board layout file.');
  }
  if (data?.kind !== KIND || !data.layout || typeof data.layout !== 'object') {
    throw new Error('That file is not a board layout file.');
  }
  return { board: data.board, savedAt: data.savedAt, layout: data.layout };
}

/** "2026-12-08" in Manila, for file names. */
export const fileDate = (date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(date);
