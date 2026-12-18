// Pure rules for the Bulletin box (no Firebase, so node can run them):
// which items a box shows right now, and how a stored box is cleaned up.
// Dates are Manila day keys "YYYY-MM-DD"; birthdays are "MM-DD".

import { isShownOnBoard } from './announcementVisibility.js';
import { BOARDS } from './boards.js';
import { addDays, boardCandidates, welcomeInterns } from './candidateVisibility.js';
import { normalizeFill, solidFill } from './fill.js';
import { cleanLayerName } from './layerNames.js';
import { normalizeOpacity } from './opacity.js';
import { normalizeStroke } from './shapeStyle.js';

export const BULLETIN_KINDS = ['birthdays', 'hires', 'news', 'photos'];

export const BULLETIN_KIND_LABELS = {
  birthdays: 'Birthdays',
  hires: 'New hires',
  news: 'Company news',
  photos: 'Event photos',
};

const MAX_NEWS = 6;
const MAX_HIRES = 10;
const MAX_ALBUM_PHOTOS = 8;
const HIRE_WINDOW_DAYS = 7;

/* An announcement with no `show_in` predates the Bulletin board: strip only. */
export const showsInStrip = (a) => !a.show_in || a.show_in === 'strip' || a.show_in === 'both';
export const showsInBulletin = (a) => a.show_in === 'bulletin' || a.show_in === 'both';

const weekday = (dayKey) => new Date(`${dayKey}T12:00:00Z`).getUTCDay();
const isLeapYear = (year) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/* The birthdays celebrated on one day: its own, plus 29 Feb on 28 Feb of a non-leap year. */
function birthdayKeysFor(dayKey) {
  const monthDay = dayKey.slice(5);
  return monthDay === '02-28' && !isLeapYear(Number(dayKey.slice(0, 4))) ? [monthDay, '02-29'] : [monthDay];
}

/**
 * Today's birthdays. On a Friday the weekend's are shown too, labelled with
 * their day, so nobody's birthday falls on a day the office is empty.
 */
export function birthdaysOn(staff, dayKey) {
  const days = [{ key: dayKey, label: null }];
  if (weekday(dayKey) === 5) {
    days.push({ key: addDays(dayKey, 1), label: 'Saturday' }, { key: addDays(dayKey, 2), label: 'Sunday' });
  }
  const people = (staff ?? []).filter((person) => person.active !== false && person.birthday);
  return days.flatMap(({ key, label }) => {
    const keys = birthdayKeysFor(key);
    return people
      .filter((person) => keys.includes(person.birthday))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
      .map((person) => ({ person, label }));
  });
}

/** Hires who started in the last 7 days (today included), newest start first. */
export function recentHires(candidates, dayKey) {
  const from = addDays(dayKey, -(HIRE_WINDOW_DAYS - 1));
  return (candidates ?? [])
    .filter(
      (c) => c.status === 'Hired' && c.show_on_welcome !== false && c.start_date >= from && c.start_date <= dayKey
    )
    .sort((a, b) => b.start_date.localeCompare(a.start_date) || (a.name || '').localeCompare(b.name || ''))
    .slice(0, MAX_HIRES);
}

/** Announcements placed on the Bulletin board and currently switched on, newest first. */
export function bulletinNews(announcements) {
  return (announcements ?? [])
    .filter((a) => showsInBulletin(a) && isShownOnBoard(a))
    .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')))
    .slice(0, MAX_NEWS);
}

/** An album whose "show until" day is already past (in the given Manila day). */
export function albumEnded(album, dayKey) {
  return Boolean(album.show_until) && album.show_until < dayKey;
}

