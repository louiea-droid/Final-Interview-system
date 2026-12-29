import assert from 'node:assert/strict';
import { isPastInterview } from './candidateVisibility.js';
import { formatTime, isTime, sortByTime } from './interviewTime.js';

assert.equal(formatTime('00:05'), '12:05 AM');
assert.equal(formatTime('12:00'), '12:00 PM');
assert.equal(formatTime('13:30'), '1:30 PM');
assert.equal(formatTime(null), '');
assert.ok(!isTime('24:00') && !isTime('9:00'));

const group = [
  { id: 'none', sort_order: 4 },
  { id: 'late', sort_order: 5, interview_time: '14:00' },
  { id: 'early', sort_order: 9, interview_time: '09:00' },
];
const { ordered, changes } = sortByTime(group);
assert.deepEqual(ordered.map((c) => [c.id, c.sort_order]), [['early', 4], ['late', 5], ['none', 9]]);
assert.deepEqual(changes, [{ id: 'early', sort_order: 4 }, { id: 'none', sort_order: 9 }]);

// 60 minutes after their own time, whatever the board's "Hide at" time; past midnight too
const at = (time) => ({ interview_date: '2026-12-31', interview_time: time });
assert.equal(isPastInterview(at('09:00'), '2026-12-31 09:59', '08:00'), false);
assert.equal(isPastInterview(at('09:00'), '2026-12-31 10:00', '23:59'), true);
assert.equal(isPastInterview(at('23:30'), '2027-01-01 00:29', '23:59'), false);
assert.equal(isPastInterview(at('23:30'), '2027-01-01 00:30', '23:59'), true);
console.log('interviewTime: ok');
