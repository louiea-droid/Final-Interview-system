// Run with: node src/lib/candidateVisibility.test.js
import assert from 'node:assert/strict';

import { addDays, boardCandidates, isPastInterview, nowKey, welcomeInterns, welcomeSamples } from './candidateVisibility.js';

// nowKey: the date and time in Manila, whatever the machine's own zone
assert.equal(nowKey(new Date('2026-09-28T15:59:00Z')), '2026-09-28 23:59', '11:59pm in Manila');
assert.equal(nowKey(new Date('2026-09-28T16:00:00Z')), '2026-09-29 00:00', 'midnight in Manila');

// isPastInterview with no time: over once the interview day has ended
assert.equal(isPastInterview({ interview_date: '2026-09-27' }, '2026-09-28 00:00'), true);
assert.equal(isPastInterview({ interview_date: '2026-09-28' }, '2026-09-28 23:59'), false);
assert.equal(isPastInterview({ interview_date: '2026-10-01' }, '2026-09-28 10:00'), false);
assert.equal(isPastInterview({ interview_date: '' }, '2026-09-28 10:00'), false);
assert.equal(isPastInterview({}, '2026-09-28 10:00'), false);

// isPastInterview with a time: over from that time on the interview day
assert.equal(isPastInterview({ interview_date: '2026-09-28' }, '2026-09-28 16:59', '17:00'), false);
assert.equal(isPastInterview({ interview_date: '2026-09-28' }, '2026-09-28 17:00', '17:00'), true);
assert.equal(isPastInterview({ interview_date: '2026-09-27' }, '2026-09-28 09:00', '17:00'), true);
assert.equal(isPastInterview({}, '2026-09-28 18:00', '17:00'), false);

// boardCandidates: hidden-from-board and (optionally) past candidates dropped, sorted
const rows = [
  { id: 'a', sort_order: 2, interview_date: '2026-09-28' },
  { id: 'b', sort_order: 1, interview_date: '2026-09-20' },
  { id: 'c', sort_order: 3, show_in_visual: false },
  { id: 'd', sort_order: 0 },
];
const ids = (settings, now) => boardCandidates(rows, settings, now).map((c) => c.id);
assert.deepEqual(ids({ hidePastCandidates: false }, '2026-09-28 12:00'), ['d', 'b', 'a']);
assert.deepEqual(ids({ hidePastCandidates: true }, '2026-09-28 12:00'), ['d', 'a']);
assert.deepEqual(ids({ hidePastCandidates: true, hidePastTime: '12:00' }, '2026-09-28 12:00'), ['d']);

// welcomeInterns: hired, starting today in Manila, not switched off; ignores show_in_visual; by name
const hires = [
  { name: 'Zoe', status: 'Hired', start_date: '2026-09-29', show_in_visual: false },
  { name: 'Ana', status: 'Hired', start_date: '2026-09-29' },
  { name: 'Off', status: 'Hired', start_date: '2026-09-29', show_on_welcome: false },
  { name: 'Old', status: 'Hired', start_date: '2026-09-28' },
  { name: 'Not', status: 'Completed', start_date: '2026-09-29' },
];
assert.deepEqual(welcomeInterns(hires, nowKey(new Date('2026-09-28T16:00:00Z'))).map((c) => c.name), ['Ana', 'Zoe'], 'from midnight Manila');
assert.deepEqual(welcomeInterns(hires, nowKey(new Date('2026-09-28T15:59:00Z'))).map((c) => c.name), ['Old'], 'not before');
assert.deepEqual(welcomeInterns(hires, nowKey(new Date('2026-09-29T16:00:00Z'))), [], 'gone the next day');
assert.deepEqual(
  welcomeInterns([...hires, { status: 'Hired', start_date: '2026-09-29' }], '2026-09-29 00:00').map((c) => c.name),
  [undefined, 'Ana', 'Zoe'],
  'a nameless row sorts first instead of crashing'
);

// welcomeSamples: latest hires first (fresh ids), topped up with placeholders
{
  const s = welcomeSamples([
    { id: 'a', status: 'Hired', start_date: '2026-01-01', name: 'Old' },
    { id: 'b', status: 'Hired', start_date: '2026-05-01', name: 'New' },
    { id: 'c', status: 'Scheduled', name: 'Not hired' },
  ]);
  assert.deepEqual(s.map((c) => c.name), ['New', 'Old', 'New Intern']);
  assert.deepEqual(s.map((c) => c.id), ['sample-b', 'sample-a', 'sample-0']);
  assert.equal(welcomeSamples([]).length, 3);
}

// addDays crosses month and year ends
assert.equal(addDays('2026-12-31', 1), '2027-01-01');
assert.equal(addDays('2026-03-01', -1), '2026-02-28');
assert.equal(addDays('2026-12-15', 0), '2026-12-15');

console.log('candidateVisibility: all checks passed');
