/*
 * Free-form layout of the elements on /visual - the logo, every text block,
 * any photos, and any shapes or photo frames the admin drops in. Positions
 * are percentages of the board's width/height and type is sized against its
 * height, so a layout holds up on any display; each element carries its own
 * `visible` flag so one can be turned off without losing its place.
 *
 * The headline and the closing line are ordinary entries in `texts` - they
 * start the board off, but they can be restyled, moved, or removed like any
 * other text.
 *
 * Editing happens on a separate draft document in Firestore so the public
 * board never shows work in progress - /visual only ever reads the
 * published document, and stays completely unaware that a draft exists.
 * Publishing copies the draft over it. Both documents update live: /visual
 * subscribes to the published one, and the admin editor loads the draft
 * once when it opens (there is normally only one admin editing at a time).
 */

import {
  addDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import {
  boardHistoryCollection,
  boardTemplatesCollection,
  boardLayoutDoc,
  boardLayoutDraftDoc,
  welcomeLayoutDoc,
  welcomeLayoutDraftDoc,
  bulletinLayoutDoc,
  bulletinLayoutDraftDoc,
} from './firebase/collections';
import { bulletinSeed, normalizeBoard, welcomeSeed } from './boards';
import { idsToPrune, newestFirst } from './boardHistoryPrune';

import {
  DEFAULT_CLOSING_STYLE,
  DEFAULT_EXTRA_TEXT_STYLE,
  DEFAULT_HEADING_STYLE,
  DEFAULT_TEXT_SIZES,
  clampTextSize,
  normalizeTextStyle,
} from './textStyle';
import { MEDIA_STROKE, normalizeShapes, normalizeStroke } from './shapeStyle';
import { normalizeOpacity } from './opacity';
import { CARD_DEFAULTS, defaultCardSlots, normalizeCardSettings } from './candidateCard';
import { ENTRANCES, normalizeSlotLook } from './cardSlots';
import { DEFAULT_ANIMATION, normalizeAnimation } from './animationStyle';
import { cleanLayerName } from './layerNames';
import { normalizeBulletins } from './bulletin';
import { normalizeClock } from './clockTokens';

/*
 * Bumped when stored geometry stops meaning what it used to. Positions were
 * once percentages of a middle column that took about half the board's
 * width; on one free-form surface those same numbers point somewhere else
 * entirely, so a layout from before the change is dropped rather than
 * reinterpreted into a scramble.
 */
export const LAYOUT_VERSION = 3;

/*
 * A smaller step than LAYOUT_VERSION: a change in what a stored number means
 * that CAN be carried over, so nothing is dropped. Revision 1: a text's `y`
 * is now exactly where its centre paints. Before it, /visual drew each text
 * in a <p> that kept the browser's default 1em top margin, so every text
 * landed one font size lower on the live board than the editor showed it
 * (fontSize is in cqh - a share of the board's height - the same unit as
 * y). A layout from before this gets that offset folded into y once, so the
 * live board keeps looking exactly as it did and the editor now agrees
 * with it.
 */
export const LAYOUT_REVISION = 1;

/*
 * The candidate board and the announcement strip are boxes rather than
 * points: they carry a width and height as percentages of the board, so
 * they can be placed and sized anywhere instead of being pinned to a
 * column. Both default to roughly where the old fixed layout put them.
 */
export const DEFAULT_CANDIDATES = {
  visible: true,
  x: 68,
  y: 56,
  width: 58,
  height: 74,
  /* Seconds the carousel spends per card - lower is faster. */
  secondsPerCard: 4,
  /* How many candidate boxes sit across one row - the grid's column count.
     Each card's height then follows from its width by its own aspect ratio,
     so raising or lowering this auto-adjusts card size to fit that many
     across, rather than changing how many candidates show per row. */
  perRow: 2,
  ...CARD_DEFAULTS,
};

const DEFAULT_CARDS = defaultCardSlots(DEFAULT_CANDIDATES);

export const DEFAULT_ANNOUNCEMENTS = {
  /* off by default - turn it on from the Layers panel when it is wanted */
  visible: false,
  x: 27,
  y: 78,
  width: 42,
  height: 10,
};

/*
 * The soft gold rules that used to be the column edges. They are ordinary
 * list elements now - as many as you like, each with its own position,
 * length, thickness and direction - so nothing about them is capped.
 */
export const DEFAULT_DIVIDER = {
  x: 50,
  y: 50,
  length: 78,
  thickness: 1,
  orientation: 'vertical',
  visible: true,
};

export const DEFAULT_LAYOUT = {
  version: LAYOUT_VERSION,
  revision: LAYOUT_REVISION,
  logo: { visible: true, url: null, x: 24, y: 16, scale: 1, animation: DEFAULT_ANIMATION },
  candidates: DEFAULT_CANDIDATES,
  announcements: DEFAULT_ANNOUNCEMENTS,
  // { id, text, x, y, fontSize, visible, style, locked?, groupId? }
  texts: [
    {
      id: 'heading',
      text: 'Final Interview\nApplicants',
      x: 27,
      y: 36,
      fontSize: DEFAULT_TEXT_SIZES.heading,
      visible: true,
      style: DEFAULT_HEADING_STYLE,
      animation: DEFAULT_ANIMATION,
    },
    {
      id: 'closing',
      text: 'Best of Luck!',
      x: 27,
      y: 92,
      fontSize: DEFAULT_TEXT_SIZES.closing,
      visible: true,
      style: DEFAULT_CLOSING_STYLE,
      animation: DEFAULT_ANIMATION,
    },
  ],
  images: [], // { id, url, x, y, scale, visible, locked?, groupId? }
  videos: [], // { id, url, x, y, scale, visible, locked?, groupId? }
  // { id, x, y, length, thickness, orientation, visible, locked?, groupId? }
  dividers: [{ ...DEFAULT_DIVIDER, id: 'divider-1' }],
  shapes: [], // { id, kind, x, y, width, height, rotation, radius, layer, fill, stroke, visible, locked?, groupId? }
  bulletins: [], // Bulletin boxes - see normalizeBulletins in bulletin.js
  cards: DEFAULT_CARDS, // { id, x, y, width, rotation, visible, locked?, groupId? } - see normalizeCards
  /*
   * Paint order, back to front, across every kind at once - the layers
   * panel lists it in reverse (front first) and reorders it directly. The
   * logo and the candidate board are always present; every other entry
   * names a real element by (kind, id).
   */
  layerOrder: [
    { kind: 'logo', id: null },
    { kind: 'divider', id: 'divider-1' },
    { kind: 'candidates', id: null },
    { kind: 'announcements', id: null },
    { kind: 'text', id: 'heading' },
    { kind: 'text', id: 'closing' },
    ...DEFAULT_CARDS.map((card) => ({ kind: 'card', id: card.id })),
  ],
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}

function normalizeText(text, base = DEFAULT_EXTRA_TEXT_STYLE, baseSize = DEFAULT_TEXT_SIZES.extra) {
  return {
    id: text.id ?? crypto.randomUUID(),
    text: typeof text.text === 'string' ? text.text : '',
    x: clamp(text.x, 0, 100),
    y: clamp(text.y, 0, 100),
    // `scale` was a multiplier of a per-role base size before sizes were stored outright
    fontSize: clampTextSize(
      Number.isFinite(text.fontSize) ? text.fontSize : baseSize * (Number(text.scale) || 1)
    ),
    visible: text.visible !== false,
    locked: text.locked === true,
    /* How wide the text may run before wrapping, as a share of the board. */
    boxWidth: clamp(text.boxWidth ?? 92, 5, 100),
    rotation: Number.isFinite(text.rotation) ? clamp(text.rotation, -180, 180) : 0,
    /* Each non-empty line becomes its own bulleted item instead of one
       wrapped block of running text - for a list like "Our Brands". */
    bulletList: text.bulletList === true,
    opacity: normalizeOpacity(text.opacity),
    style: normalizeTextStyle(text.style, base),
    animation: normalizeAnimation(text.animation),
    ...(text.groupId ? { groupId: text.groupId } : {}),
    ...(text.clock ? { clock: normalizeClock(text.clock) } : {}),
    ...(cleanLayerName(text.name) ? { name: cleanLayerName(text.name) } : {}),
  };
}

function layerKey(entry) {
  return `${entry.kind}:${entry.id ?? ''}`;
}

/*
 * Rebuilds the paint order against the elements that actually exist: drops
 * any entry naming something that was deleted, then appends the logo, the
 * candidate board, and any element (old data, or one added after the saved
 * order) that isn't in it yet - new things paint on top, which is where
 * they'd have landed had layerOrder always existed.
 */
function normalizeLayerOrder(saved, layout) {
  const real = [
    { kind: 'logo', id: null },
    { kind: 'candidates', id: null },
    { kind: 'announcements', id: null },
    ...layout.texts.map((item) => ({ kind: 'text', id: item.id })),
    ...layout.dividers.map((item) => ({ kind: 'divider', id: item.id })),
    ...layout.images.map((item) => ({ kind: 'image', id: item.id })),
    ...layout.videos.map((item) => ({ kind: 'video', id: item.id })),
    ...layout.shapes.map((item) => ({ kind: 'shape', id: item.id })),
    ...layout.cards.map((item) => ({ kind: 'card', id: item.id })),
    ...layout.bulletins.map((item) => ({ kind: 'bulletin', id: item.id })),
  ];
  const realKeys = new Set(real.map(layerKey));

  const ordered = Array.isArray(saved)
    ? saved.filter((entry) => entry && realKeys.has(layerKey(entry)))
    : [];

  const seen = new Set(ordered.map(layerKey));

  for (const entry of real) {
    if (!seen.has(layerKey(entry))) {
      ordered.push(entry);
      seen.add(layerKey(entry));
    }
  }

  return ordered;
}

/*
 * Every divider on the board. A layout from when there was only ever one
 * carries it over as the first entry of the list.
 */
function normalizeDividers(parsed) {
  const source = Array.isArray(parsed.dividers)
    ? parsed.dividers
    : parsed.divider
      ? [parsed.divider]
      : [];

  return source
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      id: item.id ?? crypto.randomUUID(),
      x: clamp(item.x ?? DEFAULT_DIVIDER.x, 0, 100),
      y: clamp(item.y ?? DEFAULT_DIVIDER.y, 0, 100),
      // `height` was the field before dividers could also run across
      length: clamp(item.length ?? item.height ?? DEFAULT_DIVIDER.length, 2, 100),
      thickness: clamp(item.thickness ?? DEFAULT_DIVIDER.thickness, 1, 24),
      orientation: item.orientation === 'horizontal' ? 'horizontal' : 'vertical',
      opacity: normalizeOpacity(item.opacity),
      visible: item.visible !== false,
      locked: item.locked === true,
      ...(item.groupId ? { groupId: item.groupId } : {}),
      ...(cleanLayerName(item.name) ? { name: cleanLayerName(item.name) } : {}),
    }));
}

