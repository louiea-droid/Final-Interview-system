import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Megaphone, Paintbrush, Pencil, Search, Send, Trash2, Tv } from 'lucide-react';

import { firebaseClient } from '../lib/firebaseBackend';
import { formatCurrentDate, formatScheduledTime } from '../lib/adminTime';
import TablePagination from '../components/TablePagination';
import { useToast } from '../components/ToastProvider';
import { useEscape } from '../lib/useEscape';
import AnnouncementStyleDrawer, { AnnouncementBanner } from '../components/AnnouncementStyleDrawer';
import {
  DEFAULT_ANNOUNCEMENT_STYLE,
  normalizeAnnouncementStyle,
  saveAnnouncementStyle,
  subscribeAnnouncementStyle,
} from '../lib/announcementStyle';
import { FONT_OPTIONS, WEIGHT_OPTIONS } from '../lib/textStyle';
import { isShownOnBoard, isUpcoming } from '../lib/announcementVisibility';
import DateTimeField from '../components/DateTimeField';
import NewsFields, { newsFieldsFrom, newsFieldsToSave } from '../components/NewsFields';
import AlbumsPanel from '../components/AlbumsPanel';
import BulletinBox, { bulletinBoxStyle } from '../components/BulletinBox';
import { normalizeBulletins, showsInStrip } from '../lib/bulletin';

const TABLE_TIME_ZONE = 'Asia/Manila';

/*
 * <input type="datetime-local"> reads and writes local wall-clock time with
 * no timezone info at all, so converting straight through `new Date(...)`
 * (UTC-ish parsing) would silently shift the value by the browser's offset.
 * These round-trip a Date through the browser's own local time instead.
 */
