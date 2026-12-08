import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Building2, Clock, DatabaseBackup, KeyRound, LogOut, Mail, MonitorCog, QrCode } from 'lucide-react';

import { currentUser, sendPasswordReset, signOut } from '../lib/firebase/auth';
import { BOARDS, BOARD_LABELS } from '../lib/boards';
import { DEFAULT_BOARD_SETTINGS, saveBoardSettings, subscribeBoardSettings } from '../lib/boardSettings';
import { useToast } from '../components/ToastProvider';
import TimeField from '../components/TimeField';
import UploadLinkPanel from '../components/UploadLinkPanel';
import DepartmentsPanel from '../components/DepartmentsPanel';
import BoardStatusPanel from '../components/BoardStatusPanel';
import HeaderClocksPanel from '../components/HeaderClocksPanel';
import BackupsPanel from '../components/BackupsPanel';

const BOARD_OPTIONS = [
  {
    key: 'hideEmptyCandidates',
    title: 'Hide the candidate box when nobody is listed',
    hint: 'Instead of "No final interview applicants currently listed." (or "No new interns today." on the Welcome board).',
  },
  {
    key: 'hidePastCandidates',
    title: 'Hide candidates after their interview date',
    hint: 'Philippine time. Candidates with no interview date always stay.',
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
  const [boardSettings, setBoardSettings] = useState(DEFAULT_BOARD_SETTINGS);
  const [signingOut, setSigningOut] = useState(false);
  const [resetSent, setResetSent] = useState(false);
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

      <section className="panel form-panel">
        <div className="panel-header">
          <div className="panel-title-area">
            <div className="panel-title-icon">
              <MonitorCog size={14} />
            </div>
            <div>
              <h2 className="panel-title">Live Board</h2>
              <p className="panel-subtitle">
                Saved online - every screen showing the board follows these straight away.
              </p>
            </div>
          </div>
        </div>

        <div className="form-container settings-options">
          <fieldset className="settings-radio-group">
            <legend>Showing on the TV</legend>
            {BOARDS.map((id) => (
              <label key={id} className="settings-option settings-option-check" htmlFor={`board-live-${id}`}>
                <input
                  id={`board-live-${id}`}
                  type="radio"
                  name="live-board"
                  checked={boardSettings.liveBoard === id}
                  onChange={() => updateBoardSetting('liveBoard', id)}
                />
                <span>
                  <strong>{BOARD_LABELS[id]}</strong>
                </span>
              </label>
            ))}
          </fieldset>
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
                    on their interview day
                  </span>
                )}
              </span>
            </label>
          ))}
        </div>
      </section>

      <SettingsSection icon={Activity} title="Board status" subtitle="What is live on each board, and whether its draft has changes that aren't published yet.">
        <BoardStatusPanel liveBoard={boardSettings.liveBoard} />
      </SettingsSection>

      <SettingsSection icon={QrCode} title="Upload link" subtitle="A link and QR code for sending candidate photos. Uploads wait in the Interviews inbox.">
        <UploadLinkPanel />
      </SettingsSection>

      <SettingsSection icon={Building2} title="Departments" subtitle="The list offered when you mark someone as hired.">
        <DepartmentsPanel />
      </SettingsSection>

      <SettingsSection icon={Clock} title="Header clocks" subtitle="The two clocks in the top bar. Saved in this browser only, like the light/dark theme.">
        <HeaderClocksPanel />
      </SettingsSection>

      <SettingsSection icon={DatabaseBackup} title="Backups" subtitle="Download your data as files, and put a board layout back from one.">
        <BackupsPanel />
      </SettingsSection>

      <SettingsSection icon={KeyRound} title="Account" subtitle="The admin session for this browser.">
        <div className="settings-option">
          <span>
            <strong>Signed in as {user?.email ?? 'Admin'}</strong>
            <small>
              Only admin accounts listed in the database security rules can make changes;
              anyone else can view the board but not edit it.
            </small>
          </span>
          <button type="button" className="secondary-button" onClick={handleSignOut} disabled={signingOut}>
            <LogOut size={13} />
            {signingOut ? 'Signing out...' : 'Sign Out'}
          </button>
        </div>
        <div className="settings-option">
          <span>
            <strong>Change password</strong>
            <small>We email {user?.email ?? 'you'} a link to choose a new password. Your current password keeps working until you do.</small>
          </span>
          <button type="button" className="secondary-button" onClick={handlePasswordReset} disabled={resetSent}>
            <Mail size={13} />
            {resetSent ? 'Email sent' : 'Send reset email'}
          </button>
        </div>
      </SettingsSection>
    </>
  );
}

function SettingsSection({ icon: Icon, title, subtitle, children }) {
  return (
    <section className="panel form-panel">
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
