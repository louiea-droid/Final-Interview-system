/*
 * The pure parts of the public photo upload page (/upload/:code) and the
 * Records inbox: link codes, which files are taken, the per-photo cards,
 * and the shape a submission is stored in. No Firebase here, so it runs
 * under plain node for the tests - the writes live in firebase/uploads.js.
 */
import { PHOTO_TYPES, pickImageFiles } from './imageFiles.js';
import { infoFromFileName } from './photoFileName.js';

export const LINK_CODE_LENGTH = 20;
export const MAX_PHOTOS = 30;
export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_NAME = 120;
export const MAX_COURSE = 160;
/* firestore.rules: file_name.size() <= 200 */
export const MAX_FILE_NAME = 200;

/* no 0/o, 1/l/i - the code may be read off a printout */
const CHARSET = 'abcdefghjkmnpqrstuvwxyz23456789';
const CODE_PATTERN = new RegExp(`^[${CHARSET}]{${LINK_CODE_LENGTH}}$`);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** A random, unguessable link code. `random` fills a Uint8Array (injectable for tests). */
export function makeLinkCode(random = (bytes) => crypto.getRandomValues(bytes)) {
  const bytes = new Uint8Array(LINK_CODE_LENGTH);
  random(bytes);
  // ponytail: modulo bias (256 % 31) is ~3% per char, irrelevant at ~99 bits
  return [...bytes].map((byte) => CHARSET[byte % CHARSET.length]).join('');
}

export function isLinkCode(code) {
  return typeof code === 'string' && CODE_PATTERN.test(code);
}

/** Splits picked files into the photos taken and the ones refused (wrong type, or over the limit). */
export function checkSelection(files, alreadyHeld = 0) {
  const list = [...(files ?? [])];
  const images = new Set(pickImageFiles(list));
  const accepted = [];
  const rejected = [];
  for (const file of list) {
    if (!images.has(file)) rejected.push({ name: file.name, reason: 'type' });
    else if (alreadyHeld + accepted.length >= MAX_PHOTOS) rejected.push({ name: file.name, reason: 'limit' });
    else accepted.push(file);
  }
  return { accepted, rejected };
}

/** One photo on the upload page, with name and course read from its file name. */
export function cardFromFile(file) {
  const info = infoFromFileName(file.name);
  return { localId: crypto.randomUUID(), file, name: info?.name ?? '', course: info?.course ?? '' };
}

export function cardProblem(card) {
  const name = card.name.trim();
  if (!name) return 'name-missing';
  if (name.length > MAX_NAME) return 'name-long';
  if (card.course.trim().length > MAX_COURSE) return 'course-long';
  return null;
}

export function canSend(cards, date) {
  return cards.length > 0 && DATE_PATTERN.test(date ?? '') && cards.every((card) => !cardProblem(card));
}

const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

export function submissionPath(code, id, file) {
  return `submissions/${code}/${id}.${EXTENSIONS[file.type] ?? 'jpg'}`;
}

/** The Firestore fields of a submission (the writer adds `created_at`). */
export function submissionDoc(card, { code, date, path }) {
  return {
    name: card.name.trim(),
    course: card.course.trim(),
    interview_date: date,
    photo_path: path,
    file_name: card.file.name.slice(0, MAX_FILE_NAME),
    code,
  };
}

/* storage.rules require size < 10 MB, so a file of exactly 10 MB is shrunk too */
export function needsShrink(size) {
  return size >= MAX_BYTES;
}

export function fitLongSide(width, height, max) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/*
 * A card whose photo already reached Storage (its record then failed) keeps
 * `{ id, path }`, so a retry writes just the record. The rules only allow
 * creating Storage files, so re-uploading would leave a hidden second copy.
 */
export function storedUpload(card) {
  return card.uploaded ?? null;
}

export function markUploaded(cards, localId, uploaded) {
  return cards.map((card) => (card.localId === localId ? { ...card, uploaded } : card));
}

/** After a send stops partway, the cards still to send. */
export function remainingAfterFailure(cards, sentIds) {
  return cards.filter((card) => !sentIds.has(card.localId));
}

/*
 * Where the upload page goes after a send fails: the "link isn't active"
 * screen only when the rules refused it AND the link really is off now.
 * Any other refusal (a file the rules reject) keeps the form, with a retry.
 */
export async function stageAfterSendError(error, checkLinkActive) {
  const refused = error?.code === 'permission-denied' || error?.code === 'storage/unauthorized';
  if (!refused) return 'form';
  try {
    return (await checkLinkActive()) ? 'form' : 'inactive';
  } catch {
    return 'form';
  }
}

/** The submission ids not already sitting in the Add form. */
export function pendingRows(addForms, submissionIds) {
  const present = new Set(addForms.map((form) => form.submission_id).filter(Boolean));
  return submissionIds.filter((id) => !present.has(id));
}

export { PHOTO_TYPES };
