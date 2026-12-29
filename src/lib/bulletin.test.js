// Run with: node src/lib/bulletin.test.js
import assert from 'node:assert/strict';

import {
  birthdayHeading,
  labelCss,
  normalizeLabelStyle,
  DEFAULT_BIRTHDAY_TITLE,
  BULLETIN_KINDS, anniversariesOn, anniversaryText, withStartDates, birthdaysOn, bulletinItems, bulletinNews, liveAlbums, normalizeBulletins, recentHires,
  sampleItems, groupsBirthdays, birthdayGrid, birthdayDate, birthdayCellLook, showsInBulletin, showsInStrip, albumEnded, movePhoto, normalizeRotation, nextRotationBoard, boardHasContent, nextItemId,
} from './bulletin.js';

assert.deepEqual(BULLETIN_KINDS, ['birthdays', 'anniversaries', 'hires', 'news', 'photos']);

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

// anniversaries: whole years, never the first day; weekend ones on Friday; hire dates fill in
const starters = [
  { id: 'two', name: 'Two', start_date: '2024-12-18' },
  { id: 'sat', name: 'Sat', start_date: '2025-12-19' },
  { id: 'new', name: 'New', start_date: '2026-12-18' },
  { id: 'left', name: 'Left', start_date: '2020-12-18', active: false },
  { id: 'hire', name: 'Hire', candidate_id: 'c1' },
];
const dated = withStartDates(starters, [{ id: 'c1', status: 'Hired', start_date: '2023-12-18' }]);
assert.deepEqual(anniversariesOn(dated, '2026-12-18').map((x) => [x.person.id, x.years, x.label]), [['hire', 3, null], ['two', 2, null], ['sat', 1, 'Saturday']]);
assert.deepEqual(anniversariesOn([{ id: 'ny', start_date: '2024-01-01' }], '2027-01-01').map((x) => x.years), [3]);
assert.equal(anniversaryText(1), '1 year with us');
assert.equal(anniversaryText(2), '2 years with us');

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
assert.deepEqual(b.shows, { birthdays: true, anniversaries: false, hires: true, news: true, photos: true });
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

// birthdays together on one slide
assert.equal(groupsBirthdays({ width: 62, height: 66 }), true); // the seeded big box
assert.equal(groupsBirthdays({ width: 28, height: 32 }), false); // a side box
assert.equal(groupsBirthdays({ width: 28, height: 32, groupBirthdays: true }), true);
assert.equal(groupsBirthdays({ width: 62, height: 66, groupBirthdays: false }), false);

const onlyBirthdays = { birthdays: true, hires: false, news: false, photos: false };
const grouped = bulletinItems(onlyBirthdays, { staff }, '2026-12-18 09:00', true);
assert.equal(grouped.length, 1);
assert.equal(grouped[0].type, 'birthdays');
assert.deepEqual(grouped[0].people.map((p) => [p.person.name, p.label]), [['Ana', null], ['Ben', 'Saturday'], ['Cy', 'Sunday']]);
assert.deepEqual(bulletinItems(onlyBirthdays, { staff: [] }, '2026-12-18 09:00', true), []);
assert.equal(bulletinItems(onlyBirthdays, { staff }, '2026-12-18 09:00').filter((i) => i.type === 'birthday').length, 3);

assert.equal(sampleItems(onlyBirthdays, true)[0].people.length, 3);
assert.equal(sampleItems(onlyBirthdays)[0].type, 'birthday');

assert.deepEqual(birthdayGrid(1, 1190, 713), { cols: 1, rows: 1 });
assert.deepEqual(birthdayGrid(2, 1190, 713), { cols: 2, rows: 1 });
assert.deepEqual(birthdayGrid(4, 1190, 713), { cols: 2, rows: 2 }); // ties 3x2, fewer columns wins
assert.deepEqual(birthdayGrid(12, 1190, 713), { cols: 4, rows: 3 });
assert.deepEqual(birthdayGrid(3, 300, 900), { cols: 1, rows: 3 }); // tall box stacks

assert.equal(normalizeBulletins([{ id: 'g', groupBirthdays: true }])[0].groupBirthdays, true);
assert.equal('groupBirthdays' in normalizeBulletins([{ id: 'g' }])[0], false);

// the date shown under each celebrant
assert.equal(birthdayDate('12-19'), 'Dec 19');
assert.equal(birthdayDate('02-29'), 'Feb 29');
assert.equal(birthdayDate('01-05'), 'Jan 5');
assert.equal(birthdayDate(null), '');
assert.equal(birthdayDate('junk'), '');
// samples carry the previewed day's birthday so the date shows in the editor
assert.equal(sampleItems(onlyBirthdays, true, '12-21')[0].people[0].person.birthday, '12-21');
assert.equal(sampleItems(onlyBirthdays, false, '12-21')[0].person.birthday, '12-21');