/* A positioned, sized box - the candidate board and the announcement strip. */
function normalizeBox(box, defaults) {
  const source = box && typeof box === 'object' ? box : {};

  return {
    visible: source.visible !== false,
    locked: source.locked === true,
    opacity: normalizeOpacity(source.opacity),
    x: clamp(source.x ?? defaults.x, 0, 100),
    y: clamp(source.y ?? defaults.y, 0, 100),
    ...(defaults.width === undefined
      ? {}
      : { width: clamp(source.width ?? defaults.width, 1, 100) }),
    ...(defaults.height === undefined
      ? {}
      : { height: clamp(source.height ?? defaults.height, 8, 100) }),
    ...(defaults.secondsPerCard === undefined
      ? {}
      : {
          secondsPerCard: clamp(
            source.secondsPerCard ?? defaults.secondsPerCard,
            0.5,
            30
          ),
        }),
    ...(defaults.perRow === undefined
      ? {}
      : {
          perRow: Math.round(clamp(source.perRow ?? defaults.perRow, 1, 6)),
        }),
    /* the candidate board's card look (sizes, name bar) - see candidateCard.js */
    ...(defaults.perRow === undefined ? {} : normalizeCardSettings(source)),
    /* unset = the board's default (scrollsCards in candidateCard.js) */
    ...(defaults.perRow !== undefined && typeof source.scroll === 'boolean' ? { scroll: source.scroll } : {}),
    /* card slot options - see assignSlots / entranceStyle in cardSlots.js */
    ...(defaults.perRow === undefined
      ? {}
      : {
          cardOrder: source.cardOrder === 'department' ? 'department' : 'default',
          showMore: source.showMore === true,
          recentre: source.recentre === true,
          departmentColors: source.departmentColors === true,
          showTime: source.showTime === true,
          entrance: ENTRANCES[source.entrance] ? source.entrance : 'none',
        }),
  };
}

