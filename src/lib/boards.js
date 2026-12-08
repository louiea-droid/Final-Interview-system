export const BOARDS = ['candidates', 'welcome'];

export const BOARD_LABELS = { candidates: 'Candidate board', welcome: 'Welcome board' };
export const BOX_LABELS = { candidates: 'Candidate Board', welcome: 'Interns box' };
export const EMPTY_TEXT = {
  candidates: 'No final interview applicants currently listed.',
  welcome: 'No new interns today.',
};
export const DETAIL_FIELD = { candidates: 'course', welcome: 'department' };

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

export const welcomeSeed = (layout) => ({
  ...layout,
  texts: layout.texts.map((t) => (t.id === 'heading' ? { ...t, text: 'Welcome to the team' } : t)),
});
