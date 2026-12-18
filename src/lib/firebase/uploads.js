/*
 * Firestore/Storage side of the public photo upload page and the Records
 * inbox. A photo goes to Storage first, then its submission doc; the rules
 * (firestore.rules, storage.rules) accept both only while the link's
 * uploadLinks/{code} doc is active. The pure rules live in uploadSubmissions.js.
 */
import {
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { deleteObject, getBlob, ref, uploadBytes } from 'firebase/storage';

import { db } from './firestore';
import { storage } from './storage';
import { submissionsCollection, uploadLinksCollection } from './collections';
import {
  fitLongSide,
  makeLinkCode,
  needsShrink,
  storedUpload,
  submissionDoc,
  submissionPath,
} from '../uploadSubmissions';
import { SAVED_LONG_SIDE } from '../photoReview';

const linkDoc = (code) => doc(uploadLinksCollection, code);

export function uploadLinkUrl(code) {
  return `${window.location.origin}/upload/${code}`;
}

export async function isLinkActive(code) {
  const snapshot = await getDoc(linkDoc(code));
  return snapshot.exists() && snapshot.data().active === true;
}

/**
 * The photo as a JPEG at most SAVED_LONG_SIDE (2400) px on its long side.
 * With keepIfFits, a photo already within that size (and under the 10 MB
 * Storage limit) comes back untouched.
 */
export async function shrinkImage(file, { quality = 0.9, keepIfFits = false } = {}) {
  const bitmap = await createImageBitmap(file);
  if (keepIfFits && !needsShrink(file.size) && Math.max(bitmap.width, bitmap.height) <= SAVED_LONG_SIDE) {
    bitmap.close();
    return file;
  }
  const { width, height } = fitLongSide(bitmap.width, bitmap.height, SAVED_LONG_SIDE);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error('Could not shrink the photo');
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
}

/** A photo over the 10 MB limit, shrunk to the Edit photos size as a JPEG; anything else as-is. */
export async function prepareFile(file) {
  return needsShrink(file.size) ? shrinkImage(file) : file;
}

/** Sends one card: the photo to Storage, then its submission doc. */
/*
 * Sends one card: the photo to Storage, then its submission doc. If the
 * photo already made it on an earlier try (`storedUpload`), only the doc is
 * written. `onUploaded({ id, path })` lets the page remember a stored photo.
 */
export async function sendSubmission(code, card, date, onUploaded) {
  let upload = storedUpload(card);
  if (!upload) {
    const file = await prepareFile(card.file);
    const id = crypto.randomUUID();
    upload = { id, path: submissionPath(code, id, file) };
    await uploadBytes(ref(storage, upload.path), file, { contentType: file.type });
    onUploaded?.(upload);
  }
  await setDoc(doc(submissionsCollection, upload.id), {
    ...submissionDoc(card, { code, date, path: upload.path }),
    created_at: serverTimestamp(),
  });
}

/* ------------------------------------------------------------------ admin */

/**
 * Calls `listener` with the newest link as `{ code, active }`, or null when
 * none was ever made - so a link switched off still shows (dimmed) and can
 * be switched back on.
 */
export function subscribeCurrentLink(listener, onError) {
  return onSnapshot(
    query(uploadLinksCollection, orderBy('created_at', 'desc'), limit(1)),
    (snapshot) => {
      const latest = snapshot.docs[0];
      listener(latest ? { code: latest.id, active: latest.data().active === true } : null);
    },
    onError
  );
}

export function setLinkActive(code, active) {
  return updateDoc(linkDoc(code), { active });
}

/** Makes a new active link; the old one (if any) stops working. Returns the new code. */
export async function makeNewLink(oldCode) {
  const code = makeLinkCode();
  const batch = writeBatch(db);
  if (oldCode) batch.update(linkDoc(oldCode), { active: false });
  batch.set(linkDoc(code), { active: true, created_at: serverTimestamp() });
  await batch.commit();
  return code;
}

/** Calls `listener` with every waiting submission, newest first. */
export function subscribeSubmissions(listener, onError) {
  return onSnapshot(
    query(submissionsCollection, orderBy('created_at', 'desc')),
    (snapshot) => listener(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }))),
    onError
  );
}

/** The submitted photo as a File for the Add form. Needs the bucket's CORS setting. */
export async function downloadSubmissionFile(submission) {
  const blob = await getBlob(ref(storage, submission.photo_path));
  return new File([blob], submission.file_name || submission.photo_path.split('/').pop(), { type: blob.type });
}

export async function removeSubmission(submission) {
  try {
    await deleteObject(ref(storage, submission.photo_path));
  } catch (error) {
    if (error?.code !== 'storage/object-not-found') throw error;
  }
  await deleteDoc(doc(submissionsCollection, submission.id));
}

export function markSubmissionAdded(id) {
  return updateDoc(doc(submissionsCollection, id), { added: true });
}
