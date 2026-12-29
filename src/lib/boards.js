import { normalizeBulletins } from './bulletin.js';

export const BOARDS = ['candidates', 'welcome', 'bulletin'];

export const BOARD_LABELS = { candidates: 'Candidate board', welcome: 'Welcome board', bulletin: 'Bulletin board' };
export const BOX_LABELS = { candidates: 'Candidate Board', welcome: 'Interns box', bulletin: 'Candidate Board' };
export const EMPTY_TEXT = {
  candidates: 'No final interview applicants currently listed.',
  welcome: 'No new interns today.',
  bulletin: '',
};
export const DETAIL_FIELD = { candidates: 'course', welcome: 'department', bulletin: 'department' };

export const normalizeBoard = (value) => (BOARDS.includes(value) ? value : 'candidates');

export const boardFromSearch = (search) => normalizeBoard(new URLSearchParams(search).get('board'));

/* JSON with object keys sorted, so two layouts compare equal however Firestore
   happened to order their keys (it doesn't keep the order they were written in). */
export function layoutKey(value) {
  return JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]]))
      : v
  );
}

export const historyForBoard =(entries, board) =>
  entries.filter((e) => normalizeBoard(e.board) === board);

/**
 * A board's own templates, and the older ones saved before templates had a
 * board. Those can't be told apart by content, so they show on every board
 * until someone keeps them on one.
 */
export const templatesForBoard = (templates, board) => ({
  own: templates.filter((t) => t.board === board),
  older: templates.filter((t) => !BOARDS.includes(t.board)),
});

export const welcomeSeed = (layout) => ({
  ...layout,
  texts: layout.texts.map((t) => (t.id === 'heading' ? { ...t, text: 'Welcome to the team' } : t)),
});

/* Only the photo and the news shown big; birthdays and new hires in a rail on the right. */
const only = (...kinds) => ({
  birthdays: kinds.includes('birthdays'),
  anniversaries: false,
  hires: kinds.includes('hires'),
  news: kinds.includes('news'),
  photos: kinds.includes('photos'),
});

/* A Bulletin board never published starts from the candidate board's logo
   and heading only (renamed "Bulletin board", moved to the top), with no
   candidates box or strip, and the feature + rail boxes. Everything else on
   the candidate board would sit on top of the boxes. Centre points and sizes
   are board percentages. */
export function bulletinSeed(layout) {
  const boxes = normalizeBulletins([
    { id: 'bulletin-feature', x: 35, y: 58, width: 62, height: 66, shows: only('news', 'photos') },
    { id: 'bulletin-birthdays', x: 83, y: 41, width: 28, height: 32, shows: only('birthdays') },
    { id: 'bulletin-hires', x: 83, y: 76, width: 28, height: 32, shows: only('hires') },
  ]);
  const kept = new Set(['logo', 'candidates', 'announcements', 'text:heading']);
  return {
    ...layout,
    texts: layout.texts
      .filter((t) => t.id === 'heading')
      .map((t) => ({ ...t, text: 'Bulletin board', x: 50, y: 12 })),
    images: [],
    videos: [],
    shapes: [],
    dividers: [],
    candidates: { ...layout.candidates, visible: false },
    announcements: { ...layout.announcements, visible: false },
    bulletins: boxes,
    layerOrder: [
      ...(layout.layerOrder ?? []).filter((e) => kept.has(e.kind) || kept.has(`${e.kind}:${e.id}`)),
      ...boxes.map((box) => ({ kind: 'bulletin', id: box.id })),
    ],
  };
}
