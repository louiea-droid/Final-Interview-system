/*
 * Admin sign-in through Firebase Authentication (email/password). The real
 * access check is in firestore.rules and storage.rules, which only let the
 * listed admin UIDs write - RequireAuth just keeps the admin screens tidy.
 */

import {
  EmailAuthProvider,
  getAuth,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updatePassword,
  verifyBeforeUpdateEmail,
} from 'firebase/auth';
import { firebaseApp } from './config';

export const auth = getAuth(firebaseApp);

const MESSAGES = {
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/invalid-email': 'Incorrect email or password.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/user-not-found': 'Incorrect email or password.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'Could not reach the sign-in service. Check your connection.',
};

function toAdmin(user) {
  return user ? { email: user.email, uid: user.uid } : null;
}

export function currentUser() {
  return toAdmin(auth.currentUser);
}

export async function signIn(email, password) {
  try {
    return toAdmin((await signInWithEmailAndPassword(auth, email.trim(), password)).user);
  } catch (error) {
    throw new Error(MESSAGES[error.code] ?? 'Sign-in failed. Please try again.');
  }
}

export function signOut() {
  return firebaseSignOut(auth);
}

/** Calls `listener` with the admin (or null) now and on every change. */
export function onAuthChange(listener) {
  return onAuthStateChanged(auth, (user) => listener(toAdmin(user)));
}

/** Emails the signed-in admin a link to choose a new password. */
export function sendPasswordReset() {
  return sendPasswordResetEmail(auth, auth.currentUser.email);
}

const CHANGE_MESSAGES = {
  ...MESSAGES,
  'auth/invalid-credential': 'Your current password is incorrect.',
  'auth/wrong-password': 'Your current password is incorrect.',
  'auth/invalid-email': 'That email address is not valid.',
  'auth/invalid-new-email': 'That email address is not valid.',
  'auth/email-already-in-use': 'Another account already uses that email.',
  'auth/weak-password': 'Choose a longer password (at least 8 characters).',
  'auth/password-does-not-meet-requirements': 'That password does not meet the requirements.',
};

/* Firebase only allows these changes right after a sign-in, so the current password is checked first. */
async function withCurrentPassword(currentPassword, change) {
  const user = auth.currentUser;
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
    return await change(user);
  } catch (error) {
    throw new Error(CHANGE_MESSAGES[error.code] ?? 'That did not work. Please try again.');
  }
}

/** Sets a new password for the signed-in admin. */
export function changePassword(currentPassword, newPassword) {
  return withCurrentPassword(currentPassword, (user) => updatePassword(user, newPassword));
}

/**
 * Starts an email change: Firebase emails a link to the new address, and the
 * sign-in email changes only once that link is clicked. Admin rights follow
 * the account's UID, so they stay the same.
 */
export function changeEmail(currentPassword, newEmail) {
  return withCurrentPassword(currentPassword, (user) => verifyBeforeUpdateEmail(user, newEmail.trim()));
}
