// Run with: node src/lib/uploadSubmissions.test.js
import assert from 'node:assert/strict';

import {
  LINK_CODE_LENGTH,
  MAX_BYTES,
  MAX_PHOTOS,
  needsShrink,
  canSend,
  cardFromFile,
  cardProblem,
  checkSelection,
  fitLongSide,
  isLinkCode,
  makeLinkCode,
  markUploaded,
  storedUpload,
  pendingRows,
  remainingAfterFailure,
  stageAfterSendError,
  submissionDoc,
  submissionPath,
} from './uploadSubmissions.js';

const CHARSET = 'abcdefghjkmnpqrstuvwxyz23456789';
const file = (name, type = 'image/png') => ({ name, type });

// link codes
const code = makeLinkCode((bytes) => bytes.forEach((_, i) => { bytes[i] = (i * 37) % 256; }));
assert.equal(code.length, LINK_CODE_LENGTH);
assert.equal(LINK_CODE_LENGTH, 20);
assert.ok([...code].every((c) => CHARSET.includes(c)));
assert.equal(isLinkCode(code), true);
assert.equal(isLinkCode(makeLinkCode()), true);
assert.equal(isLinkCode('abc'), false);
assert.equal(isLinkCode('0bcdefghjkmnpqrstuvw'), false);
assert.equal(isLinkCode('Obcdefghjkmnpqrstuvw'), false);
assert.equal(isLinkCode('a/cdefghjkmnpqrstuvw'), false);
assert.equal(isLinkCode(undefined), false);

// selection
assert.equal(MAX_PHOTOS, 30);
const many = Array.from({ length: 31 }, (_, i) => file(`p${i}.png`));
const picked = checkSelection(many);
assert.equal(picked.accepted.length, 30);
assert.deepEqual(picked.rejected, [{ name: 'p30.png', reason: 'limit' }]);
assert.deepEqual(checkSelection([file('a.heic', 'image/heic')]).rejected, [{ name: 'a.heic', reason: 'type' }]);
// already holding some cards: the limit counts them
assert.equal(checkSelection([file('x.png')], 30).rejected[0].reason, 'limit');

// cards
const gelen = cardFromFile(file('GELEN A. REVILLA     BS SECONDARY EDUCATION .png'));
assert.equal(gelen.name, 'GELEN A. REVILLA');
assert.equal(gelen.course, 'BS SECONDARY EDUCATION');
assert.ok(gelen.localId);
const camera = cardFromFile(file('IMG_2041.jpg', 'image/jpeg'));
assert.equal(camera.name, '');
assert.equal(camera.course, '');

assert.equal(cardProblem({ name: '  ', course: '' }), 'name-missing');
assert.equal(cardProblem({ name: 'a'.repeat(121), course: '' }), 'name-long');
assert.equal(cardProblem({ name: 'Ana', course: 'c'.repeat(161) }), 'course-long');
assert.equal(cardProblem({ name: 'Ana', course: '' }), null);

assert.equal(canSend([gelen], '2026-12-03'), true);
assert.equal(canSend([gelen], ''), false);
assert.equal(canSend([gelen], '2026-12'), false);
assert.equal(canSend([], '2026-12-03'), false);
assert.equal(canSend([gelen, camera], '2026-12-03'), false);

// stored shape
assert.equal(submissionPath('abc', 'id1', file('x.jpeg', 'image/jpeg')), 'submissions/abc/id1.jpg');
assert.equal(submissionPath('abc', 'id1', file('x', 'image/webp')), 'submissions/abc/id1.webp');
assert.equal(submissionPath('abc', 'id1', file('x', 'image/png')), 'submissions/abc/id1.png');
assert.deepEqual(
  submissionDoc({ file: file('orig name.png'), name: '  Ana Reyes ', course: ' BSIT ' }, { code: 'abc', date: '2026-12-03', path: 'submissions/abc/id1.png' }),
  { name: 'Ana Reyes', course: 'BSIT', interview_date: '2026-12-03', photo_path: 'submissions/abc/id1.png', file_name: 'orig name.png', code: 'abc' }
);

// a very long "NAME  COURSE" file name is cut to what the rules accept (200)
const longName = `${'N'.repeat(120)}  ${'C'.repeat(160)}.png`;
assert.equal(
  submissionDoc({ file: file(longName), name: 'Ana', course: '' }, { code: 'abc', date: '2026-12-03', path: 'p' }).file_name.length,
  200
);

// the rules need size < 10 MB, so exactly 10 MB gets shrunk too
assert.equal(needsShrink(MAX_BYTES), true);
assert.equal(needsShrink(MAX_BYTES - 1), false);

// resize
assert.deepEqual(fitLongSide(4000, 3000, 2400), { width: 2400, height: 1800 });
assert.deepEqual(fitLongSide(3000, 4000, 2400), { width: 1800, height: 2400 });
assert.deepEqual(fitLongSide(800, 600, 2400), { width: 800, height: 600 });

// a half-failed send keeps only the unsent cards
const [a, b, c] = [{ localId: 'a' }, { localId: 'b' }, { localId: 'c' }];
assert.deepEqual(remainingAfterFailure([a, b, c], new Set(['a'])), [b, c]);

// a refused send only means "link off" when the link really is off
const denied = { code: 'permission-denied' };
assert.equal(await stageAfterSendError(denied, async () => false), 'inactive');
assert.equal(await stageAfterSendError({ code: 'storage/unauthorized' }, async () => false), 'inactive');
assert.equal(await stageAfterSendError(denied, async () => true), 'form');
assert.equal(await stageAfterSendError(denied, async () => { throw new Error('offline'); }), 'form');
assert.equal(await stageAfterSendError({ code: 'unavailable' }, async () => false), 'form');

// a photo that reached Storage before its record failed is reused on retry, not uploaded twice
const fresh = { localId: 'f' };
assert.equal(storedUpload(fresh), null);
const marked = markUploaded([fresh, { localId: 'g' }], 'f', { id: 'id1', path: 'submissions/abc/id1.png' });
assert.deepEqual(storedUpload(marked[0]), { id: 'id1', path: 'submissions/abc/id1.png' });
assert.equal(storedUpload(marked[1]), null);
// and it survives the "keep the unsent cards" step
assert.deepEqual(storedUpload(remainingAfterFailure(marked, new Set(['g']))[0]), { id: 'id1', path: 'submissions/abc/id1.png' });

// opening the same upload twice doesn't add a second row
assert.deepEqual(pendingRows([{ submission_id: 'a' }, { submission_id: undefined }], ['a', 'b']), ['b']);

console.log('uploadSubmissions tests passed');