/* The card slots used when the candidate box doesn't scroll. A layout from
   before slots existed gets three, laid out where the box's row would be. */
function normalizeCards(cards, box) {
  if (!Array.isArray(cards)) return defaultCardSlots(box);

  return cards
    .filter((item) => item && typeof item === 'object' && item.id)
    .map((item) => ({
      id: item.id,
      x: clamp(item.x, 0, 100),
      y: clamp(item.y, 0, 100),
      width: clamp(item.width, 3, 100),
      rotation: Number.isFinite(item.rotation) ? clamp(item.rotation, -180, 180) : 0,
      opacity: normalizeOpacity(item.opacity),
      visible: item.visible !== false,
      locked: item.locked === true,
      ...(item.groupId ? { groupId: item.groupId } : {}),
      ...(cleanLayerName(item.name) ? { name: cleanLayerName(item.name) } : {}),
      ...(typeof item.pin === 'string' || typeof item.pin === 'number' ? { pin: item.pin } : {}),
      ...(normalizeSlotLook(item.look) ? { look: normalizeSlotLook(item.look) } : {}),
    }));
}

/* A dropped-in photo or video. Positions and sizing are left as loosely
   checked as they always were here - only the newer fields are validated. */
function normalizeMedia(items) {
  if (!Array.isArray(items)) return [];

  return items
    .filter((item) => item && typeof item === 'object' && item.id)
    .map((item) => ({
      ...item,
      stroke: normalizeStroke(item.stroke, MEDIA_STROKE),
      animation: normalizeAnimation(item.animation),
    }));
}

