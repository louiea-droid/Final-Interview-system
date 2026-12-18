// Run with: node src/lib/bulletin.test.js
import assert from 'node:assert/strict';

import {
  BULLETIN_KINDS, birthdaysOn, bulletinItems, bulletinNews, liveAlbums, normalizeBulletins, recentHires,
  sampleItems, showsInBulletin, showsInStrip, albumEnded, movePhoto, normalizeRotation, nextRotationBoard, boardHasContent, nextItemId,
} from './bulletin.js';

assert.deepEqual(BULLETIN_KINDS, ['birthdays', 'hires', 'news', 'photos']);

// strip / bulletin placement; missing = strip
assert.equal(showsInStrip({}), true);
assert.equal(showsInBulletin({}), false);
assert.equal(showsInStrip({ show_in: 'bulletin' }), false);
assert.equal(showsInBulletin({ show_in: 'both' }), true);
assert.equal(showsInStrip({ show_in: 'both' }), true);

const staff = [
  { id: 'a', name: 'Ana', birthday: '12-18', active: true },
  { id: 'b', name: 'Ben', birthday: '12-19' }, // Saturday
  { id: 'c', name: 'Cy', birthday: '12-20' }, // Sunday
  { id: 'd', name: 'Di', birthday: '12-18', active: false },
  { id: 'e', name: 'Ed', birthday: null },
  { id: 'f', name: 'Fe', birthday: '02-29' },
];
// 2026-12-18 is a Friday
assert.deepEqual(birthdaysOn(staff, '2026-12-18').map((x) => [x.person.id, x.label]), [['a', null], ['b', 'Saturday'], ['c', 'Sunday']]);
assert.deepEqual(birthdaysOn(staff, '2026-12-19').map((x) => [x.person.id, x.label]), [['b', null]]); // Saturday still shows its own
assert.deepEqual(birthdaysOn(staff, '2027-02-28').map((x) => x.person.id), ['f']); // non-leap, Sunday
assert.deepEqual(birthdaysOn(staff, '2027-02-26').map((x) => [x.person.id, x.label]), [['f', 'Sunday']]); // Friday covers Sun 28th
assert.deepEqual(birthdaysOn(staff, '2028-02-28').map((x) => x.person.id), []); // leap year: waits for the 29th
assert.deepEqual(birthdaysOn(staff, '2028-02-29').map((x) => x.person.id), ['f']);

const hires = [
  { id: 'h1', status: 'Hired', start_date: '2026-12-18', name: 'Zed' },
  { id: 'h2', status: 'Hired', start_date: '2026-12-12', name: 'Amy' }, // 6 days ago: in
  { id: 'h3', status: 'Hired', start_date: '2026-12-11', name: 'Old' }, // 7 days ago: out
  { id: 'h4', status: 'Hired', start_date: '2026-12-19', name: 'Future' }, // out
  { id: 'h5', status: 'Hired', start_date: '2026-12-18', name: 'Off', show_on_welcome: false },
  { id: 'h6', status: 'Scheduled', start_date: '2026-12-18', name: 'NotHired' },
  { id: 'h7', status: 'Hired', start_date: '2026-12-18', name: 'Amos' },
];
assert.deepEqual(recentHires(hires, '2026-12-18').map((c) => c.id), ['h7', 'h1', 'h2']); // newest start first, then name
const many = Array.from({ length: 14 }, (_, i) => ({ id: `m${i}`, status: 'Hired', start_date: '2026-12-18', name: `P${i}` }));
assert.equal(recentHires(many, '2026-12-18').length, 10);

assert.deepEqual(
  liveAlbums(
    [
      { id: 'x', photos: [{ url: 'p' }], show_until: '2026-12-18' },
      { id: 'y', photos: [{ url: 'p' }], show_until: '2026-12-17' },
      { id: 'z', photos: [], show_until: null },
      { id: 'w', photos: [{ url: 'p' }], active: false },
    ],
    '2026-12-18'
  ).map((a) => a.id),
  ['x']
);

// news: bulletin-placed, switched on, newest first, max 6
const news = Array.from({ length: 8 }, (_, i) => ({ id: `n${i}`, message: 'm', show_in: 'both', created_at: `2026-12-0${i + 1}` }));
assert.deepEqual(bulletinNews([...news, { id: 'off', show_in: 'both', active: false }]).map((a) => a.id), ['n7', 'n6', 'n5', 'n4', 'n3', 'n2']);

const items = bulletinItems(
  { birthdays: true, hires: false, news: true, photos: true },
  {
    staff,
    candidates: hires,
    announcements: [
      { id: 'n1', message: 'Hi', show_in: 'both', created_at: '2026-12-01' },
      { id: 'n2', message: 'Strip only' },
    ],
    albums: [{ id: 'al', title: 'Party', photos: Array.from({ length: 10 }, (_, i) => ({ url: `u${i}` })), created_at: '2026-12-02' }],
  },
  '2026-12-18 09:00'
);
assert.deepEqual(items.map((i) => i.id).slice(0, 4), ['birthday-a', 'birthday-b', 'birthday-c', 'news-n1']);
assert.equal(items.filter((i) => i.type === 'photo').length, 8); // cap 8 per album
assert.deepEqual(items.at(-1), { type: 'photo', id: 'photo-al-7', title: 'Party', url: 'u7' });
assert.deepEqual(items[3], { type: 'news', id: 'news-n1', headline: '', message: 'Hi', photo_url: null, photo_crop: null });
// missing data lists are fine
assert.deepEqual(bulletinItems({ birthdays: true, hires: true, news: true, photos: true }, {}, '2026-12-18 09:00'), []);

