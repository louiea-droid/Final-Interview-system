import assert from 'node:assert/strict';
import { layoutKey, normalizeBoard, templatesForBoard, boardFromSearch, historyForBoard, welcomeSeed, bulletinSeed, BOARDS, BOARD_LABELS, BOX_LABELS, EMPTY_TEXT, DETAIL_FIELD } from './boards.js';

assert.deepEqual(BOARDS, ['candidates', 'welcome', 'bulletin']);
assert.equal(normalizeBoard('bulletin'), 'bulletin');
assert.equal(BOARD_LABELS.bulletin, 'Bulletin board');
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


// the Bulletin board starts from the candidate board's look: heading changed,
// the candidates box and strip hidden, three bulletin boxes (feature + rail)
const look = {
  texts: [{ id: 'heading', text: 'Final Interview\nApplicants' }],
  candidates: { visible: true, x: 68 },
  announcements: { visible: true },
  bulletins: [],
  layerOrder: [{ kind: 'logo', id: null }],
};
const bulletin = bulletinSeed(look);
assert.equal(bulletin.texts[0].text, 'Bulletin board');
assert.equal(bulletin.candidates.visible, false);
assert.equal(bulletin.announcements.visible, false);
assert.deepEqual(bulletin.bulletins.map((b) => b.id), ['bulletin-feature', 'bulletin-birthdays', 'bulletin-hires']);
assert.deepEqual(bulletin.bulletins[0].shows, { birthdays: false, anniversaries: false, hires: false, news: true, photos: true });
assert.deepEqual(bulletin.bulletins[1].shows, { birthdays: true, anniversaries: false, hires: false, news: false, photos: false });
assert.deepEqual(bulletin.bulletins[2].shows, { birthdays: false, anniversaries: false, hires: true, news: false, photos: false });
assert.deepEqual([bulletin.bulletins[0].x, bulletin.bulletins[0].width], [35, 62]);
assert.deepEqual(bulletin.layerOrder.slice(-3).map((e) => [e.kind, e.id]), [
  ['bulletin', 'bulletin-feature'], ['bulletin', 'bulletin-birthdays'], ['bulletin', 'bulletin-hires'],
]);
assert.equal(look.candidates.visible, true, 'input untouched');
console.log('boards ok');

// only the logo and heading carry over; the heading moves to the top so the boxes have room
const busy = bulletinSeed({
  ...look,
  texts: [{ id: 'heading', text: 'x', x: 27, y: 36 }, { id: 'clock', text: '{time}' }],
  shapes: [{ id: 's1' }], images: [{ id: 'i1' }], videos: [{ id: 'v1' }], dividers: [{ id: 'd1' }],
  layerOrder: [{ kind: 'logo', id: null }, { kind: 'text', id: 'heading' }, { kind: 'text', id: 'clock' }, { kind: 'shape', id: 's1' }],
});
assert.deepEqual(busy.texts.map((t) => [t.id, t.x, t.y]), [['heading', 50, 12]]);
assert.deepEqual([busy.shapes, busy.images, busy.videos, busy.dividers], [[], [], [], []]);
assert.deepEqual(busy.layerOrder.slice(0, 2).map((e) => e.id), [null, 'heading']);
assert.equal(busy.layerOrder.length, 5);

// templates: each board's own, plus older ones saved before templates had a board (shown on every board)
const tpls = [{ id: 'a', board: 'welcome' }, { id: 'b' }, { id: 'c', board: 'candidates' }, { id: 'd', board: 'junk' }];
assert.deepEqual(templatesForBoard(tpls, 'welcome').own.map((t) => t.id), ['a']);
assert.deepEqual(templatesForBoard(tpls, 'welcome').older.map((t) => t.id), ['b', 'd']);
assert.deepEqual(templatesForBoard(tpls, 'bulletin').own, []);
assert.deepEqual(templatesForBoard([], 'candidates'), { own: [], older: [] });
