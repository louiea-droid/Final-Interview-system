import assert from 'node:assert/strict';
import { bulletinItems } from './bulletin.js';
import { boardCandidates, welcomeInterns } from './candidateVisibility.js';
import { publicBoardData } from './publicBoard.js';

const now = '2026-12-18 09:00'; // a Friday
const settings = { hidePastCandidates: true, hidePastTime: '23:59' };
const person = (id, more) => ({ id, name: `N${id}`, course: 'BS', photo_url: null, notes: 'secret', rating: 2, sort_order: 1, ...more });
const candidates = [
  person('shown', { interview_date: '2026-12-20', interview_time: '09:30', status: 'Scheduled' }),
  person('hidden', { interview_date: '2026-12-20', show_in_visual: false }),
  person('past', { interview_date: '2026-12-01' }),
  person('today', { interview_date: '2026-11-01', status: 'Hired', start_date: '2026-12-18', department: 'HR' }),
  person('week', { show_in_visual: false, status: 'Hired', start_date: '2026-12-12', department: 'HR' }),
  person('soon', { show_in_visual: false, status: 'Hired', start_date: '2027-01-17', department: 'HR' }),
  person('later', { show_in_visual: false, status: 'Hired', start_date: '2027-01-18', department: 'HR' }),
  person('oldhire', { interview_date: '2026-12-19', status: 'Hired', start_date: '2026-01-05', department: 'HR' }),
  person('private', { show_in_visual: false, status: 'Hired', start_date: '2026-12-18', show_on_welcome: false }),
];
const staff = [
  { id: 'b1', name: 'B1', birthday: '12-20', start_date: '2020-06-01' },
  { id: 'b2', name: 'B2', birthday: '06-06' },
  { id: 'a1', name: 'A1', birthday: '06-07', start_date: '2024-12-18' },
  { id: 'gone', name: 'Gone', birthday: '12-18', active: false },
  { id: 'fromhire', name: 'FH', candidate_id: 'oldhire', birthday: null },
];
const copy = publicBoardData(candidates, staff, settings, now);
const ids = (rows) => rows.map((r) => r.id).sort();

assert.deepEqual(ids(copy.candidates), ['oldhire', 'shown', 'soon', 'today', 'week']);
assert.deepEqual(ids(copy.staff), ['a1', 'b1', 'fromhire']);

// nothing private, and nothing undefined (Firestore refuses it)
const text = JSON.stringify(copy);
assert.ok(!text.includes('secret') && !text.includes('rating'));
const find = (list, id) => copy[list].find((r) => r.id === id);
assert.ok(!('status' in find('candidates', 'oldhire')), 'a hire outside the window looks like anyone else');
assert.ok(!('course' in find('candidates', 'week')), 'a hire not on the candidate board shares no interview details');
assert.ok(!('birthday' in find('staff', 'a1')) && !('start_date' in find('staff', 'b1')));
assert.ok([...copy.candidates, ...copy.staff].every((r) => Object.values(r).every((v) => v !== undefined)));

// the board draws the same people from the copy as from the full lists
const shows = { birthdays: true, hires: true, anniversaries: true, news: false, photos: false };
for (const at of [now, '2026-12-20 10:29', '2026-12-20 10:30', '2026-12-25 08:00', '2027-01-05 08:00', '2027-01-17 08:00']) {
  assert.deepEqual(ids(boardCandidates(copy.candidates, settings, at)), ids(boardCandidates(candidates, settings, at)), `candidates ${at}`);
  assert.deepEqual(ids(welcomeInterns(copy.candidates, at)), ids(welcomeInterns(candidates, at)), `welcome ${at}`);
  const items = (data) => bulletinItems(shows, data, at).map((i) => i.id);
  assert.deepEqual(items(copy), items({ staff, candidates }), `bulletin ${at}`);
}
console.log('publicBoard: ok');