// samples: one per ticked kind
assert.deepEqual(sampleItems({ birthdays: true, hires: false, news: true, photos: false }).map((i) => i.id), ['sample-birthdays', 'sample-news']);

// normaliser
assert.deepEqual(normalizeBulletins(undefined), []);
const [b] = normalizeBulletins([{ id: 'b1', x: 50, y: 50, width: 40, height: 60, shows: 'junk', seconds: 999 }]);
assert.deepEqual(b.shows, { birthdays: true, hires: true, news: true, photos: true });
assert.equal(b.seconds, 60);
assert.equal(b.visible, true);
assert.equal(b.stroke.width, 1);
assert.equal(normalizeBulletins([{ id: 'b2', shows: { news: false } }])[0].shows.news, false);
assert.equal(normalizeBulletins([{ id: 'b3', seconds: 'x' }])[0].seconds, 8);
assert.equal(normalizeBulletins([{ id: 'b4', width: 1 }])[0].width, 5);
assert.equal(normalizeBulletins([{ x: 1 }]).length, 0); // no id: dropped

// albums: ended only once show_until is before today; no end date never ends
assert.equal(albumEnded({ show_until: '2026-12-17' }, '2026-12-18'), true);
assert.equal(albumEnded({ show_until: '2026-12-18' }, '2026-12-18'), false);
assert.equal(albumEnded({ show_until: null }, '2026-12-18'), false);

// reorder: swaps with a neighbour, stays put at either end
assert.deepEqual(movePhoto(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c']);
assert.deepEqual(movePhoto(['a', 'b', 'c'], 2, -1), ['a', 'c', 'b']);
assert.deepEqual(movePhoto(['a', 'b'], 0, -1), ['a', 'b']);
assert.deepEqual(movePhoto(['a', 'b'], 1, 1), ['a', 'b']);

// TV rotation settings
assert.deepEqual(normalizeRotation(undefined), { enabled: false, steps: [{ board: 'candidates', seconds: 60 }, { board: 'bulletin', seconds: 30 }] });
assert.deepEqual(normalizeRotation({ enabled: true, steps: [{ board: 'x', seconds: 5 }, { board: 'welcome', seconds: 5 }, { board: 'welcome', seconds: 90 }] }),
  { enabled: true, steps: [{ board: 'welcome', seconds: 10 }] });
assert.equal(normalizeRotation({ steps: [{ board: 'bulletin', seconds: 9999 }] }).steps[0].seconds, 600);
assert.equal(normalizeRotation({ steps: [{ board: 'bulletin', seconds: 'x' }] }).steps[0].seconds, 30);
const steps = [{ board: 'candidates' }, { board: 'welcome' }, { board: 'bulletin' }];
assert.equal(nextRotationBoard(steps, 0, (b) => b !== 'welcome'), 2);
assert.equal(nextRotationBoard(steps, 2, () => true), 0);
assert.equal(nextRotationBoard(steps, 1, () => false), 0);
assert.equal(nextRotationBoard([{ board: 'bulletin' }], 0, () => true), 0);

// which boards have something to show
{
  const now = '2026-12-18 10:00';
  const emptyData = { staff: [], candidates: [], announcements: [], albums: [] };
  const bdayData = { ...emptyData, staff: [{ id: 's', name: 'Ana', birthday: '12-18', active: true }] };
  const bdayBox = normalizeBulletins([{ id: 'b', shows: { birthdays: true, hires: false, news: false, photos: false } }]);
  const settings = { hideEmptyCandidates: true, hidePastCandidates: false };
  assert.equal(boardHasContent({ board: 'bulletin', layout: { bulletins: bdayBox }, candidates: [], bulletinData: emptyData, settings, now }), false);
  assert.equal(boardHasContent({ board: 'bulletin', layout: { bulletins: bdayBox }, candidates: [], bulletinData: bdayData, settings, now }), true);
  const hiddenBox = bdayBox.map((box) => ({ ...box, visible: false }));
  assert.equal(boardHasContent({ board: 'bulletin', layout: { bulletins: hiddenBox }, candidates: [], bulletinData: bdayData, settings, now }), false);
  assert.equal(boardHasContent({ board: 'candidates', layout: { bulletins: [] }, candidates: [], bulletinData: emptyData, settings, now }), false);
  assert.equal(boardHasContent({ board: 'candidates', layout: { bulletins: bdayBox }, candidates: [], bulletinData: bdayData, settings, now }), true);
  assert.equal(boardHasContent({ board: 'candidates', layout: { bulletins: [] }, candidates: [], bulletinData: emptyData, settings: { ...settings, hideEmptyCandidates: false }, now }), true);
  const listed = [{ id: 'c', name: 'Bo', show_in_visual: true, date: '2026-12-18' }];
  assert.equal(boardHasContent({ board: 'candidates', layout: { bulletins: [] }, candidates: listed, bulletinData: emptyData, settings, now }), true);
  const starting = [{ id: 'h', name: 'Cy', status: 'Hired', start_date: '2026-12-18' }];
  assert.equal(boardHasContent({ board: 'welcome', layout: { bulletins: [] }, candidates: starting, bulletinData: emptyData, settings, now }), true);
  assert.equal(boardHasContent({ board: 'welcome', layout: { bulletins: [] }, candidates: [], bulletinData: emptyData, settings, now }), false);
  assert.equal(boardHasContent({ board: 'bulletin', layout: null, candidates: [], bulletinData: bdayData, settings, now }), false);
}

// a box steps by item id, so a re-render can never step it back
{
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.equal(nextItemId(list, 'a'), 'b');
  assert.equal(nextItemId(list, 'c'), 'a');
  assert.equal(nextItemId(list, 'gone'), 'a');
  assert.equal(nextItemId([], 'a'), null);
}
