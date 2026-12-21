import { useState } from 'react';

import { changeEmail, changePassword } from '../lib/firebase/auth';
import { useToast } from './ToastProvider';

const MIN_PASSWORD = 8;

/*
 * Settings > Account: change the sign-in email or password. `mode` is
 * 'email' or 'password'; both ask for the current password, because Firebase
 * only allows these changes right after a sign-in.
 */
export default function AccountChangeForm({ mode, email, onDone }) {
  const showToast = useToast();
  const [current, setCurrent] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function problem() {
    if (!current) return 'Enter your current password.';
    if (mode === 'email') {
      if (!/^\S+@\S+\.\S+$/.test(newEmail.trim())) return 'Enter a valid email address.';
      if (newEmail.trim().toLowerCase() === email?.toLowerCase()) return 'That is already your email.';
      return '';
    }
    if (next.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
    if (next !== confirm) return 'The new passwords do not match.';
    if (next === current) return 'Choose a password different from the current one.';
    return '';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = problem();
    setError(found);
    if (found) return;
    setBusy(true);
    try {
      if (mode === 'email') {
        await changeEmail(current, newEmail);
        showToast.success(
          `Confirmation link sent to ${newEmail.trim()}. Your sign-in email changes once you click it (check spam).`,
        );
      } else {
        await changePassword(current, next);
        showToast.success('Password changed. Use the new one next time you sign in.');
      }
      onDone();
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return (
    <form className="account-form" onSubmit={handleSubmit} noValidate>
      {mode === 'email' ? (
        <label className="form-label" htmlFor="account-new-email">
          New email
          <input
            id="account-new-email"
            className="form-input"
            type="email"
            autoComplete="email"
            value={newEmail}
            onChange={(event) => setNewEmail(event.target.value)}
            autoFocus
          />
        </label>
      ) : (
        <>
          <label className="form-label" htmlFor="account-new-password">
            New password
            <input
              id="account-new-password"
              className="form-input"
              type="password"
              autoComplete="new-password"
              value={next}
              onChange={(event) => setNext(event.target.value)}
              autoFocus
            />
          </label>
          <label className="form-label" htmlFor="account-confirm-password">
            Type it again
            <input
              id="account-confirm-password"
              className="form-input"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
          </label>
        </>
      )}
      <label className="form-label" htmlFor="account-current-password">
        Current password
        <input
          id="account-current-password"
          className="form-input"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
        />
      </label>
      {mode === 'email' && (
        <p className="upload-link-hint">
          We email a link to the new address; the change happens when you click it. Your admin rights stay the same.
        </p>
      )}
      {error && (
        <p className="account-form-error" role="alert">
          {error}
        </p>
      )}
      <span className="settings-actions">
        <button type="submit" className="primary-button" disabled={busy}>
          {busy ? 'Saving...' : mode === 'email' ? 'Send confirmation link' : 'Change password'}
        </button>
        <button type="button" className="secondary-button" onClick={onDone} disabled={busy}>
          Cancel
        </button>
      </span>
    </form>
  );
}