export function normalizeLayout(parsed) {
  const texts = [];

  /*
   * Layouts saved before this kept the headline and the closing line as
   * fixed singletons; they become the first two entries of the text list,
   * where they can now be edited and removed like any other.
   */
  if (parsed.heading) {
    texts.push(
      normalizeText(
        { ...parsed.heading, id: 'heading' },
        DEFAULT_HEADING_STYLE,
        DEFAULT_TEXT_SIZES.heading
      )
    );
  }

  if (parsed.closing) {
    texts.push(
      normalizeText(
        { ...parsed.closing, id: 'closing' },
        DEFAULT_CLOSING_STYLE,
        DEFAULT_TEXT_SIZES.closing
      )
    );
  }

  if (Array.isArray(parsed.texts)) {
    for (const text of parsed.texts) {
      if (text && typeof text === 'object') texts.push(normalizeText(text));
    }
  }

  // an admin who removed every text keeps an empty board, rather than the defaults
  const hasTextData = Boolean(parsed.heading || parsed.closing || Array.isArray(parsed.texts));

  /* Texts saved before revision 1 painted one font size below their stored
     y on the live board - see LAYOUT_REVISION. Folding that in here keeps
     the live board exactly where it was. */
  const storedTexts =
    (parsed.revision ?? 0) < 1
      ? texts.map((text) => ({ ...text, y: clamp(text.y + text.fontSize, 0, 100) }))
      : texts;

  const layout = {
    logo: {
      ...DEFAULT_LAYOUT.logo,
      ...(parsed.logo ?? {}),
      animation: normalizeAnimation(parsed.logo?.animation),
    },
    candidates: normalizeBox(parsed.candidates, DEFAULT_CANDIDATES),
    announcements: normalizeBox(parsed.announcements, DEFAULT_ANNOUNCEMENTS),
    dividers: normalizeDividers(parsed),
    texts: hasTextData ? storedTexts : DEFAULT_LAYOUT.texts,
    images: normalizeMedia(parsed.images),
    videos: normalizeMedia(parsed.videos),
    shapes: normalizeShapes(parsed.shapes),
  };
  layout.cards = normalizeCards(parsed.cards, layout.candidates);
  layout.bulletins = normalizeBulletins(parsed.bulletins);

  layout.version = LAYOUT_VERSION;
  layout.revision = LAYOUT_REVISION;
  layout.layerOrder = normalizeLayerOrder(parsed.layerOrder, layout);

  return layout;
}

