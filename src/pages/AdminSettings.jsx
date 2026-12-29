import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AtSign, Building2, ExternalLink, Clock, Lock, DatabaseBackup, KeyRound, LogOut, Mail, MonitorCog, QrCode } from 'lucide-react';

import { currentUser, sendPasswordReset, signOut } from '../lib/firebase/auth';
import { DEFAULT_BOARD_SETTINGS, saveBoardSettings, subscribeBoardSettings } from '../lib/boardSettings';
import { useToast } from '../components/ToastProvider';
import TimeField from '../components/TimeField';
import UploadLinkPanel from '../components/UploadLinkPanel';
import DepartmentsPanel from '../components/DepartmentsPanel';
import BoardStatusPanel from '../components/BoardStatusPanel';
import RotationPanel from '../components/RotationPanel';
import HeaderClocksPanel from '../components/HeaderClocksPanel';
import BackupsPanel from '../components/BackupsPanel';
import AccountChangeForm from '../components/AccountChangeForm';
import { saveSidebarAuto, useSidebarAuto } from '../lib/sidebarAuto';

const BOARD_OPTIONS = [
  {
    key: 'hideEmptyCandidates',
    title: 'Hide the candidate box when nobody is listed',
    hint: 'Instead of "No final interview applicants currently listed." (or "No new interns today." on the Welcome board).',
  },
  {
    key: 'hidePastCandidates',
    title: 'Hide candidates after their interview date',
    hint: 'Philippine time. People with an interview time leave 60 minutes after it; with no interview date they always stay.',
  },
];

/*
 * Board settings are stored online, so every screen running /visual follows
 * them the moment a switch moves - there's nothing to Save. The admin
 * panel's light/dark theme is the sun/moon switch in the sidebar.
 *
 * The board's title and card speed aren't here on purpose: they're edited
 * for real in the Visual Board editor, and a second place to change them
 * would just compete with it.
 */
