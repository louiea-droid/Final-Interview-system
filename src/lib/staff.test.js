// Run with: node src/lib/staff.test.js
import assert from 'node:assert/strict';

import { hiresToBackfill, nameKey, parseBirthday, parseStaffCsv, planImport, staffFor, staffFromHire, staffSyncAction } from './staff.js';

assert.equal(parseBirthday('03-05'), '03-05');
assert.equal(parseBirthday('3-5'), '03-05');
assert.equal(parseBirthday('1990-03-05'), '03-05');
assert.equal(parseBirthday('3/5/1990'), '03-05'); // M/D/YYYY (US, as Excel exports)
assert.equal(parseBirthday('3/5'), '03-05');
assert.equal(parseBirthday('Mar 5'), '03-05');
assert.equal(parseBirthday('March 5, 1990'), '03-05');
assert.equal(parseBirthday('5 March'), '03-05');
assert.equal(parseBirthday('02-29'), '02-29');
assert.equal(parseBirthday('02-30'), null);
assert.equal(parseBirthday('13-01'), null);
assert.equal(parseBirthday(''), null);
assert.equal(parseBirthday('soon'), null);

assert.equal(nameKey('  Ana   REYES '), 'ana reyes');

const csv = '\uFEFFFull Name,Dept,Date of Birth\r\n"Cruz, Ben",Finance,3/5/1990\r\nAna Reyes,Marketing,\r\nBad Date,HR,someday\r\n\r\n';
const parsed = parseStaffCsv(csv);
assert.deepEqual(parsed.rows, [
  { name: 'Cruz, Ben', department: 'Finance', birthday: '03-05' },
  { name: 'Ana Reyes', department: 'Marketing', birthday: null },
  { name: 'Bad Date', department: 'HR', birthday: null },
]);
assert.deepEqual(parsed.errors, [{ line: 4, reason: 'Birthday "someday" not understood: Bad Date added without one' }]);
assert.deepEqual(parseStaffCsv('foo,bar\n1,2').errors, [{ line: 1, reason: 'No "name" column' }]);
// escaped quotes inside a quoted field
assert.equal(parseStaffCsv('name\n"Jo ""JJ"" Lim"').rows[0].name, 'Jo "JJ" Lim');

const existing = [{ id: 's1', name: 'Ana Reyes', department: 'Marketing', birthday: null }];
assert.deepEqual(
  planImport(existing, [
    { name: 'ana  reyes', department: 'Marketing', birthday: '07-01' },
    { name: 'Ben Cruz', department: 'Finance', birthday: null },
  ]),
  {
    creates: [{ name: 'Ben Cruz', department: 'Finance', birthday: null, start_date: null, active: true }],
    updates: [{ id: 's1', patch: { birthday: '07-01' } }],
  }
);
// empty cells never wipe stored values; identical rows produce no update
assert.deepEqual(planImport(existing, [{ name: 'Ana Reyes', department: '', birthday: null }]), { creates: [], updates: [] });
// the same new name twice in one file creates one person
assert.equal(planImport([], [{ name: 'X', department: '', birthday: null }, { name: 'x', department: 'HR', birthday: null }]).creates.length, 1);

const cand = { id: 'c1', name: 'Ben Cruz', photo_url: 'u', photo_crop: { x: 0, y: 0, width: 100, height: 100 } };
assert.deepEqual(staffFromHire(cand, { department: 'Finance' }), {
  name: 'Ben Cruz', department: 'Finance', photo_url: 'u', photo_crop: cand.photo_crop,
  candidate_id: 'c1', auto: true, active: true, birthday: null, start_date: null,
});
assert.deepEqual(
  hiresToBackfill(
    [{ id: 'c1', status: 'Hired' }, { id: 'c2', status: 'Hired' }, { id: 'c3', status: 'Scheduled' }],
    [{ candidate_id: 'c1' }]
  ).map((c) => c.id),
  ['c2']
);

// what a hire / undo does to the Staff list
const hireP = { status: 'Hired', department: 'Finance' };
assert.deepEqual(staffSyncAction(cand, hireP, null), { type: 'insert', values: staffFromHire(cand, hireP) });
const undoP = { status: 'Scheduled', department: null };
assert.deepEqual(staffSyncAction(cand, undoP, { id: 's9', candidate_id: cand.id, auto: true, birthday: null, name: cand.name, photo_url: cand.photo_url }), { type: 'delete', id: 's9' });
assert.equal(staffSyncAction(cand, undoP, { id: 's9', candidate_id: cand.id, auto: true, birthday: '01-02' }), null); // birthday added: keep
assert.equal(staffSyncAction(cand, undoP, { id: 's9', birthday: null }), null);                // imported, not auto: keep
assert.equal(staffSyncAction(cand, undoP, null), null);

// Excel saves typed dates as "5-Mar" / "05-Mar-90"; slashes with the year first too
assert.equal(parseBirthday('5-Mar'), '03-05');
assert.equal(parseBirthday('05-Mar-90'), '03-05');
assert.equal(parseBirthday('5-Mar-1990'), '03-05');
assert.equal(parseBirthday('Mar-05'), '03-05');
assert.equal(parseBirthday('1990/03/05'), '03-05');