/* A layout document from before the free-form change, or from a schema
   bump since, cannot be carried over - treated the same as no document. */
function normalizeStoredLayout(data) {
  if (!data || data.version !== LAYOUT_VERSION) return null;
  return normalizeLayout(data);
}

/** Whether an element (the logo, headline, closing line, a photo, or a text block) is shown. */
export function isVisible(element) {
  return element.visible !== false;
}

/* The published and draft documents of one board. */
const BOARD_DOCS = {
  candidates: { published: boardLayoutDoc, draft: boardLayoutDraftDoc },
  welcome: { published: welcomeLayoutDoc, draft: welcomeLayoutDraftDoc },
  bulletin: { published: bulletinLayoutDoc, draft: bulletinLayoutDraftDoc },
};

function docsFor(board) {
  return BOARD_DOCS[normalizeBoard(board)];
}

/* Subscribes to `ref`; when it holds no stored layout, `fallback()` supplies one
   asynchronously. Unsubscribing also drops a fallback still in flight, so a late
   result can't reach a listener that has moved on. */
function withFallback(ref, listener, pick, fallback) {
  let cancelled = false;
  const unsubscribe = onSnapshot(ref, (snapshot) => {
    const stored = pick(normalizeStoredLayout(snapshot.data()));
    if (stored) {
      listener(stored);
      return;
    }
    fallback()
      .then((layout) => {
        if (!cancelled) listener(layout);
      })
      .catch((error) => console.warn('Could not load the board layout:', error));
  });
  return () => {
    cancelled = true;
    unsubscribe();
  };
}

/** The published layout - what /visual actually shows, as of right now. */
export async function loadBoardLayout(board = 'candidates') {
  const snapshot = await getDoc(docsFor(board).published);
  return normalizeStoredLayout(snapshot.data()) ?? (await unpublishedFallback(board));
}

/* A Welcome or Bulletin board never published starts from the candidate
   board's look (see welcomeSeed / bulletinSeed); the candidate board falls
   back to the defaults. */
async function unpublishedFallback(board) {
  const id = normalizeBoard(board);
  if (id === 'candidates') return DEFAULT_LAYOUT;
  const seed = id === 'welcome' ? welcomeSeed : bulletinSeed;
  return seed(await loadBoardLayout('candidates'));
}

/**
 * Calls `listener` with the published layout now and after each change -
 * from any admin, tab, or device, since this rides Firestore's own realtime
 * updates. Returns an unsubscribe function.
 */