export default function SettingsPage() {
  const navigate = useNavigate();
  const showToast = useToast();
  const sidebarAuto = useSidebarAuto();
  const [boardSettings, setBoardSettings] = useState(DEFAULT_BOARD_SETTINGS);
  const [signingOut, setSigningOut] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [accountForm, setAccountForm] = useState(null);
  const user = currentUser();

  useEffect(() => subscribeBoardSettings(setBoardSettings), []);

  function updateBoardSetting(key, value) {
    saveBoardSettings({ ...boardSettings, [key]: value }).catch(() => {
      showToast.error('Could not save that board setting - check that you are signed in as an admin.');
    });
  }

  async function handlePasswordReset() {
    try {
      await sendPasswordReset();
      setResetSent(true);
      showToast.success(`Password reset email sent to ${user?.email}. Check spam if it doesn't arrive.`);
    } catch {
      showToast.error('Could not send the reset email. Try again in a few minutes.');
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
    navigate('/admin/login', { replace: true });
  }

  return (
    <>
      <header className="dashboard-header">
        <div>
          <p className="greeting-subtitle">Configure the interview board experience.</p>
        </div>
      </header>

      <div className="settings-grid">
      <SettingsSection wide icon={MonitorCog} title="TV board" subtitle="Saved online - every screen showing the board follows these straight away.">
        <BoardStatusPanel
          liveBoard={boardSettings.liveBoard}
          rotating={boardSettings.rotation.enabled}
          onShow={(id) => updateBoardSetting('liveBoard', id)}
        />
        <RotationPanel rotation={boardSettings.rotation} onChange={(rotation) => updateBoardSetting('rotation', rotation)} />
        {BOARD_OPTIONS.map(({ key, title, hint }) => (
          <label key={key} className="settings-option settings-option-check" htmlFor={`board-setting-${key}`}>
            <input
              id={`board-setting-${key}`}
              type="checkbox"
              className="settings-checkbox"
              checked={boardSettings[key]}
              onChange={(event) => updateBoardSetting(key, event.target.checked)}
            />
            <span>
              <strong>{title}</strong>
              <small>{hint}</small>
              {key === 'hidePastCandidates' && boardSettings.hidePastCandidates && (
                /* clicks on this row's own text shouldn't flip the switch it sits in */
                <span
                  className="settings-option-time"
                  onClick={(event) => event.target === event.currentTarget && event.preventDefault()}
                >
                  Leaves the board at
                  <TimeField
                    label="Time on the interview day"
                    value={boardSettings.hidePastTime}
                    onChange={(time) => updateBoardSetting('hidePastTime', time)}
                  />
                  on their interview day, if they have no interview time
                </span>
              )}
            </span>
          </label>
        ))}
        <a className="secondary-button board-status-tv" href="/visual" target="_blank" rel="noreferrer">
          <ExternalLink size={13} />
          Open the TV board
        </a>
      </SettingsSection>

      <SettingsSection icon={QrCode} title="Upload link" subtitle="A link and QR code for sending candidate photos. Uploads wait in the Interviews inbox.">
        <UploadLinkPanel />
      </SettingsSection>

      <SettingsSection icon={Clock} title="Header & sidebar" subtitle="The top bar's clocks and how the sidebar behaves. Saved in this browser only, like the light/dark theme.">
        <label className="settings-option settings-option-check" htmlFor="setting-sidebar-auto">
          <input
            id="setting-sidebar-auto"
            type="checkbox"
            className="settings-checkbox"
            checked={sidebarAuto}
            onChange={(event) => saveSidebarAuto(event.target.checked)}
          />
          <span>
            <strong>Auto-collapse the sidebar</strong>
            <small>Keeps it as a slim row of icons that opens while your mouse is on it.</small>
          </span>
        </label>
        <HeaderClocksPanel />
      </SettingsSection>

      <SettingsSection wide icon={Building2} title="Departments" subtitle="The list offered when you mark someone as hired.">
        <DepartmentsPanel />
      </SettingsSection>

      <SettingsSection icon={DatabaseBackup} title="Backups" subtitle="Download your data as files, and put a board layout back from one.">
        <BackupsPanel />
      </SettingsSection>

      <SettingsSection icon={KeyRound} title="Account" subtitle="The admin session for this browser.">
        <p className="upload-link-hint">
          Signed in as <strong>{user?.email ?? 'Admin'}</strong>. Only admin accounts listed in the database
          security rules can make changes; anyone else can view the board but not edit it.
        </p>
        {accountForm ? (
          <AccountChangeForm mode={accountForm} email={user?.email} onDone={() => setAccountForm(null)} />
        ) : (
        <span className="settings-actions">
          <button type="button" className="secondary-button" onClick={() => setAccountForm('email')}>
            <AtSign size={13} />
            Change email
          </button>
          <button type="button" className="secondary-button" onClick={() => setAccountForm('password')}>
            <Lock size={13} />
            Change password
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={handlePasswordReset}
            disabled={resetSent}
            title={`Emails ${user?.email ?? 'you'} a link to choose a new password. The current one keeps working until then.`}
          >
            <Mail size={13} />
            {resetSent ? 'Reset email sent' : 'Send reset email'}
          </button>
          <button type="button" className="secondary-button" onClick={handleSignOut} disabled={signingOut}>
            <LogOut size={13} />
            {signingOut ? 'Signing out...' : 'Sign Out'}
          </button>
        </span>
        )}
      </SettingsSection>
      </div>
    </>
  );
}

function SettingsSection({ icon: Icon, title, subtitle, wide, children }) {
  return (
    <section className={`panel form-panel settings-card${wide ? ' settings-card-wide' : ''}`}>
      <div className="panel-header">
        <div className="panel-title-area">
          <div className="panel-title-icon">
            <Icon size={14} />
          </div>
          <div>
            <h2 className="panel-title">{title}</h2>
            <p className="panel-subtitle">{subtitle}</p>
          </div>
        </div>
      </div>
      <div className="form-container settings-options">{children}</div>
    </section>
  );
}
