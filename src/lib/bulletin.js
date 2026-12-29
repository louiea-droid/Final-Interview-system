// Pure rules for the Bulletin box (no Firebase, so node can run them):
// which items a box shows right now, and how a stored box is cleaned up.
// Dates are Manila day keys "YYYY-MM-DD"; birthdays are "MM-DD".

import { isShownOnBoard } from './announcementVisibility.js';
import { BOARDS } from './boards.js';
import { addDays, boardCandidates, welcomeInterns } from './candidateVisibility.js';
import { normalizeFill, normalizeHex, solidFill } from './fill.js';
import { CASE_OPTIONS, FONT_STACKS, SHADOW_FILTERS, WEIGHT_OPTIONS } from './textStyle.js';
import { cleanLayerName } from './layerNames.js';
import { normalizeOpacity } from './opacity.js';
import { normalizeStroke } from './shapeStyle.js';

export const BULLETIN_KINDS = ['birthdays', 'anniversaries', 'hires', 'news', 'photos'];

export const BULLETIN_KIND_LABELS = {
  birthdays: 'Birthdays',
  anniversaries: 'Work anniversaries',
  hires: 'New hires',
  news: 'Company news',
  photos: 'Event photos',
};

const MAX_NEWS = 6;
const MAX_HIRES = 10;
const MAX_ALBUM_PHOTOS = 8;
const MAX_ANNIVERSARIES = 10;
export const HIRE_WINDOW_DAYS = 7;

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

/* The people whose yearly day (`dayOf(person)`, "MM-DD") is `dayKey`. On a Friday the
   weekend's are included, labelled with their day, so nobody's falls on a day the office is empty. */
function yearlyOn(staff, dayKey, dayOf) {
  const days = [{ key: dayKey, label: null }];
  if (weekday(dayKey) === 5) {
    days.push({ key: addDays(dayKey, 1), label: 'Saturday' }, { key: addDays(dayKey, 2), label: 'Sunday' });
  }
  const people = (staff ?? []).filter((person) => person.active !== false && dayOf(person));
  return days.flatMap(({ key, label }) => {
    const keys = birthdayKeysFor(key);
    return people
      .filter((person) => keys.includes(dayOf(person)))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
      .map((person) => ({ person, label, year: Number(key.slice(0, 4)) }));
  });
}

/** Today's birthdays (on a Friday, the weekend's too). */
export const birthdaysOn = (staff, dayKey) =>
  yearlyOn(staff, dayKey, (person) => person.birthday).map(({ person, label }) => ({ person, label }));

/** Today's work anniversaries, same Friday rule; `years` is 1 or more, so a first day is never one. */
export const anniversariesOn = (staff, dayKey) =>
  yearlyOn(staff, dayKey, (person) => person.start_date?.slice(5))
    .map(({ person, label, year }) => ({ person, label, years: year - Number(person.start_date.slice(0, 4)) }))
    .filter(({ years }) => years >= 1);

/** Staff with no start date of their own take it from the hire they're linked to. */
export function withStartDates(staff, candidates) {
  const starts = new Map((candidates ?? []).filter((c) => c.status === 'Hired').map((c) => [c.id, c.start_date]));
  return (staff ?? []).map((person) =>
    person.start_date || !starts.get(person.candidate_id) ? person : { ...person, start_date: starts.get(person.candidate_id) }
  );
}

/** "2 years with us" */
export const anniversaryText = (years) => `${years} ${years === 1 ? 'year' : 'years'} with us`;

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
 * Everything one box cycles through, in order: birthdays, anniversaries, new hires, news,
 * then event photos (each album capped at 8). `now` is "YYYY-MM-DD HH:MM".
 * With `group`, all the birthdays are one item (see groupsBirthdays).
 */