export function subscribeBoardLayout(listener, board = 'candidates') {
  return withFallback(docsFor(board).published, listener, (stored) => stored, () => unpublishedFallback(board));
}

/**
 * The admin's working copy, loaded once when the editor opens. Falls back
 * to the published layout when there is no draft yet, so editing always
 * starts from what is currently live rather than the bare defaults.
 */
export async function loadDraftLayout(board = 'candidates') {
  return (await loadDraftLayoutState(board)).layout;
}

/** loadDraftLayout plus `stored`: whether a draft document actually existed. */
export async function loadDraftLayoutState(board = 'candidates') {
  const snapshot = await getDoc(docsFor(board).draft);
  const stored = normalizeStoredLayout(snapshot.data());
  return { layout: stored ?? (await loadBoardLayout(board)), stored: Boolean(stored) };
}

/** Whether `board` has ever been published (a stored layout, not a fallback). */
export async function hasPublishedLayout(board = 'candidates') {
  const snapshot = await getDoc(docsFor(board).published);
  return Boolean(normalizeStoredLayout(snapshot.data()));
}

/**
 * Calls `listener` with the admin's working copy now and after each change,
 * falling back to the published layout the same way loadDraftLayout does
 * when there is no draft yet. Backs the admin-only draft preview (see
 * VisualBoard's `usePublished` prop) so "what will this look like" never
 * has to mean "what did it look like as of the last Publish".
 */
export function subscribeDraftLayout(listener, board = 'candidates') {
  return withFallback(docsFor(board).draft, listener, (draft) => draft, () => loadBoardLayout(board));
}

/*
 * Firestore rejects any field whose value is `undefined` outright (a
 * synchronous throw, not a rejected promise) - unlike the old
 * localStorage.setItem(JSON.stringify(layout)), where JSON.stringify
 * silently dropped those keys. The editor sets fields like a duplicated
 * element's `groupId` to `undefined` to mean "not in a group", so a layout
 * has to be put through the same JSON round trip before it can be written,
 * to strip them the same way JSON.stringify always did.
 */
function sanitizeForFirestore(value) {
  return JSON.parse(JSON.stringify(value));
}

/*
 * Both saves below are fire-and-forget from the caller's point of view -
 * the editor's own state already updated the moment the admin dragged or
 * typed something, so nothing needs to wait on the network round trip
 * before feeling responsive. A failure is logged, not thrown, matching how
 * a failed localStorage write used to be handled - including a failure
 * Firestore raises synchronously (invalid data), not just a rejected write.
 */

/** Saves the draft only - /visual never sees this until it's published. */
export function saveDraftLayout(layout, board = 'candidates') {
  try {
    setDoc(docsFor(board).draft, sanitizeForFirestore(layout)).catch((error) => {
      console.warn('Could not save the draft board layout:', error);
    });
  } catch (error) {
    console.warn('Could not save the draft board layout:', error);
  }
  return true;
}

/*
 * Settings > Backups: puts a layout from a downloaded file into the draft
 * (never live). Checked like a History entry; throws if it can't be used or
 * the write is refused.
 */
export async function restoreDraftLayout(layout, board = 'candidates') {
  const checked = normalizeStoredLayout(layout);
  if (!checked) throw new Error('That layout is from an older version of the editor and can’t be restored.');
  await setDoc(docsFor(board).draft, sanitizeForFirestore(checked));
}

/** Makes `layout` the published layout /visual reads. */
export function saveBoardLayout(layout, board = 'candidates') {
  try {
    setDoc(docsFor(board).published, sanitizeForFirestore(layout)).catch((error) => {
      console.warn('Could not save the board layout:', error);
    });
  } catch (error) {
    console.warn('Could not save the board layout:', error);
  }
  return true;
}

/*
 * Publishes the current draft: it becomes the live layout /visual shows.
 * Unlike the two saves above, this one is a deliberate admin action, not a
 * side effect of every drag or keystroke - so it awaits both writes and
 * throws if either fails (e.g. the layout, photos included, no longer fits
 * Firestore's 1 MiB document limit), instead of failing silently while the
 * editor still reports success.
 */
