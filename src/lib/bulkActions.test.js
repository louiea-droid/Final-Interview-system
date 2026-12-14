// Run with: node src/lib/bulkActions.test.js
import assert from 'node:assert/strict';

import { countByDate, statusTargets } from './bulkActions.js';

const rows = [
  { id: 'a', status: 'Scheduled', interview_date: '2026-12-14' },
  { id: 'b', status: 'Completed', interview_date: '2026-12-14' },
  { id: 'c', status: 'Hired', interview_date: '2026-12-15' },
  { id: 'd', status: 'Scheduled', interview_date: null },
];

// hired rows are never un-hired; rows already at the status aren't rewritten
assert.deepEqual(statusTargets(rows, 'Completed'), { ids: ['a', 'd'], skippedHired: 1 });
assert.deepEqual(statusTargets([], 'Completed'), { ids: [], skippedHired: 0 });

const counts = countByDate(rows);
assert.equal(counts.get('2026-12-14'), 2);
assert.equal(counts.get('2026-12-15'), 1);
assert.equal(counts.size, 2);

console.log('bulkActions: all passed');