// "Birthdate" / "Bday" headers; an unreadable birthday keeps the person (birthday empty) with a note
{
  const out = parseStaffCsv('Name,Birthdate\nAna,5-Mar\nBo,someday\n');
  assert.deepEqual(out.rows.map((r) => [r.name, r.birthday]), [['Ana', '03-05'], ['Bo', null]]);
  assert.equal(out.errors.length, 1);
  assert.match(out.errors[0].reason, /someday/);
  assert.equal(parseStaffCsv('Name,Bday\nAna,Mar 5\n').rows[0].birthday, '03-05');
  const noColumn = parseStaffCsv('Name,Team\nAna,HR\n');
  assert.equal(noColumn.rows.length, 1);
  assert.match(noColumn.errors[0].reason, /No birthday column/);
}

// Edit hire on a linked entry: department only; never overwrites the Staff name or photo
{
  const hired = { id: 'c7', name: 'Ben Cruz', photo_url: 'cand.jpg', photo_crop: null };
  const p = { status: 'Hired', department: 'Finance' };
  assert.deepEqual(staffSyncAction(hired, p, { id: 's9', candidate_id: 'c7', name: 'Benjamin Cruz', photo_url: 'mine.jpg' }), {
    type: 'update', id: 's9', values: { department: 'Finance', candidate_id: 'c7' },
  });
  // a Staff entry with no photo picks up the candidate's
  assert.deepEqual(staffSyncAction(hired, p, { id: 's9', candidate_id: 'c7', photo_url: null }), {
    type: 'update', id: 's9', values: { department: 'Finance', candidate_id: 'c7', photo_url: 'cand.jpg', photo_crop: null },
  });
  // undo never deletes an entry that only matched by name
  assert.equal(staffSyncAction(hired, { status: 'Scheduled' }, { id: 's3', auto: true, birthday: null }), null);
}

// a hire matches an imported (unlinked) entry by name instead of adding a second one
{
  const staff = [
    { id: 's1', name: 'ben  cruz', candidate_id: null },
    { id: 's2', name: 'Ana Reyes', candidate_id: 'c2' },
  ];
  assert.equal(staffFor({ id: 'c7', name: 'Ben Cruz' }, staff).id, 's1');
  assert.equal(staffFor({ id: 'c2', name: 'Someone' }, staff).id, 's2');
  assert.equal(staffFor({ id: 'c9', name: 'Ana Reyes' }, staff), null); // linked to someone else
  assert.equal(staffFor({ id: 'c8', name: 'Nobody' }, staff), null);
}

// undoing a hire keeps an auto-made entry the admin has since edited (photo or name)
{
  const hired = { id: 'c7', name: 'Ben Cruz', photo_url: 'cand.jpg' };
  const undo = { status: 'Scheduled' };
  const entry = { id: 's9', candidate_id: 'c7', auto: true, birthday: null, name: 'Ben Cruz', photo_url: 'cand.jpg' };
  assert.deepEqual(staffSyncAction(hired, undo, entry), { type: 'delete', id: 's9' });
  assert.equal(staffSyncAction(hired, undo, { ...entry, photo_url: 'mine.jpg' }), null);
  assert.equal(staffSyncAction(hired, undo, { ...entry, name: 'Benjamin Cruz' }), null);
  assert.deepEqual(staffSyncAction({ ...hired, photo_url: null }, undo, { ...entry, photo_url: null }), { type: 'delete', id: 's9' });
}

// a retried import, planned against the live list, doesn't add the people who already made it in
{
  const rows = [{ name: 'Ana Reyes', department: 'HR', birthday: '03-05' }, { name: 'Bo Lim', department: '', birthday: null }];
  const afterFirstTry = [{ id: 's1', name: 'Ana Reyes', department: 'HR', birthday: '03-05' }];
  assert.deepEqual(planImport(afterFirstTry, rows), { creates: [{ name: 'Bo Lim', department: '', birthday: null, start_date: null, active: true }], updates: [] });
}

// start dates: a full date, or nothing
{
  const { parseStartDate, parseStaffCsv: parse, planImport: plan, staffSyncAction: sync } = await import('./staff.js');
  assert.equal(parseStartDate('2024-03-05'), '2024-03-05');
  assert.equal(parseStartDate('3/5/2024'), '2024-03-05');
  assert.equal(parseStartDate('3/5/24'), '2024-03-05');
  assert.equal(parseStartDate('Mar 5, 2024'), '2024-03-05');
  assert.equal(parseStartDate('5 March 2024'), '2024-03-05');
  assert.equal(parseStartDate('5-Mar-99'), '1999-03-05');
  assert.equal(parseStartDate('Mar 5'), null);
  assert.equal(parseStartDate('2/29/2023'), null);
  const { rows, errors } = parse('name,start date\nAna,3/5/2024\nBen,soon\nCy,');
  assert.deepEqual(rows.map((r) => r.start_date), ['2024-03-05', undefined, undefined]);
  assert.equal(errors.filter((e) => e.reason.startsWith('Start date')).length, 1);
  const { updates } = plan([{ id: '1', name: 'Ana', start_date: '2020-01-01' }, { id: '2', name: 'Cy', start_date: '2020-01-01' }], rows);
  assert.deepEqual(updates, [{ id: '1', patch: { start_date: '2024-03-05' } }]);
  const patch = { status: 'Hired', start_date: '2026-12-18', department: 'HR' };
  assert.equal(sync({ id: 'c', name: 'A' }, patch, null).values.start_date, '2026-12-18');
  assert.equal(sync({ id: 'c', name: 'A' }, patch, { id: 's', candidate_id: 'c', start_date: '2025-01-01' }).values.start_date, '2026-12-18');
  assert.ok(!('start_date' in sync({ id: 'c', name: 'A' }, patch, { id: 's', start_date: '2019-01-01' }).values));
}
