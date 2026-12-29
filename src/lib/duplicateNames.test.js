import assert from 'node:assert/strict';
import { findDuplicate } from './duplicateNames.js';

const saved = [
  { id: 'old', name: 'Ana Reyes', interview_date: '2026-01-02' },
  { id: 'new', name: 'ANA  REYES', interview_date: '2026-03-04' },
  { id: 'blank', name: '' },
];
const find = (names, index, rows = saved) => findDuplicate(names.map((name) => ({ name })), index, rows);

assert.equal(find([' ana reyes '], 0).candidate.id, 'new');
assert.equal(find(['Ana Reyes Cruz'], 0), null);
assert.equal(find([''], 0), null);
assert.deepEqual(find(['Ben', 'x', 'ben '], 2), { card: 1 });
assert.equal(find(['Ben', 'ben'], 0), null); // only the later card is flagged
console.log('duplicateNames: ok');