function toDateTimeLocal(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function fromDateTimeLocal(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

const MAX_LENGTH = 240;
const SAMPLE = 'Final interviews resume at 1:00 PM.';

const PLACE_TAGS = { strip: 'Strip', bulletin: 'Bulletin', both: 'Strip + Bulletin' };

/* A big Bulletin box on a mini board, for the Preview card. */
const [PREVIEW_BOX] = normalizeBulletins([{ id: 'news-preview', x: 50, y: 50, width: 80, height: 76 }]);

/* Where an announcement stands right now; the list is grouped in this order. */
const STATUSES = [
  { id: 'live', label: 'On the TV now', pill: 'Live' },
  { id: 'scheduled', label: 'Scheduled', pill: 'Scheduled' },
  { id: 'off', label: 'Off', pill: 'Off' },
];
const statusOf = (a) => (isShownOnBoard(a) ? 'live' : isUpcoming(a) ? 'scheduled' : 'off');

const TABS = [
  { id: 'announcements', label: 'Announcements' },
  { id: 'photos', label: 'Event photos' },
];

export default function AdminAnnouncements() {
  const [tab, setTab] = useState('announcements');
  return (
    <>
      <span className="ann-seg ann-tabs" role="tablist" aria-label="Announcements page">
        {TABS.map(({ id, label }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </span>
      {tab === 'photos' ? <div className="ann-page"><AlbumsPanel /></div> : <AnnouncementsTab />}
    </>
  );
}

function AnnouncementsTab() {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const showToast = useToast();

  const [message, setMessage] = useState('');
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [posting, setPosting] = useState(false);
  const [news, setNews] = useState(() => newsFieldsFrom(null));

  const [editingId, setEditingId] = useState(null);
  const [editMessage, setEditMessage] = useState('');
  const [editScheduleEnabled, setEditScheduleEnabled] = useState(false);
  const [editScheduledAt, setEditScheduledAt] = useState('');
  const [editNews, setEditNews] = useState(() => newsFieldsFrom(null));
  const [announcementToDelete, setAnnouncementToDelete] = useState(null);
  useEscape(() => setAnnouncementToDelete(null), Boolean(announcementToDelete));

  /*
   * How announcements look on the board - saved straight to Firestore as
   * each control changes, same as the light/dark theme toggle, since there's
   * no draft/publish step here. subscribeAnnouncementStyle keeps this in
   * sync with any other admin tab or device too.
   */
  const [style, setStyle] = useState(DEFAULT_ANNOUNCEMENT_STYLE);

  useEffect(() => {
    return subscribeAnnouncementStyle(setStyle);
  }, []);
  const [styleOpen, setStyleOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');

  function updateStyle(patch) {
    setStyle((current) => {
      const next = normalizeAnnouncementStyle({ ...current, ...patch });
      saveAnnouncementStyle(next);
      return next;
    });
  }

  function resetStyle() {
    setStyle(DEFAULT_ANNOUNCEMENT_STYLE);
    saveAnnouncementStyle(DEFAULT_ANNOUNCEMENT_STYLE);
    showToast.success('Announcement style reset to default.');
  }

  async function loadAnnouncements() {
    setLoading(true);

    const { data, error } = await firebaseClient
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      showToast.error(error.message);
    } else {
      setAnnouncements(data ?? []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadAnnouncements();
  }, []);

  async function postAnnouncement(event) {
    event.preventDefault();

    const trimmed = message.trim();
    if (!trimmed) return;
    if (scheduleEnabled && !scheduledAt) return;

    setPosting(true);

    const extra = await newsFieldsToSave(news);
    if (extra.error) {
      setPosting(false);
      showToast.error(extra.error.message);
      return;
    }

    const { error } = await firebaseClient.from('announcements').insert({
      message: trimmed,
      ...extra.values,
      active: true,
      scheduled_at: scheduleEnabled ? fromDateTimeLocal(scheduledAt) : null,
    });

    setPosting(false);

    if (error) {
      showToast.error(error.message);
      return;
    }

    setMessage('');
    setNews(newsFieldsFrom(null));
    setScheduleEnabled(false);
    setScheduledAt('');
    showToast.success(
      scheduleEnabled && scheduledAt
        ? 'Announcement scheduled.'
        : 'Announcement posted to the board.'
    );
    await loadAnnouncements();
  }

  async function toggleActive(id, nextValue) {
    const { error } = await firebaseClient
      .from('announcements')
      .update({ active: nextValue })
      .eq('id', id);

    if (error) {
      showToast.error(error.message);
      return;
    }

    setAnnouncements((current) =>
      current.map((announcement) =>
        announcement.id === id ? { ...announcement, active: nextValue } : announcement
      )
    );
  }

  function startEditing(announcement) {
    setEditingId(announcement.id);
    setEditMessage(announcement.message);
    setEditScheduleEnabled(Boolean(announcement.scheduled_at));
    setEditScheduledAt(toDateTimeLocal(announcement.scheduled_at));
    setEditNews(newsFieldsFrom(announcement));
  }

  function cancelEditing() {
    setEditingId(null);
    setEditMessage('');
    setEditScheduleEnabled(false);
    setEditScheduledAt('');
  }

  async function saveEdit(event) {
    event.preventDefault();
    if (!editingId) return;

    const trimmed = editMessage.trim();
    if (!trimmed) return;
    if (editScheduleEnabled && !editScheduledAt) return;

    const extra = await newsFieldsToSave(editNews);
    if (extra.error) {
      showToast.error(extra.error.message);
      return;
    }

    const { error } = await firebaseClient
      .from('announcements')
      .update({
        message: trimmed,
        ...extra.values,
        scheduled_at: editScheduleEnabled ? fromDateTimeLocal(editScheduledAt) : null,
      })
      .eq('id', editingId);

    if (error) {
      showToast.error(error.message);
      return;
    }

    showToast.success('Announcement updated.');
    cancelEditing();
    await loadAnnouncements();
  }

  async function removeAnnouncement(id) {
    const { error } = await firebaseClient.from('announcements').delete().eq('id', id);

    if (error) {
      showToast.error(error.message);
      return;
    }

    setAnnouncements((current) => current.filter((announcement) => announcement.id !== id));
    setAnnouncementToDelete(null);
  }

  const searched = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const rows = term ? announcements.filter((a) => a.message.toLowerCase().includes(term)) : announcements;
    return rows.map((a) => ({ ...a, status: statusOf(a) }));
  }, [announcements, searchTerm]);

  const counts = useMemo(() => {
    const result = { all: searched.length, live: 0, scheduled: 0, off: 0 };
    searched.forEach((a) => (result[a.status] += 1));
    return result;
  }, [searched]);

  // grouped by status (live, scheduled, off), newest first inside each group
  const filteredAnnouncements = useMemo(() => {
    const order = STATUSES.map((s) => s.id);
    return searched
      .filter((a) => statusFilter === 'all' || a.status === statusFilter)
      .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  }, [searched, statusFilter]);

  const liveAnnouncements = announcements.filter((a) => isShownOnBoard(a) && showsInStrip(a));
  const fontLabel = FONT_OPTIONS.find((o) => o.value === style.fontFamily)?.label;
  const weightLabel = WEIGHT_OPTIONS.find((o) => o.value === style.weight)?.label;

  const pagedAnnouncements = useMemo(
    () => filteredAnnouncements.slice((page - 1) * pageSize, page * pageSize),
    [filteredAnnouncements, page, pageSize]
  );

  useEffect(() => {
    const pageCount = Math.max(1, Math.ceil(filteredAnnouncements.length / pageSize));
    if (page > pageCount) setPage(pageCount);
  }, [filteredAnnouncements.length, page, pageSize]);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, statusFilter]);

  return (
    <div className="ann-page">
      <header className="dashboard-header">
        <div>
          <p className="greeting-subtitle">Messages that scroll across the banner on the TV board.</p>
        </div>
      </header>

      <div className="ann-top">
        <section className="panel form-panel">
          <div className="panel-header">
            <div className="panel-title-area">
              <div className="panel-title-icon">
                <Megaphone size={14} />
              </div>
              <div>
                <h2 className="panel-title">New announcement</h2>
                <p className="panel-subtitle">Shows on the TV as soon as you post it, unless you schedule it.</p>
              </div>
            </div>
          </div>

          <form className="form-container ann-compose" onSubmit={postAnnouncement}>
            <label className="form-label" htmlFor="announcement-message">
              Message
            </label>
            <textarea
              id="announcement-message"
              className="form-input form-textarea"
              rows={3}
              required
              maxLength={MAX_LENGTH}
              placeholder={`e.g. ${SAMPLE}`}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
            <small className="ann-count">
              {message.length} / {MAX_LENGTH}
            </small>

            <NewsFields value={news} onChange={setNews} idPrefix="announcement" />

            {scheduleEnabled && (
              <DateTimeField
                value={scheduledAt}
                onChange={setScheduledAt}
                min={toDateTimeLocal(new Date().toISOString())}
                placeholder="Pick the date and time it goes live"
              />
            )}

            <div className="ann-compose-actions">
              <span className="ann-seg" role="group" aria-label="When to post">
                <button type="button" aria-pressed={!scheduleEnabled} onClick={() => setScheduleEnabled(false)}>
                  Post now
                </button>
                <button type="button" aria-pressed={scheduleEnabled} onClick={() => setScheduleEnabled(true)}>
                  <CalendarClock size={13} />
                  Schedule
                </button>
              </span>
              <button
                type="submit"
                className="primary-button"
                disabled={posting || !message.trim() || (scheduleEnabled && !scheduledAt)}
              >
                <Send size={13} />
                {posting ? 'Posting...' : scheduleEnabled ? 'Schedule announcement' : 'Post announcement'}
              </button>
            </div>
          </form>
        </section>

        <section className="panel form-panel">
          <div className="panel-header">
            <div className="panel-title-area">
              <div className="panel-title-icon">
                <Tv size={14} />
              </div>
              <div>
                <h2 className="panel-title">Preview</h2>
                <p className="panel-subtitle">The TV banner, with what you're typing.</p>
              </div>
            </div>
            <button type="button" className="secondary-button" onClick={() => setStyleOpen(true)}>
              <Paintbrush size={13} />
              Banner style
            </button>
          </div>

          <div className="form-container">
            <div className="ann-tv">
              <div className="ann-tv-label">
                <span>TV banner</span>
                <span>
                  {liveAnnouncements.length === 0
                    ? 'Nothing on the TV'
                    : liveAnnouncements.length === 1
                      ? '1 on the TV'
                      : `${liveAnnouncements.length} on the TV · ${style.cycleSeconds} s each`}
                </span>
              </div>
              {news.showIn !== 'bulletin' ? (
                <AnnouncementBanner style={style} text={message.trim() || liveAnnouncements[0]?.message || SAMPLE} />
              ) : (
                <p className="ann-style-summary">This one won't show in the strip.</p>
              )}
            </div>
            {news.showIn !== 'strip' && (
              <div className="ann-tv">
                <div className="ann-tv-label">
                  <span>Bulletin board</span>
                </div>
                <NewsPreview fields={news} message={message.trim() || SAMPLE} />
              </div>
            )}
            <p className="ann-style-summary">
              {fontLabel} {weightLabel} · {style.showIcon ? `${style.icon} icon` : 'no icon'} · {style.cycleSeconds} s per message
            </p>
          </div>
        </section>
      </div>

      <section className="panel table-panel ann-list-panel">
        <div className="panel-header">
          <div className="panel-title-area">
            <div className="panel-title-icon">
              <Megaphone size={12} strokeWidth={2.2} />
            </div>
            <div>
              <h2 className="panel-title">All announcements</h2>
              <p className="panel-subtitle">Switch one off to take it off the TV without deleting it.</p>
            </div>
          </div>
        </div>

        <div className="ann-tools">
          <div className="table-search">
            <Search size={13} />
            <input
              type="search"
              className="table-search-input"
              placeholder="Search announcements..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              aria-label="Search announcements"
            />
          </div>
          <span className="ann-seg" role="group" aria-label="Show">
            {[{ id: 'all', label: 'All' }, ...STATUSES].map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={statusFilter === id} onClick={() => setStatusFilter(id)}>
                {id === 'live' ? 'On the TV' : label} <span className="ann-seg-count">{counts[id]}</span>
              </button>
            ))}
          </span>
        </div>

        {loading ? (
          <div className="loading-state">Loading announcements...</div>
        ) : (
          <ul className="ann-list">
            {pagedAnnouncements.map((announcement, index) => {
              const active = announcement.active !== false;
              const status = STATUSES.find((s) => s.id === announcement.status);
              const newGroup = index === 0 || pagedAnnouncements[index - 1].status !== announcement.status;
              return (
                <li key={announcement.id}>
                  {newGroup && (
                    <h3 className="ann-group-title">
                      {status.label} <span>{counts[status.id]}</span>
                    </h3>
                  )}
                  <div className={`ann-row is-${status.id}`}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={active}
                      className={`visual-toggle ${active ? 'on' : ''}`}
                      onClick={() => toggleActive(announcement.id, !active)}
                      aria-label={`${active ? 'Take this announcement off' : 'Put this announcement on'} the TV`}
                      title={active ? 'On - switch off to take it off the TV' : 'Off - switch on to show it'}
                    >
                      <span className="visual-toggle-track">
                        <span className="visual-toggle-thumb" />
                      </span>
                    </button>

                    <div className="ann-row-text">
                      <strong>{announcement.headline ? `${announcement.headline} · ${announcement.message}` : announcement.message}</strong>
                      <small>
                        {status.id === 'scheduled' ? (
                          <>
                            <CalendarClock size={12} />
                            Goes live {formatScheduledTime(new Date(announcement.scheduled_at), TABLE_TIME_ZONE)}
                          </>
                        ) : (
                          `Posted ${formatCurrentDate(new Date(announcement.created_at), TABLE_TIME_ZONE)}`
                        )}
                      </small>
                    </div>

                    <span className="ann-place">{PLACE_TAGS[announcement.show_in ?? 'strip']}</span>

                    <span className={`ann-pill is-${status.id}`}>{status.pill}</span>

                    <span className="ann-row-actions">
                      <button
                        type="button"
                        className="edit-button"
                        onClick={() => startEditing(announcement)}
                        aria-label="Edit announcement"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        type="button"
                        className="delete-button"
                        onClick={() => setAnnouncementToDelete(announcement)}
                        aria-label="Remove announcement"
                      >
                        <Trash2 size={12} />
                      </button>
                    </span>
                  </div>
                </li>
              );
            })}

            {!pagedAnnouncements.length && (
              <li className="empty-state">
                {searchTerm.trim() || statusFilter !== 'all'
                  ? 'No announcements match.'
                  : 'No announcements posted yet. Write one above and click Post announcement.'}
              </li>
            )}
          </ul>
        )}

        {!loading && (
          <TablePagination
            page={page}
            pageSize={pageSize}
            totalItems={filteredAnnouncements.length}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            itemLabel="announcements"
          />
        )}
      </section>

      <AnnouncementStyleDrawer
        open={styleOpen}
        onClose={() => setStyleOpen(false)}
        style={style}
        onChange={updateStyle}
        onReset={resetStyle}
        sample={message.trim() || liveAnnouncements[0]?.message || SAMPLE}
      />

      {editingId && (
        <div className="confirmation-overlay">
          <form
            className="candidate-edit-popup"
            onSubmit={saveEdit}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-announcement-title"
          >
            <h2 id="edit-announcement-title">Edit Announcement</h2>

            <label className="form-label" htmlFor="edit-announcement-message">
              Message
            </label>
            <textarea
              id="edit-announcement-message"
              className="form-input form-textarea"
              rows={4}
              required
              maxLength={240}
              value={editMessage}
              onChange={(event) => setEditMessage(event.target.value)}
            />

            <NewsFields value={editNews} onChange={setEditNews} idPrefix="edit-announcement" />

            <label className="settings-option">
              <span className="settings-option-label">
                <CalendarClock size={13} />
                Schedule for later
              </span>
              <input
                type="checkbox"
                checked={editScheduleEnabled}
                onChange={(event) => setEditScheduleEnabled(event.target.checked)}
              />
            </label>

            {editScheduleEnabled && (
              <DateTimeField
                value={editScheduledAt}
                onChange={setEditScheduledAt}
                min={toDateTimeLocal(new Date().toISOString())}
                placeholder="Select date and time"
              />
            )}

            <div className="confirmation-actions">
              <button type="button" className="secondary-button" onClick={cancelEditing}>
                Cancel
              </button>
              <button type="submit" className="confirm-delete-button">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {announcementToDelete && (
        <div className="confirmation-overlay" role="presentation">
          <div
            className="confirmation-popup"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-announcement-title"
          >
            <h2 id="delete-announcement-title">
              Are you sure you want to remove this announcement?
            </h2>

            <div className="confirmation-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setAnnouncementToDelete(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="confirm-delete-button"
                onClick={() => removeAnnouncement(announcementToDelete.id)}
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* The news item as a big Bulletin box shows it, on a mini 16:9 board. */
function NewsPreview({ fields, message }) {
  const [localUrl, setLocalUrl] = useState(null);
  useEffect(() => {
    if (!fields.file) {
      setLocalUrl(null);
      return undefined;
    }
    const url = URL.createObjectURL(fields.file);
    setLocalUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [fields.file]);

  const item = {
    type: 'news',
    id: 'news-preview',
    headline: fields.headline.trim(),
    message,
    photo_url: localUrl ?? fields.photoUrl,
    photo_crop: fields.photoCrop,
  };
  return (
    <div className="ann-bulletin-preview">
      <div className="absolute" style={bulletinBoxStyle(PREVIEW_BOX)}>
        <BulletinBox box={PREVIEW_BOX} items={[item]} />
      </div>
    </div>
  );
}
