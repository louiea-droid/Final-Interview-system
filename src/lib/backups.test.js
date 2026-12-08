// Run with: node src/lib/backups.test.js
import assert from 'node:assert/strict';

import { candidatesCsv, fileDate, layoutFile, readLayoutFile } from './backups.js';

const csv = candidatesCsv([
  { name: 'Zoe, Jr.', course: 'BS "IT"', interview_date: '2026-12-02', status: 'Hired', show_in_visual: true },
  { name: 'Ana', course: '=SUM(A1)', interview_date: '2026-12-01' },
  { name: 'Ben', interview_date: '2026-12-02', course: 'line\nbreak' },
]);
assert.ok(csv.startsWith('﻿Name,Course,Interview date,'), 'BOM then the header row');
const lines = csv.slice(1).split('\r\n');
assert.equal(lines[1].split(',')[0], 'Ana', 'sorted by date first');
assert.ok(lines[1].includes("'=SUM(A1)"), 'formula-looking text is kept as text');
assert.ok(csv.includes('"Ben",') === false && csv.includes('"line\nbreak"'), 'line breaks are quoted');
assert.ok(csv.includes('"Zoe, Jr.","BS ""IT"""'), 'commas and quotes are escaped');
assert.ok(lines[3].endsWith(',true,,'), 'booleans as text, missing as empty');

const file = layoutFile({ texts: [] }, 'welcome', '2026-12-08T00:00:00Z');
assert.deepEqual(readLayoutFile(file), { board: 'welcome', savedAt: '2026-12-08T00:00:00Z', layout: { texts: [] } });
assert.throws(() => readLayoutFile('not json'), /not a board layout file/);
assert.throws(() => readLayoutFile('{"kind":"other","layout":{}}'), /not a board layout file/);

assert.equal(fileDate(new Date('2026-12-07T17:00:00Z')), '2026-12-08', 'Manila is already the next day');

console.log('backups: all checks passed');