// one grid cell's sizes (board px): text never below its floor, and the stack always fits the cell
const stack = (l) => l.avatar + l.name * 2.5 + l.date * 1.4 + (l.showDept ? l.dept * 1.8 : 0) + l.gap * 3;
for (const side of [30, 60, 90, 140, 200, 366, 700]) {
  const look = birthdayCellLook(side);
  if (side >= 90) assert.ok(look.name >= 14 && look.date >= 11 && look.dept >= 10, `floors at ${side}`);
  assert.ok(stack(look) <= side * 0.92 + 1e-9, `fits at ${side}`);
  assert.ok(look.avatar >= 0);
}
assert.equal(birthdayCellLook(90).showDept, false); // 12 people in a small box: tag dropped
assert.equal(birthdayCellLook(366).showDept, true); // 3 people in the big box
assert.equal(birthdayCellLook(366).name, 40.26);
assert.ok(birthdayCellLook(700).avatar <= 260 && birthdayCellLook(700).name === 48); // caps

// Birthday title: custom per box, the default keeps the old wording
assert.equal(DEFAULT_BIRTHDAY_TITLE, '🎂 Happy birthday!');
assert.equal(birthdayHeading(undefined, true), '🎂 Happy birthday');
assert.equal(birthdayHeading(undefined, false), '🎂 Happy birthday!');
assert.equal(birthdayHeading('Happy Birthday, team!!', true), 'Happy Birthday, team');
assert.equal(birthdayHeading('Celebrants', false), 'Celebrants');
assert.equal(birthdayHeading('', true), '');
assert.equal(normalizeBulletins([{ id: 't', birthdayTitle: 'Hi ' }])[0].birthdayTitle, 'Hi ');
assert.equal(normalizeBulletins([{ id: 't', birthdayTitle: '' }])[0].birthdayTitle, '');
assert.equal(normalizeBulletins([{ id: 't', birthdayTitle: 'x'.repeat(90) }])[0].birthdayTitle.length, 60);
assert.equal('birthdayTitle' in normalizeBulletins([{ id: 't', birthdayTitle: 5 }])[0], false);

// Date formats
assert.equal(birthdayDate('12-19'), 'Dec 19');
assert.equal(birthdayDate('12-19', 'long'), 'December 19');
assert.equal(birthdayDate('02-05', 'dayFirst'), '5 Feb');
assert.equal(birthdayDate('02-05', 'numeric'), '2/5');
assert.equal(birthdayDate('02-05', 'none'), '');
assert.equal(birthdayDate('02-05', 'bogus'), 'Feb 5');
assert.equal(normalizeBulletins([{ id: 'd', birthdayDateFormat: 'long' }])[0].birthdayDateFormat, 'long');
assert.equal('birthdayDateFormat' in normalizeBulletins([{ id: 'd', birthdayDateFormat: 'x' }])[0], false);

// Title / date looks: only valid values survive
assert.deepEqual(normalizeLabelStyle(null), {});
assert.deepEqual(
  normalizeLabelStyle({
    font: 'lora', weight: 700, size: 150, color: '#ABC', italic: true, underline: false,
    textCase: 'uppercase', letterSpacing: 0.1, shadow: 'soft',
  }),
  { font: 'lora', weight: 700, size: 150, color: '#aabbcc', italic: true, underline: false,
    textCase: 'uppercase', letterSpacing: 0.1, shadow: 'soft' },
);
assert.deepEqual(
  normalizeLabelStyle({ font: 'comic', weight: 123, size: 999, color: 'red', textCase: 'x', letterSpacing: 9, shadow: 'x' }),
  { size: 200, letterSpacing: 0.4 },
);
assert.deepEqual(normalizeLabelStyle({ size: 10 }), { size: 50 });
assert.deepEqual(labelCss({}), {});
const css = labelCss({ font: 'lora', weight: 700, color: '#aabbcc', italic: true, underline: true, textCase: 'uppercase', letterSpacing: 0.1, shadow: 'soft' });
assert.match(css.fontFamily, /Lora/);
assert.equal(css.fontWeight, 700);
assert.equal(css.color, '#aabbcc');
assert.equal(css.fontStyle, 'italic');
assert.equal(css.textDecoration, 'underline');
assert.equal(css.textTransform, 'uppercase');
assert.equal(css.letterSpacing, '0.1em');
assert.match(css.filter, /drop-shadow/);
const kept = normalizeBulletins([{ id: 's', birthdayTitleStyle: { size: 120 }, birthdayDateStyle: {} }])[0];
assert.deepEqual(kept.birthdayTitleStyle, { size: 120 });
assert.equal('birthdayDateStyle' in kept, false);
console.log('birthday title ok');
