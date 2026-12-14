// Run with: node src/lib/dashboardStats.test.js
import assert from 'node:assert/strict';

import { hiresByDepartment, hiresByMonth, interviewsThisWeek, weekRange } from './dashboardStats.js';

const rows = [
  { status: 'Hired', start_date: '2026-12-01', department: 'IT', interview_date: '2026-11-20' },
  { status: 'Hired', start_date: '2026-12-15', department: 'HR', interview_date: '2026-12-14' },
  { status: 'Hired', start_date: '2026-07-01', department: 'IT' },
  { status: 'Hired', start_date: '2026-06-30', department: '' }, // outside 6 months, no department
  { status: 'Scheduled', start_date: '2026-12-02', department: 'IT', interview_date: '2026-12-20' },
  { status: 'Completed', interview_date: '2026-12-21' },
];

// 6 months ending December, across nothing odd; only hires count
const months = hiresByMonth(rows, '2026-12-15');
assert.deepEqual(months.map((m) => m.key), ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
assert.deepEqual(months.map((m) => m.count), [1, 0, 0, 0, 0, 2]);
assert.equal(months[0].label, 'Jul 2026');
// crossing a year boundary
assert.deepEqual(hiresByMonth([], '2027-02-03', 3).map((m) => m.key), ['2026-12', '2027-01', '2027-02']);

assert.deepEqual(hiresByDepartment(rows), [{ name: 'IT', count: 2 }, { name: 'HR', count: 1 }]);

// Tue 2026-12-15 -> Mon 14 .. Sun 20; a Sunday belongs to the week before it
assert.deepEqual(weekRange('2026-12-15'), { start: '2026-12-14', end: '2026-12-20' });
assert.deepEqual(weekRange('2026-12-20'), { start: '2026-12-14', end: '2026-12-20' });
assert.deepEqual(weekRange('2026-12-14'), { start: '2026-12-14', end: '2026-12-20' });
assert.equal(interviewsThisWeek(rows, '2026-12-15'), 2);

console.log('dashboardStats: all passed');
