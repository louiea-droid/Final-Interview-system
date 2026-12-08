import assert from 'node:assert/strict';
import { layoutKey, normalizeBoard, boardFromSearch, historyForBoard, welcomeSeed, BOARDS, BOARD_LABELS, BOX_LABELS, EMPTY_TEXT, DETAIL_FIELD } from './boards.js';

assert.deepEqual(BOARDS, ['candidates', 'welcome']);
assert.equal(normalizeBoard('welcome'), 'welcome');
assert.equal(normalizeBoard('nope'), 'candidates');
assert.equal(normalizeBoard(undefined), 'candidates');
assert.equal(boardFromSearch('?board=welcome&export=1'), 'welcome');
assert.equal(boardFromSearch(''), 'candidates');

const entries = [{ id: 1 }, { id: 2, board: 'welcome' }, { id: 3, board: 'candidates' }];
assert.deepEqual(historyForBoard(entries, 'candidates').map((e) => e.id), [1, 3]);
assert.deepEqual(historyForBoard(entries, 'welcome').map((e) => e.id), [2]);

const base = { texts: [{ id: 'heading', text: 'Final Interview\nApplicants' }, { id: 'x', text: 'keep' }] };
const seeded = welcomeSeed(base);
assert.equal(seeded.texts[0].text, 'Welcome to the team');
assert.equal(seeded.texts[1].text, 'keep');
assert.equal(base.texts[0].text, 'Final Interview\nApplicants', 'input untouched');

assert.equal(BOARD_LABELS.welcome, 'Welcome board');
assert.equal(BOX_LABELS.welcome, 'Interns box');
assert.equal(EMPTY_TEXT.welcome, 'No new interns today.');
assert.equal(DETAIL_FIELD.welcome, 'department');
// layoutKey: key order doesn't matter, values and array order do
assert.equal(layoutKey({ a: 1, b: { c: [1, 2], d: 2 } }), layoutKey({ b: { d: 2, c: [1, 2] }, a: 1 }));
assert.notEqual(layoutKey({ a: [1, 2] }), layoutKey({ a: [2, 1] }));
assert.notEqual(layoutKey({ a: 1 }), layoutKey({ a: 2 }));
console.log('boards ok');
