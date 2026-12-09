/*
 * Card slots (see defaultCardSlots in candidateCard.js): who sits in which
 * slot today, and the editor's one-click arrangements. Pure, so it's tested
 * in cardSlots.test.js and shared by the TV and the editor's canvas.
 */
import { normalizeCardSettings } from './candidateCard.js';

const byDepartment = (a, b) => (a.department ?? '').localeCompare(b.department ?? '', undefined, { sensitivity: 'base' });

/* The horizontal middle of a set of slots' outer edges. */
function middleX(cards) {
  const left = Math.min(...cards.map((c) => c.x - c.width / 2));
  const right = Math.max(...cards.map((c) => c.x + c.width / 2));
  return (left + right) / 2;
}

/**
 * Each visible slot with what it shows: `person` (or null), or `more` - how
 * many people a "+N more" card stands for.
 *  - order: 'default' keeps the board's own order; 'department' sorts by it (stable).
 *  - a slot's `pin` (a candidate id) holds that person when they're listed today.
 *  - showMore: when people outnumber slots, the last unpinned slot says "+N more".
 *  - recentre: when some slots are empty, the filled ones shift sideways so
 *    they stay centred where the whole set was (the TV only - the editor
 *    draws slots where they really are).
 */
export function assignSlots(cards, people, { order = 'default', showMore = false, recentre = false } = {}) {
  const visible = cards.filter((card) => card.visible !== false);
  const pool = order === 'department' ? [...people].sort(byDepartment) : [...people];

  const take = (match) => {
    const index = pool.findIndex(match);
    return index < 0 ? null : pool.splice(index, 1)[0];
  };

  const slots = visible.map((card) => ({ card, person: card.pin ? take((p) => p.id === card.pin) : null, more: 0 }));
  const auto = slots.filter((slot) => !slot.person);
  for (const slot of auto) slot.person = pool.shift() ?? null;

  const last = auto.at(-1);
  if (showMore && pool.length && last) {
    last.more = pool.length + 1;
    last.person = null;
  }

  const filled = slots.filter((slot) => slot.person || slot.more);
  if (!recentre || !filled.length || filled.length === slots.length) return slots;

  const dx = middleX(visible) - middleX(filled.map((slot) => slot.card));
  return slots.map((slot) => (slot.person || slot.more ? { ...slot, card: { ...slot.card, x: slot.card.x + dx } } : slot));
}

/* A card's height as a share of the board's height: photo (photoHeight% of
   its width, on a 16:9 board) plus about the name bar. */
const cardHeight = (width, photoHeight) => (width * 16 * photoHeight) / (9 * 100) + 7;

const GAP = 1.5;

/**
 * The visible, unlocked slots laid out one way; the others stay put.
 *  - 'row': one row, the first slot's width (shrunk to fit), around the slots' middle.
 *  - 'grid': as square as it goes, centred left to right, around the slots' middle height.
 *  - 'centre': the same layout, moved so it's centred left to right.
 */
export function arrangedSlots(cards, mode, box = {}) {
  const movable = cards.filter((card) => card.visible !== false && !card.locked);
  if (!movable.length) return cards;
  const n = movable.length;
  let placed;

  if (mode === 'centre') {
    const dx = 50 - middleX(movable);
    placed = movable.map((card) => ({ ...card, x: card.x + dx }));
  } else {
    const cols = mode === 'grid' ? Math.ceil(Math.sqrt(n)) : n;
    const rows = Math.ceil(n / cols);
    const width = Math.min(movable[0].width, (96 - GAP * (cols - 1)) / cols);
    const height = cardHeight(width, normalizeCardSettings(box).photoHeight);
    const midX = mode === 'grid' ? 50 : Math.min(98 - (cols * width + GAP * (cols - 1)) / 2, Math.max(2 + (cols * width + GAP * (cols - 1)) / 2, middleX(movable)));
    // around the slots' own middle height, kept on the board
    const half = (rows * height + GAP * 2 * (rows - 1)) / 2;
    const midY = Math.min(100 - half, Math.max(half, movable.reduce((sum, c) => sum + c.y, 0) / n));

    placed = movable.map((card, i) => {
      const row = Math.floor(i / cols);
      const inRow = row === rows - 1 ? n - row * cols : cols; // a short last row stays centred
      const col = i - row * cols;
      return {
        ...card,
        width: +width.toFixed(2),
        x: +(midX + (col - (inRow - 1) / 2) * (width + GAP)).toFixed(2),
        y: +(midY + (row - (rows - 1) / 2) * (height + GAP * 2)).toFixed(2),
        rotation: 0,
      };
    });
  }

  const byId = new Map(placed.map((card) => [card.id, card]));
  return cards.map((card) => byId.get(card.id) ?? card);
}

/* One slot's own look: any of the card settings, plus a frame colour, each
   overriding the box's. Invalid entries are dropped. */
export function normalizeSlotLook(look) {
  if (!look || typeof look !== 'object') return null;
  const full = normalizeCardSettings(look);
  const kept = Object.fromEntries(Object.keys(full).filter((key) => Number.isFinite(look[key])).map((key) => [key, full[key]]));
  if (typeof look.frameColor === 'string' && /^#[0-9a-f]{6}$/i.test(look.frameColor)) kept.frameColor = look.frameColor;
  return Object.keys(kept).length ? kept : null;
}

/* What a slot's card draws with: the box's look, then the slot's own. */
export const slotLook = (box, card) => ({ ...normalizeCardSettings(box), ...(card.look ?? {}), cardWidth: 100 });

/* One-time entrance when a card appears, one after another. */
export const ENTRANCES = { none: 'None', fade: 'Fade in', slide: 'Slide up', pop: 'Pop in' };

export function entranceStyle(entrance, index) {
  if (!ENTRANCES[entrance] || entrance === 'none') return {};
  return { animation: `card-enter-${entrance} 0.7s cubic-bezier(.2,.8,.2,1) ${index * 0.2}s both` };
}