export function bulletinItems(shows, data, now, group = false) {
  const day = now.slice(0, 10);
  const items = [];
  if (shows.birthdays) {
    const people = birthdaysOn(data.staff, day);
    if (group) {
      if (people.length) items.push({ type: 'birthdays', id: 'birthdays', people });
    } else {
      for (const { person, label } of people) items.push({ type: 'birthday', id: `birthday-${person.id}`, person, label });
    }
  }
  if (shows.anniversaries) {
    for (const { person, label, years } of anniversariesOn(withStartDates(data.staff, data.candidates), day).slice(0, MAX_ANNIVERSARIES)) {
      items.push({ type: 'anniversary', id: `anniversary-${person.id}`, person, label, years });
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
  anniversaries: { type: 'anniversary', person: { id: 'sample', name: 'Dan Lopez', department: 'Sales' }, label: null, years: 2 },
  hires: { type: 'hire', person: { id: 'sample', name: 'Ben Cruz', department: 'Finance' } },
  news: { type: 'news', headline: 'Company news', message: 'Your news posts show here.', photo_url: null, photo_crop: null },
  photos: { type: 'photo', title: 'Event photos', url: null },
};

const SAMPLE_BIRTHDAYS = {
  type: 'birthdays',
  people: [
    { person: { id: 'sample-1', name: 'Ana Reyes', department: 'Marketing' }, label: null },
    { person: { id: 'sample-2', name: 'Ben Cruz', department: 'Finance' }, label: null },
    { person: { id: 'sample-3', name: 'Carla Santos', department: 'HR' }, label: null },
  ],
};

const withBirthday = (entry, monthDay) => ({ ...entry, person: { ...entry.person, birthday: monthDay } });

/**
 * Stand-in items so an empty box can still be designed in the editor (never on the TV).
 * Sample celebrants get `monthDay` ("MM-DD", the previewed day) as their birthday.
 */
export function sampleItems(shows, group = false, monthDay = null) {
  return BULLETIN_KINDS.filter((kind) => shows[kind]).map((kind) => {
    if (kind !== 'birthdays') return { ...SAMPLES[kind], id: `sample-${kind}` };
    const item = group
      ? { ...SAMPLE_BIRTHDAYS, people: SAMPLE_BIRTHDAYS.people.map((entry) => withBirthday(entry, monthDay)) }
      : withBirthday(SAMPLES.birthdays, monthDay);
    return { ...item, id: `sample-${kind}` };
  });
}

/**
 * Sizes (board px) inside one birthday grid cell of `side` board px. Text has
 * a floor so it stays readable on the TV; the department tag is dropped in
 * cells under 140 px; the photo takes whatever height the text leaves, so the
 * stack (photo, 2-line name, date, tag, gaps) never overflows 92% of the cell.
 * In cells too small for even the floors (about 20+ people in a small box),
 * all the text shrinks together just enough to fit.
 */
export function birthdayCellLook(side) {
  const showDept = side >= 140;
  const want = {
    name: Math.min(48, Math.max(14, side * 0.11)),
    date: Math.min(22, Math.max(11, side * 0.06)),
    dept: Math.min(20, Math.max(10, side * 0.05)),
    gap: side * 0.03,
  };
  const height = (s) => s.name * 2.5 + s.date * 1.4 + (showDept ? s.dept * 1.8 : 0) + s.gap * 3;
  const fit = Math.min(1, (side * 0.92) / height(want));
  const floor2 = (n) => Math.floor(n * 100) / 100;
  const look = {
    name: floor2(want.name * fit),
    date: floor2(want.date * fit),
    dept: floor2(want.dept * fit),
    gap: floor2(want.gap * fit),
  };
  const avatar = floor2(Math.max(0, Math.min(260, side * 0.46, side * 0.92 - height(look))));
  return { avatar, ...look, showDept };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const DATE_FORMATS = [
  { value: 'short', label: 'Dec 19' },
  { value: 'long', label: 'December 19' },
  { value: 'dayFirst', label: '19 Dec' },
  { value: 'numeric', label: '12/19' },
  { value: 'none', label: 'Hide the date' },
];
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** A stored birthday "MM-DD" in one of DATE_FORMATS (default "Dec 19"); '' when missing, unreadable or hidden. */
export function birthdayDate(monthDay, format = 'short') {
  const match = /^(\d{2})-(\d{2})$/.exec(monthDay ?? '');
  const m = match ? Number(match[1]) : 0;
  const d = match ? Number(match[2]) : 0;
  if (!MONTHS[m - 1] || format === 'none') return '';
  if (format === 'long') return `${LONG_MONTHS[m - 1]} ${d}`;
  if (format === 'dayFirst') return `${d} ${MONTHS[m - 1]}`;
  if (format === 'numeric') return `${m}/${d}`;
  return `${MONTHS[m - 1]} ${d}`;
}

export const DEFAULT_BIRTHDAY_TITLE = '🎂 Happy birthday!';

/** The box's birthday title (default when unset); a trailing "!" goes when a date follows it. */
export function birthdayHeading(title, hasDate) {
  const text = typeof title === 'string' ? title : DEFAULT_BIRTHDAY_TITLE;
  return hasDate ? text.replace(/!+\s*$/, '').trimEnd() : text;
}

/* The look of the birthday title or date: every key optional, missing = the board's default. */
export function normalizeLabelStyle(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const out = {};
  if (FONT_STACKS[raw.font]) out.font = raw.font;
  if (WEIGHT_OPTIONS.some((o) => o.value === raw.weight)) out.weight = raw.weight;
  if (Number.isFinite(raw.size)) out.size = Math.round(Math.min(200, Math.max(50, raw.size)));
  const color = normalizeHex(raw.color);
  if (color) out.color = color;
  if (typeof raw.italic === 'boolean') out.italic = raw.italic;
  if (typeof raw.underline === 'boolean') out.underline = raw.underline;
  if (CASE_OPTIONS.some((o) => o.value === raw.textCase)) out.textCase = raw.textCase;
  if (Number.isFinite(raw.letterSpacing)) out.letterSpacing = Math.min(0.4, Math.max(-0.05, raw.letterSpacing));
  if (SHADOW_FILTERS[raw.shadow]) out.shadow = raw.shadow;
  return out;
}

/** Inline CSS for a label look (size is applied by the caller, as a % of its own size). */
export function labelCss(look) {
  return {
    ...(look.font ? { fontFamily: FONT_STACKS[look.font] } : {}),
    ...(look.weight ? { fontWeight: look.weight } : {}),
    ...(look.color ? { color: look.color } : {}),
    ...(look.italic ? { fontStyle: 'italic' } : {}),
    ...(look.underline ? { textDecoration: 'underline' } : {}),
    ...(look.textCase ? { textTransform: look.textCase } : {}),
    ...(look.letterSpacing != null ? { letterSpacing: `${look.letterSpacing}em` } : {}),
    ...(look.shadow && look.shadow !== 'none' ? { filter: SHADOW_FILTERS[look.shadow] } : {}),
  };
}

/** Whether a box puts all birthdays on one slide: its own switch, else on for big boxes (40%+ of the board wide). */
export const groupsBirthdays = (box) =>
  typeof box.groupBirthdays === 'boolean' ? box.groupBirthdays : box.width >= 40;

/**
 * Columns and rows for `count` people in a width x height area: the layout
 * with the biggest square cell; ties go to fewer rows, then fewer columns.
 */
export function birthdayGrid(count, width, height) {
  const n = Math.max(1, count);
  let best = { cols: 1, rows: n };
  let bestSide = -1;
  for (let cols = 1; cols <= n; cols += 1) {
    const rows = Math.ceil(n / cols);
    const side = Math.min(width / cols, height / rows);
    if (side > bestSide + 1e-9 || (side > bestSide - 1e-9 && rows < best.rows)) {
      best = { cols, rows };
      bestSide = side;
    }
  }
  return best;
}

export const DEFAULT_BULLETIN_FILL = solidFill('#2a1531');
const DEFAULT_BULLETIN_STROKE = { color: '#c9a03c', width: 1, style: 'solid' };

const clamp = (value, min, max, fallback) => (Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback);

function normalizeShows(raw) {
  const stored = raw && typeof raw === 'object' ? raw : {};
  // anniversaries came later, so a box saved before them stays as it was
  return Object.fromEntries(
    BULLETIN_KINDS.map((kind) => [kind, kind === 'anniversaries' ? stored[kind] === true : stored[kind] !== false])
  );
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
      ...(typeof item.groupBirthdays === 'boolean' ? { groupBirthdays: item.groupBirthdays } : {}),
      ...(typeof item.birthdayTitle === 'string' ? { birthdayTitle: item.birthdayTitle.slice(0, 60) } : {}),
      ...(DATE_FORMATS.some((o) => o.value === item.birthdayDateFormat) ? { birthdayDateFormat: item.birthdayDateFormat } : {}),
      ...(Object.keys(normalizeLabelStyle(item.birthdayTitleStyle)).length ? { birthdayTitleStyle: normalizeLabelStyle(item.birthdayTitleStyle) } : {}),
      ...(Object.keys(normalizeLabelStyle(item.birthdayDateStyle)).length ? { birthdayDateStyle: normalizeLabelStyle(item.birthdayDateStyle) } : {}),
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
