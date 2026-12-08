// Run with: node src/lib/hiring.test.js
import assert from 'node:assert/strict';

import {
  DEPARTMENTS, addDepartment, departmentColor, departmentNameError, hirePatch, hiredSections, hiresIn, isHired,
  normalizeDepartments, recolorDepartment, removeDepartment, renameDepartment, startingDepartments, statusOnSave, unhirePatch,
} from './hiring.js';

assert.equal(isHired({ status: 'Hired' }), true);
assert.equal(isHired({ status: 'Completed' }), false);

// hirePatch: needs a valid date and a non-blank department
assert.equal(hirePatch({ status: 'Completed' }, { startDate: '', department: 'HR' }), null);
assert.equal(hirePatch({ status: 'Completed' }, { startDate: '2026-12-15', department: '  ' }), null);
assert.deepEqual(hirePatch({ status: 'Completed' }, { startDate: '2026-12-15', department: ' HR ' }), {
  status: 'Hired', status_before_hire: 'Completed', start_date: '2026-12-15', department: 'HR', show_on_welcome: true,
});
// editing an existing hire keeps the pre-hire status and the welcome switch
assert.deepEqual(
  hirePatch({ status: 'Hired', status_before_hire: 'Cancelled', show_on_welcome: false }, { startDate: '2026-12-20', department: 'Sales' }),
  { status: 'Hired', status_before_hire: 'Cancelled', start_date: '2026-12-20', department: 'Sales', show_on_welcome: false }
);
// a candidate with no status counts as Scheduled
assert.equal(hirePatch({}, { startDate: '2026-12-15', department: 'HR' }).status_before_hire, 'Scheduled');

// an already-hired row missing status_before_hire never yields undefined (Firestore rejects it)
assert.equal(hirePatch({ status: 'Hired' }, { startDate: '2026-12-15', department: 'HR' }).status_before_hire, 'Scheduled');
assert.equal(statusOnSave('Hired', { status: undefined }), 'Scheduled');

// unhirePatch restores the earlier status
assert.deepEqual(unhirePatch({ status: 'Hired', status_before_hire: 'Completed' }), {
  status: 'Completed', status_before_hire: null, start_date: null, department: null, show_on_welcome: null,
});
assert.equal(unhirePatch({ status: 'Hired' }).status, 'Scheduled');

// statusOnSave: the Edit form never changes Hired, and never writes a stale Hired
assert.equal(statusOnSave('Scheduled', { status: 'Hired' }), 'Hired');
assert.equal(statusOnSave('Hired', { status: 'Completed' }), 'Completed');
assert.equal(statusOnSave('Cancelled', { status: 'Scheduled' }), 'Cancelled');

// startingDepartments: the fixed list plus hired rows' own, trimmed, first spelling wins, sorted
{
  const list = startingDepartments([
    { status: 'Hired', department: ' LAWG' }, { status: 'Hired', department: 'lawg' },
    { status: 'Hired', department: 'apex' }, { status: 'Completed', department: 'Ops' }, { status: 'Hired' },
  ]);
  const names = list.map((d) => d.name);
  assert.equal(list.length, DEPARTMENTS.length + 1, 'LAWG added once, apex folds into APEX');
  assert.ok(names.includes('LAWG') && names.includes('APEX') && !names.includes('apex') && !names.includes('Ops'));
  assert.deepEqual(names, [...names].sort((x, y) => x.localeCompare(y)));
  assert.equal(departmentColor('LAWG', list), null, 'a used-only department is grey');
}

// list edits: add, rename (keeps colour), remove; bad entries dropped; duplicate names refused
{
  let list = normalizeDepartments([{ name: 'Ops', bg: '#000000', fg: '#ffffff' }, { name: ' ops ' }, { name: '' }, null, { name: 'Zed', bg: 'red', fg: '#fff' }]);
  assert.deepEqual(list, [{ name: 'Ops', bg: '#000000', fg: '#ffffff' }, { name: 'Zed', bg: null, fg: null }]);
  list = addDepartment(list, ' Admin ');
  assert.deepEqual(list.map((d) => d.name), ['Admin', 'Ops', 'Zed']);
  list = renameDepartment(list, 'Ops', 'Operations');
  assert.deepEqual(departmentColor('operations', list), ['#000000', '#ffffff']);
  assert.deepEqual(removeDepartment(list, 'Zed').map((d) => d.name), ['Admin', 'Operations']);
  assert.deepEqual(departmentColor('Zed', recolorDepartment(list, 'Zed', '#112233', '#ffffff')), ['#112233', '#ffffff']);
  assert.equal(departmentColor('Zed', recolorDepartment(list, 'Zed', '#112233', 'nope')), null, 'a bad colour leaves it grey');
  assert.equal(departmentNameError(list, ' admin', 'Zed'), '"admin" is already in the list.');
  assert.equal(departmentNameError(list, 'ADMIN', 'Admin'), '', 'changing only the capitals is fine');
  assert.equal(departmentNameError(list, '  ', 'Admin'), 'Type a department name.');
  assert.deepEqual(
    hiresIn([{ id: 1, status: 'Hired', department: ' ops' }, { id: 2, status: 'Scheduled', department: 'Ops' }, { id: 3, status: 'Hired', department: 'Opsx' }], 'Ops').map((r) => r.id),
    [1]
  );
}

// hiredSections: today's starters by name; the rest newest start first, then name
const rows = [
  { id: 'a', name: 'Zed', status: 'Hired', start_date: '2026-12-07' },
  { id: 'b', name: 'Amy', status: 'Hired', start_date: '2026-12-07' },
  { id: 'c', name: 'Cal', status: 'Hired', start_date: '2026-12-01' },
  { id: 'd', name: 'Dee', status: 'Hired', start_date: '2026-12-20' },
  { id: 'e', name: 'Eve', status: 'Completed', start_date: '2026-12-07' },
];
const s = hiredSections(rows, '2026-12-07 09:00');
assert.deepEqual(s.today.map((c) => c.id), ['b', 'a']);
assert.deepEqual(s.others.map((c) => c.id), ['d', 'c']);
assert.deepEqual(
  hiredSections([...rows, { id: 'n', status: 'Hired', start_date: '2026-12-07' }], '2026-12-07 09:00').today.map((c) => c.id),
  ['n', 'b', 'a'],
  'a nameless row sorts first instead of crashing'
);

// departmentColor: case and spaces ignored; unknown departments get null
assert.equal(DEPARTMENTS.length, 32);
assert.deepEqual(departmentColor(' ronin biologics '), ['#7a1010', '#ffffff']);
assert.equal(departmentColor('LAWG'), null);
assert.equal(departmentColor(undefined), null);

console.log('hiring: all checks passed');