export async function publishBoardLayout(layout, board = 'candidates') {
  const data = sanitizeForFirestore(layout);
  const { published, draft } = docsFor(board);
  await Promise.all([setDoc(draft, data), setDoc(published, data)]);
}

/*
 * Named snapshots of a layout, saved on the side so an admin can come back
 * to a look they liked without it living on the live board or the draft -
 * saving one doesn't touch either, and applying one only replaces the draft.
 */

/**
 * Calls `listener` with every saved template, newest first, now and after
 * each change. Returns an unsubscribe function.
 */
export function subscribeTemplates(listener) {
  return onSnapshot(boardTemplatesCollection, (snapshot) => {
    const templates = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
    templates.sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
    listener(templates);
  });
}

/** Every saved template, newest first, fetched once. */
export async function loadTemplates() {
  const snapshot = await getDocs(boardTemplatesCollection);
  const templates = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
  templates.sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
  return templates;
}

/** Saves `layout` as a new named template of `board`; returns it once Firestore confirms it. */
export async function saveTemplate(name, layout, board) {
  const template = {
    name: name.trim() || 'Untitled template',
    savedAt: new Date().toISOString(),
    board,
    layout: sanitizeForFirestore(layout),
  };

  const docRef = await addDoc(boardTemplatesCollection, template);
  return { id: docRef.id, ...template };
}

/** Overwrites template `id` with `layout` from `board`, keeping its name. */
export function updateTemplate(id, layout, board) {
  return setDoc(
    doc(boardTemplatesCollection, id),
    { savedAt: new Date().toISOString(), board, layout: sanitizeForFirestore(layout) },
    { merge: true },
  );
}

/** Changes a template's `name` and/or `board` without touching its layout. */
export function patchTemplate(id, fields) {
  return setDoc(doc(boardTemplatesCollection, id), fields, { merge: true });
}

/**
 * The normalized layout of one of the already-loaded `templates` (from
 * `subscribeTemplates`/`loadTemplates`), or null if `id` isn't among them -
 * a pure lookup, not a Firestore read, since the caller already has the list.
 */
export function applyTemplate(templates, id) {
  const template = templates.find((item) => item.id === id);
  return template ? normalizeLayout(template.layout) : null;
}

export function deleteTemplate(id) {
  deleteDoc(doc(boardTemplatesCollection, id)).catch((error) => {
    console.warn('Could not delete the template:', error);
  });
}

/*
 * Version history: every Publish keeps a copy of what went live, and only
 * the newest HISTORY_LIMIT are kept (boardHistoryPrune.js). Restoring puts a
 * version into the draft, never straight onto the live board.
 */

/** Records a publish. Throws if the record can't be written. */
export async function recordPublish(layout, board = 'candidates') {
  await addDoc(boardHistoryCollection, {
    publishedAt: new Date().toISOString(),
    board: normalizeBoard(board),
    layout: sanitizeForFirestore(layout),
  });
}

/*
 * Deletes the versions beyond the newest HISTORY_LIMIT. Takes the entries the
 * page already holds from subscribeBoardHistory, so nothing is downloaded again.
 */
export function pruneBoardHistory(entries) {
  return Promise.all(idsToPrune(entries).map((id) => deleteDoc(doc(boardHistoryCollection, id))));
}

/** Calls `listener` with the published versions, newest first. Returns an unsubscribe function. */
export function subscribeBoardHistory(listener) {
  return onSnapshot(
    boardHistoryCollection,
    (snapshot) => listener(newestFirst(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })))),
    (error) => console.warn('Could not load the board history:', error)
  );
}

/** A history entry's layout, normalized like any stored layout; null if it is from an older schema. */
export function historyLayout(entry) {
  return normalizeStoredLayout(entry.layout);
}