/** The list with item `index` swapped one step (`step` -1 or 1); unchanged at either end. */
export function movePhoto(list, index, step) {
  const target = index + step;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** Albums switched on, with photos, and not past their "show until" day. */
export function liveAlbums(albums, dayKey) {
  return (albums ?? [])
    .filter((album) => album.active !== false && album.photos?.length && (!album.show_until || album.show_until >= dayKey))
    .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')));
}

/**
 * Everything one box cycles through, in order: birthdays, new hires, news,
 * then event photos (each album capped at 8). `now` is "YYYY-MM-DD HH:MM".
 */
export function bulletinItems(shows, data, now) {
  const day = now.slice(0, 10);
  const items = [];
  if (shows.birthdays) {
    for (const { person, label } of birthdaysOn(data.staff, day)) {
      items.push({ type: 'birthday', id: `birthday-${person.id}`, person, label });
    }
  }
  if (shows.hires) {
    for (const person of recentHires(data.candidates, day)) items.push({ type: 'hire', id: `hire-${person.id}`, person });
  }
  if (shows.news) {
    for (const a of bulletinNews(data.announcements)) {
      items.push({
        type: 'news',
        id: `news-${a.id}`,
        headline: a.headline ?? '',
        message: a.message ?? '',
        photo_url: a.photo_url ?? null,
        photo_crop: a.photo_crop ?? null,
      });
    }
  }
  if (shows.photos) {
    for (const album of liveAlbums(data.albums, day)) {
      album.photos.slice(0, MAX_ALBUM_PHOTOS).forEach((photo, index) => {
        items.push({ type: 'photo', id: `photo-${album.id}-${index}`, title: album.title ?? '', url: photo.url });
      });
    }
  }
  return items;
}

const SAMPLES = {
  birthdays: { type: 'birthday', person: { id: 'sample', name: 'Ana Reyes', department: 'Marketing' }, label: null },
  hires: { type: 'hire', person: { id: 'sample', name: 'Ben Cruz', department: 'Finance' } },
  news: { type: 'news', headline: 'Company news', message: 'Your news posts show here.', photo_url: null, photo_crop: null },
  photos: { type: 'photo', title: 'Event photos', url: null },
};

/** Stand-in items so an empty box can still be designed in the editor (never on the TV). */
export const sampleItems = (shows) =>
  BULLETIN_KINDS.filter((kind) => shows[kind]).map((kind) => ({ ...SAMPLES[kind], id: `sample-${kind}` }));

export const DEFAULT_BULLETIN_FILL = solidFill('#2a1531');
const DEFAULT_BULLETIN_STROKE = { color: '#c9a03c', width: 1, style: 'solid' };

const clamp = (value, min, max, fallback) => (Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback);

function normalizeShows(raw) {
  if (!raw || typeof raw !== 'object') return Object.fromEntries(BULLETIN_KINDS.map((kind) => [kind, true]));
  return Object.fromEntries(BULLETIN_KINDS.map((kind) => [kind, raw[kind] !== false]));
}

/** Stored Bulletin boxes, cleaned: anything without an id is dropped. */
export function normalizeBulletins(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === 'object' && item.id)
    .map((item) => ({
      id: item.id,
      x: clamp(item.x, 0, 100, 50),
      y: clamp(item.y, 0, 100, 50),
      width: clamp(item.width, 5, 100, 30),
      height: clamp(item.height, 5, 100, 40),
      rotation: clamp(item.rotation, -180, 180, 0),
      opacity: normalizeOpacity(item.opacity),
      visible: item.visible !== false,
      locked: item.locked === true,
      ...(item.groupId ? { groupId: item.groupId } : {}),
      ...(cleanLayerName(item.name) ? { name: cleanLayerName(item.name) } : {}),
      shows: normalizeShows(item.shows),
      seconds: clamp(item.seconds, 3, 60, 8),
      fill: normalizeFill(item.fill, DEFAULT_BULLETIN_FILL),
      stroke: normalizeStroke(item.stroke ?? DEFAULT_BULLETIN_STROKE, DEFAULT_BULLETIN_STROKE),
    }));
}

/* ------------------------------------------------- the TV taking turns */

const DEFAULT_ROTATION_STEPS = [
  { board: 'candidates', seconds: 60 },
  { board: 'bulletin', seconds: 30 },
];

/** `settings/board.rotation`: known boards only, each once, seconds 10–600. */
export function normalizeRotation(raw) {
  const steps = [];
  for (const step of Array.isArray(raw?.steps) ? raw.steps : []) {
    if (!BOARDS.includes(step?.board) || steps.some((s) => s.board === step.board)) continue;
    const fallback = DEFAULT_ROTATION_STEPS.find((s) => s.board === step.board)?.seconds ?? 30;
    const seconds = Number.isFinite(Number(step.seconds)) && step.seconds !== '' ? Number(step.seconds) : fallback;
    steps.push({ board: step.board, seconds: Math.round(Math.min(600, Math.max(10, seconds))) });
  }
  return {
    enabled: raw?.enabled === true,
    steps: steps.length ? steps : DEFAULT_ROTATION_STEPS.map((step) => ({ ...step })),
  };
}

/** The next step after `currentIndex` (wrapping) whose board has something to show; 0 if none has. */
export function nextRotationBoard(steps, currentIndex, hasContent) {
  for (let offset = 1; offset <= steps.length; offset += 1) {
    const index = (currentIndex + offset) % steps.length;
    if (hasContent(steps[index].board)) return index;
  }
  return 0;
}

/** Whether a board's published layout would show anything (the strip doesn't count). */
export function boardHasContent({ board, layout, candidates, bulletinData, settings, now }) {
  if (!layout) return false;
  const boxHasItems = (layout.bulletins ?? []).some(
    (box) => box.visible !== false && bulletinItems(box.shows, bulletinData, now).length > 0
  );
  if (boxHasItems || board === 'bulletin') return boxHasItems;
  const people = board === 'welcome' ? welcomeInterns(candidates, now) : boardCandidates(candidates, settings, now);
  return people.length > 0 || !settings.hideEmptyCandidates;
}

/** The id of the item after `id` in a box's list (wrapping; the first if `id` is gone), or null. */
export function nextItemId(items, id) {
  if (!items.length) return null;
  const at = items.findIndex((item) => item.id === id);
  return items[(at + 1) % items.length].id;
}
