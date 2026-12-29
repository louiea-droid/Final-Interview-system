/*
 * Firestore locations for the app's non-candidate, non-announcement state -
 * the board layout, the announcement banner's typography, and saved layout
 * templates. Kept in one place so every doc/collection path is defined once.
 */

import { collection, doc } from 'firebase/firestore';
import { db } from './firestore';

/** Everyone interviewed and everyone in the company. Admin-only: /visual reads the copy below. */
export const candidatesCollection = collection(db, 'candidates');
export const staffCollection = collection(db, 'staff');

/** The people the boards show, for anyone to read - see publicBoardSync.js. */
export const publicBoardDoc = doc(db, 'publicBoard', 'data');

/** The published board layout that /visual reads. */
export const boardLayoutDoc = doc(db, 'settings', 'boardLayout');

/** The admin editor's working copy, published over the doc above on demand. */
export const boardLayoutDraftDoc = doc(db, 'settings', 'boardLayoutDraft');

/** The Welcome board's published layout and draft. */
export const welcomeLayoutDoc = doc(db, 'settings', 'welcomeLayout');
export const welcomeLayoutDraftDoc = doc(db, 'settings', 'welcomeLayoutDraft');

/** The Bulletin board's published layout and draft. */
export const bulletinLayoutDoc = doc(db, 'settings', 'bulletinLayout');
export const bulletinLayoutDraftDoc = doc(db, 'settings', 'bulletinLayoutDraft');

/** The announcement banner's typography (font, size, color, and so on). */
export const announcementStyleDoc = doc(db, 'settings', 'announcementStyle');

/** Board-wide display settings (theme, which candidates show) - see boardSettings.js. */
export const boardSettingsDoc = doc(db, 'settings', 'board');

/** The department list for hires ({ list: [{ name, bg, fg }] }) - see departments.js. */
export const departmentsDoc = doc(db, 'settings', 'departments');

/** Named layout snapshots an admin can re-apply to their draft. */
export const boardTemplatesCollection = collection(db, 'boardTemplates');

/** Upload-page link codes, one doc per code (`active`). Admin-only listing - see uploads.js. */
export const uploadLinksCollection = collection(db, 'uploadLinks');

/** Photos sent from the public upload page, waiting in the Records inbox. Admin-only reads. */
export const submissionsCollection = collection(db, 'submissions');

/** The last few published layouts, for History - see boardLayout.js recordPublish. */
export const boardHistoryCollection = collection(db, 'boardLayoutHistory');
