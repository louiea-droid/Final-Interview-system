import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BriefcaseBusiness,
  CalendarClock,
  CalendarDays,
  ExternalLink,
  GripVertical,
  Images,
  Megaphone,
  MonitorPlay,
  Pencil,
  Plus,
  UserPlus,
  UserRound,
  UsersRound,
} from 'lucide-react';

// local stand-in for the backend; same query API, no network
import { firebaseClient, subscribeAnnouncements, subscribeCandidates } from '../lib/firebaseBackend';
import {
  formatScheduledTime,
  getEasternBatchStart,
  isSameDay,
  formatLongDate,
  toDayKey,
} from '../lib/adminTime';
import { isShownOnBoard as isCandidateShownOnBoard, nowKey, welcomeInterns } from '../lib/candidateVisibility';
import { isShownOnBoard as isAnnouncementShownOnBoard, isUpcoming } from '../lib/announcementVisibility';
import { showsInStrip } from '../lib/bulletin';
import { isVisible, subscribeBoardLayout } from '../lib/boardLayout';
import { isCarousel } from '../lib/shapeStyle';
import CandidateDetailsModal from '../components/CandidateDetailsModal';
import CandidatePhoto from '../components/CandidatePhoto';
import TablePagination from '../components/TablePagination';
import HiringCard from '../components/HiringCard';
import SkeletonRows from '../components/SkeletonRows';
import { interviewsThisWeek } from '../lib/dashboardStats';
import { useToast } from '../components/ToastProvider';
import { DEFAULT_BOARD_SETTINGS, saveBoardSettings, subscribeBoardSettings } from '../lib/boardSettings';
import { BOARDS, BOARD_LABELS } from '../lib/boards';

/*
 * The list is scoped to one day, in the same zone the interview batches are
 * cut on, so "today" means the same thing here as it does everywhere else.
 */
const LIST_TIME_ZONE = 'America/New_York';

export default function AdminPage() {
  const [candidates, setCandidates] = useState([]);
  const [totalCandidates, setTotalCandidates] = useState(0);
  const [announcements, setAnnouncements] = useState([]);
  /*
   * The table above only ever loads today's batch (see loadCandidates), but
   * "shown on the visual board" and "added today" need every candidate
   * regardless of batch, so those two stats ride the same live subscription
   * the public board itself uses.
   */
  const [allCandidates, setAllCandidates] = useState([]);
  const [boardLayout, setBoardLayout] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const showToast = useToast();
  const [viewingCandidate, setViewingCandidate] = useState(null);
  const [draggingCandidateId, setDraggingCandidateId] = useState(null);
  const batchStartKey = useRef(getEasternBatchStart().toISOString());

  async function loadCandidates() {
    setLoading(true);

    const batchStart = getEasternBatchStart();
    const [batchResult, totalResult] = await Promise.all([
      firebaseClient
        .from('candidates')
        .select('*')
        .or(`status.neq.Completed,created_at.gte.${batchStart.toISOString()}`)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      firebaseClient
        .from('candidates')
        .select('id', { count: 'exact', head: true }),
    ]);

    if (batchResult.error || totalResult.error) {
      showToast.error(
        batchResult.error?.message ?? totalResult.error?.message ?? 'Unable to load candidates.'
      );
    } else {
      setCandidates(batchResult.data ?? []);
      setTotalCandidates(totalResult.count ?? 0);
    }

    setLoading(false);
  }

  async function moveCandidate(draggedId, targetId) {
    if (draggedId === targetId) return;

    const draggedIndex = candidates.findIndex((candidate) => candidate.id === draggedId);
    const targetIndex = candidates.findIndex((candidate) => candidate.id === targetId);

    if (draggedIndex < 0 || targetIndex < 0) return;

    const reorderedCandidates = [...candidates];
    const [draggedCandidate] = reorderedCandidates.splice(draggedIndex, 1);
    const insertIndex = targetIndex > draggedIndex ? targetIndex - 1 : targetIndex;
    reorderedCandidates.splice(insertIndex, 0, draggedCandidate);
    const orderedCandidates = reorderedCandidates.map((candidate, index) => ({
      ...candidate,
      sort_order: index + 1,
    }));

    setCandidates(orderedCandidates);

    const results = await Promise.all(
      orderedCandidates.map((candidate) =>
        firebaseClient
          .from('candidates')
          .update({ sort_order: candidate.sort_order })
          .eq('id', candidate.id)
      )
    );
    const failedResult = results.find((result) => result.error);

    if (failedResult?.error) {
      showToast.error(`Unable to save candidate order: ${failedResult.error.message}`);
      loadCandidates();
    }
  }

  useEffect(() => {
    loadCandidates();
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      const nextBatchStartKey = getEasternBatchStart().toISOString();

      if (nextBatchStartKey !== batchStartKey.current) {
        batchStartKey.current = nextBatchStartKey;
        loadCandidates();
      }
    }, 30000);

    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    return subscribeAnnouncements(setAnnouncements);
  }, []);

  /*
   * A scheduled announcement going live, or an upcoming one falling off the
   * list, is purely a function of the clock - nothing about the Firestore
   * data itself changes at that moment, so nothing would otherwise trigger
   * a re-render right when it matters.
   */
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    return subscribeCandidates(setAllCandidates);
  }, []);

  useEffect(() => {
    return subscribeBoardLayout(setBoardLayout);
  }, []);

  const [boardSettings, setBoardSettings] = useState(DEFAULT_BOARD_SETTINGS);
  useEffect(() => subscribeBoardSettings(setBoardSettings), []);
  const liveBoard = boardSettings.liveBoard;

  async function updateStatus(id, status) {
    const { error } = await firebaseClient
      .from('candidates')
      .update({ status })
      .eq('id', id);

    if (error) {
      showToast.error(error.message);
      return;
    }

    setCandidates((current) =>
      current.map((candidate) =>
        candidate.id === id
          ? { ...candidate, status }
          : candidate
      )
    );
  }

  async function toggleShowOnBoard(
    id,
    nextValue
  ) {
    const { error } = await firebaseClient
      .from('candidates')
      .update({ show_in_visual: nextValue })
      .eq('id', id);

    if (error) {
      showToast.error(error.message);
      return;
    }

    setCandidates((current) =>
      current.map((candidate) =>
        candidate.id === id
          ? { ...candidate, show_in_visual: nextValue }
          : candidate
      )
    );
  }

  /*
   * The list shows only candidates being interviewed today. Rows without an
   * interview date are left out rather than shown always, so the count in the
   * panel header and the pagination range agree with what is on screen.
   */
  const todaysCandidates = useMemo(
    () =>
      candidates.filter((candidate) =>
        isSameDay(candidate.interview_date, new Date(), LIST_TIME_ZONE)
      ),
    [candidates]
  );

  const pagedCandidates = useMemo(
    () => todaysCandidates.slice((page - 1) * pageSize, page * pageSize),
    [todaysCandidates, page, pageSize]
  );

  /*
   * Deleting the last row of the final page, or narrowing the page size,
   * would otherwise leave the view sitting past the end of the list.
   */
  useEffect(() => {
    const pageCount = Math.max(1, Math.ceil(todaysCandidates.length / pageSize));
    if (page > pageCount) setPage(pageCount);
  }, [todaysCandidates.length, page, pageSize]);

  const stats = useMemo(() => {
    const total = totalCandidates;

    // Same rule the public board itself uses (isShownOnBoard), over every
    // candidate rather than just today's batch - a candidate hidden from
    // the board can still be part of today's list, and vice versa.
    const shownOnBoard = allCandidates.filter(isCandidateShownOnBoard).length;

    const newInterns = welcomeInterns(allCandidates, nowKey()).length;
    const thisWeek = interviewsThisWeek(allCandidates, nowKey().slice(0, 10));

    return {
      total,
      shownOnBoard,
      newInterns,
      thisWeek,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `now` re-runs it as the Manila day rolls over
  }, [allCandidates, totalCandidates, now]);

  // Photos held by every visible photo-frame shape on the board - a static
  // frame counts its one photo, a carousel frame counts every photo it
  // cycles through.
  const picturesShown = useMemo(() => {
    if (!boardLayout) return 0;

    return boardLayout.shapes
      .filter((shape) => shape.kind === 'frame' && isVisible(shape))
      .reduce((sum, shape) => {
        if (isCarousel(shape)) return sum + shape.photos.length;
        return sum + (shape.fill?.type === 'image' && shape.fill.url ? 1 : 0);
      }, 0);
  }, [boardLayout]);

  // The board itself rotates through every announcement that's currently
  // live (on and, if scheduled, past its time), oldest first - the one
  // it's showing (or about to show) right now is whichever sorts first
  // under that same rule.
  const currentAnnouncement = useMemo(() => {
    const live = announcements
      .filter((announcement) => isAnnouncementShownOnBoard(announcement) && showsInStrip(announcement))
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

    return live[0] ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [announcements, now]);

  // Switched on but still waiting on their scheduled time, soonest first -
  // set from the scheduler on the Announcements page.
  const upcomingAnnouncements = useMemo(() => {
    return announcements
      .filter(isUpcoming)
      .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [announcements, now]);

  const interviewDateBreakdown = useMemo(() => {
    const counts = new Map();

    candidates.forEach((candidate) => {
      const key = toDayKey(candidate.interview_date, LIST_TIME_ZONE) ?? 'unscheduled';
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });

    const scheduled = Array.from(counts.entries())
      .filter(([date]) => date !== 'unscheduled')
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count }));

    return {
      scheduled,
      unscheduledCount: counts.get('unscheduled') ?? 0,
    };
  }, [candidates]);

  const otherBoards = BOARDS.filter((id) => id !== liveBoard);
  const rotation = boardSettings.rotation;
  const turns = rotation.steps.map((step) => `${BOARD_LABELS[step.board]} ${step.seconds} s`).join(' · ');
  const greeting = greetingFor(Number(nowKey().slice(11, 13)));

  function switchTv(target) {
    saveBoardSettings({ ...boardSettings, liveBoard: target }).then(
      () => showToast.success(`The TV now shows the ${BOARD_LABELS[target]}.`),
      () => showToast.error('Could not switch the TV - check that you are signed in as an admin.')
    );
  }

  return (
    <div className="dash-page">
      <header className="dash-hello">
        <div>
          <h1>{greeting}</h1>
          <p>
            {MANILA_DAY.format(new Date())} · {todaysCandidates.length}{' '}
            {todaysCandidates.length === 1 ? 'interview' : 'interviews'} today · {rotation.enabled ? 'the TV is taking turns' : `${BOARD_LABELS[liveBoard]} is on the TV`}
          </p>
        </div>
        <div className="dash-actions">
          <Link to="/admin/records?add=1" className="primary-button">
            <Plus size={13} />
            Add candidate
          </Link>
          <Link to="/admin/announcements" className="secondary-button">
            <Megaphone size={13} />
            Post announcement
          </Link>
          <a href="/visual" target="_blank" rel="noopener noreferrer" className="secondary-button">
            <ExternalLink size={13} />
            Open the TV
          </a>
        </div>
      </header>

      <section className="dash-kpis">
        <Kpi to="/admin/records" icon={CalendarDays} label="Interviews today" value={todaysCandidates.length}>
          <b>{stats.thisWeek}</b> this week · {stats.total} in total
        </Kpi>
        <Kpi icon={MonitorPlay} label="On the candidate board" value={stats.shownOnBoard}>
          {stats.shownOnBoard === 1 ? 'person' : 'people'} shown right now
        </Kpi>
        <Kpi to="/admin/hired" icon={UserPlus} label="Starting today" value={stats.newInterns}>
          on the Welcome board
        </Kpi>
        <Kpi icon={Images} label="Photos on the board" value={picturesShown}>
          in frames and carousels
        </Kpi>
      </section>

      <div className="dash-columns">
        <div className="dash-column">
          <DashCard
            icon={UsersRound}
            title="Today's interviews"
            subtitle="Drag to change the board order. Switch someone off to hide them from the TV."
            action={<Link to="/admin/records" className="dash-link">All interviews <ArrowRight size={12} /></Link>}
          >
            {boardLayout && !isVisible(boardLayout.candidates) && (
              <div className="visibility-alert">
                <AlertTriangle size={13} />
                <span>
                  The candidates panel is hidden on the visual board - the switches below won't take effect until
                  it's turned back on in the <Link to="/admin/visual-board">Visual Board editor</Link>.
                </span>
              </div>
            )}

            {loading ? (
              <SkeletonRows count={3} label="Loading today's candidates" />
            ) : pagedCandidates.length ? (
              <ul className="dash-list">
                {pagedCandidates.map((candidate) => {
                  const shown = isCandidateShownOnBoard(candidate);
                  return (
                    <li
                      key={candidate.id}
                      className={`dash-item${draggingCandidateId === candidate.id ? ' dragging-row' : ''}`}
                      draggable
                      onDragStart={() => setDraggingCandidateId(candidate.id)}
                      onDragEnd={() => setDraggingCandidateId(null)}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => {
                        event.preventDefault();
                        if (draggingCandidateId) void moveCandidate(draggingCandidateId, candidate.id);
                        setDraggingCandidateId(null);
                      }}
                    >
                      <span className="candidate-drag-handle" aria-hidden="true">
                        <GripVertical size={14} />
                      </span>
                      <button
                        type="button"
                        className="candidate-info dash-person"
                        onClick={() => setViewingCandidate(candidate)}
                        aria-label={`View ${candidate.name}'s details`}
                      >
                        {candidate.photo_url ? (
                          <CandidatePhoto className="candidate-avatar" url={candidate.photo_url} crop={candidate.photo_crop} alt={candidate.name} />
                        ) : (
                          <div className="candidate-avatar no-photo-avatar">
                            <UserRound size={13} />
                          </div>
                        )}
                        <span>
                          <span className="candidate-name">{candidate.name}</span>
                          <span className="candidate-course">{candidate.course || 'No course'}</span>
                        </span>
                      </button>
                      {candidate.status && (
                        <span className={`dash-status ${getStatusClass(candidate.status)}`}>{candidate.status}</span>
                      )}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={shown}
                        className={`visual-toggle ${shown ? 'on' : ''}`}
                        onClick={() => toggleShowOnBoard(candidate.id, !shown)}
                        aria-label={`${shown ? 'Hide' : 'Show'} ${candidate.name} on the visual board`}
                        title={shown ? 'Shown on the TV' : 'Hidden from the TV'}
                      >
                        <span className="visual-toggle-track">
                          <span className="visual-toggle-thumb" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="dash-empty">
                No interviews today.
                <Link to="/admin/records?add=1" className="secondary-button">
                  <Plus size={13} />
                  Add candidate
                </Link>
              </div>
            )}

            {!loading && todaysCandidates.length > pageSize && (
              <TablePagination
                page={page}
                pageSize={pageSize}
                totalItems={todaysCandidates.length}
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
              />
            )}
          </DashCard>

          <DashCard
            grow
            icon={CalendarDays}
            title="Interview schedule"
            subtitle="Candidates per interview day."
            action={
              <span className="dash-note">
                {interviewDateBreakdown.scheduled.length} days
                {interviewDateBreakdown.unscheduledCount > 0 && ` · ${interviewDateBreakdown.unscheduledCount} not yet scheduled`}
              </span>
            }
          >
            {interviewDateBreakdown.scheduled.length ? (
              <InterviewDateChart data={interviewDateBreakdown.scheduled} />
            ) : (
              <div className="dash-empty">No interview dates scheduled yet.</div>
            )}
          </DashCard>

          <DashCard
            icon={BriefcaseBusiness}
            title="Hiring"
            subtitle="Hires by start month, and the top departments."
            action={<Link to="/admin/hired" className="dash-link">All hires <ArrowRight size={12} /></Link>}
          >
            <HiringCard candidates={allCandidates} today={nowKey().slice(0, 10)} />
          </DashCard>
        </div>

        <div className="dash-column">
          <DashCard
            icon={MonitorPlay}
            title="On the TV"
            subtitle={
              <>
                {rotation.enabled ? `Taking turns: ${turns}` : BOARD_LABELS[liveBoard]} · <span className="dash-live">Live</span>
              </>
            }
            action={
              <span className="dash-card-actions">
                <Link to={`/admin/visual-board?board=${liveBoard}`} className="dash-link">
                  <Pencil size={12} />
                  Edit
                </Link>
                <a href="/visual" target="_blank" rel="noopener noreferrer" className="dash-link">
                  <ExternalLink size={12} />
                  Open
                </a>
              </span>
            }
          >
            <div className="visual-preview-frame-wrap dash-tv">
              <iframe src="/visual?preview=1" title="Visual board preview" className="visual-preview-frame" loading="lazy" />
            </div>
            {rotation.enabled ? (
              <p className="dash-note dash-switch">
                The TV is taking turns. Turn it off in <Link to="/admin/settings" className="dash-link">Settings</Link> to pick one board.
              </p>
            ) : (
            <p className="dash-note dash-switch">
              Switch the TV to the{' '}
              {otherBoards.map((id, index) => (
                <span key={id}>
                  {index > 0 && ' or the '}
                  <button type="button" className="dash-link" onClick={() => switchTv(id)}>
                    {BOARD_LABELS[id]}
                  </button>
                </span>
              ))}
            </p>
            )}
          </DashCard>

          <DashCard
            grow
            icon={Megaphone}
            title="Announcements"
            subtitle="What the banner says."
            action={<Link to="/admin/announcements" className="dash-link">Manage <ArrowRight size={12} /></Link>}
          >
            {boardLayout && !isVisible(boardLayout.announcements) && (
              <div className="visibility-alert">
                <AlertTriangle size={13} />
                <span>
                  The announcements panel is hidden on the visual board - nothing shows until it's turned back on
                  in the <Link to="/admin/visual-board">Visual Board editor</Link>.
                </span>
              </div>
            )}
            <h3 className="dash-label">Now</h3>
            {currentAnnouncement ? (
              <div className="dash-item dash-announcement">
                <span className="dash-announcement-text">{currentAnnouncement.message}</span>
                <span className="dash-pill is-live">Live</span>
              </div>
            ) : (
              <div className="dash-empty">
                Nothing on the banner right now.
                <Link to="/admin/announcements" className="secondary-button">
                  <Plus size={13} />
                  Post one
                </Link>
              </div>
            )}
            <h3 className="dash-label">Coming up</h3>
            {upcomingAnnouncements.length ? (
              <ul className="dash-list">
                {upcomingAnnouncements.map((announcement) => (
                  <li key={announcement.id} className="dash-item dash-announcement">
                    <span className="dash-announcement-text">
                      {announcement.message}
                      <small>
                        <CalendarClock size={11} />
                        {formatScheduledTime(new Date(announcement.scheduled_at), 'Asia/Manila')}
                      </small>
                    </span>
                    <span className="dash-pill is-scheduled">Scheduled</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dash-note">Nothing scheduled.</p>
            )}
          </DashCard>
        </div>
      </div>

      {viewingCandidate && (
        <CandidateDetailsModal candidate={viewingCandidate} onClose={() => setViewingCandidate(null)} />
      )}
    </div>
  );
}

const MANILA_DAY = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  timeZone: 'Asia/Manila',
});

function greetingFor(hour) {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function Kpi({ to, icon: Icon, label, value, children }) {
  const body = (
    <>
      <span className="dash-kpi-label">
        <Icon size={14} />
        {label}
      </span>
      <span className="dash-kpi-value">{value}</span>
      <span className="dash-kpi-sub">{children}</span>
    </>
  );
  return to ? (
    <Link to={to} className="dash-kpi">
      {body}
    </Link>
  ) : (
    <div className="dash-kpi">{body}</div>
  );
}

/* `grow` lets the card take the column's spare height, so the page has no blank strip. */
function DashCard({ icon: Icon, title, subtitle, action, grow, children }) {
  return (
    <section className={`panel dash-card${grow ? ' dash-card-grow' : ''}`}>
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
        {action}
      </div>
      <div className="form-container dash-card-body">{children}</div>
    </section>
  );
}

/* Takes either a 'YYYY-MM-DD' key or a full timestamp. */
function formatShortDate(date) {
  const key = toDayKey(date, LIST_TIME_ZONE);
  if (!key) return '--';

  const [, month, day] = key.split('-');
  return `${Number(month)}/${Number(day)}`;
}

/*
 * A single rounded-top, square-baseline bar, drawn as a path so the
 * bottom two corners stay sharp against the shared baseline while
 * the top two round off.
 */
function roundedTopBarPath(x, y, width, height, radius) {
  if (height <= 0) return '';

  const r = Math.min(radius, width / 2, height);

  return `
    M ${x} ${y + height}
    L ${x} ${y + r}
    Q ${x} ${y} ${x + r} ${y}
    L ${x + width - r} ${y}
    Q ${x + width} ${y} ${x + width} ${y + r}
    L ${x + width} ${y + height}
    Z
  `;
}

/*
 * Candidates per interview date.
 *
 * One series, so one hue and no legend - the panel title names it; today
 * is picked out by its bold date and TODAY label, not a colour of its own.
 * Every bar shows its count while there's room. Once many dates squeeze the
 * bars thin, only today's, the tallest (every one that ties) and the
 * hovered bar keep theirs, and the y gridlines carry the rest.
 *
 * Geometry is computed from the measured pixel width rather than drawn in a
 * fixed viewBox and scaled: scaling a viewBox to fit stretches the text and
 * the bars with it, which is what made this chart look smeared.
 */
function InterviewDateChart({ data }) {
  const [hovered, setHovered] = useState(null);
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(0);
  const [boxHeight, setBoxHeight] = useState(0);

  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return;

    const measure = () => {
      setWidth(node.clientWidth);
      setBoxHeight(node.clientHeight);
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(node);

    return () => observer.disconnect();
  }, []);

  // fills its box when the card has grown taller, never shorter than 158
  const HEIGHT = Math.max(158, boxHeight);
  const PAD = { top: 18, right: 6, bottom: 34, left: 28 };

  const plotWidth = Math.max(0, width - PAD.left - PAD.right);
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const baseline = PAD.top + plotHeight;

  const peak = Math.max(...data.map((point) => point.count), 1);

  // round the axis up to a number a person would have chosen
  const step = peak <= 4 ? 1 : peak <= 10 ? 2 : peak <= 25 ? 5 : 10;
  const axisMax = Math.ceil(peak / step) * step;
  const ticks = [...new Set([0, axisMax / 2, axisMax])].filter(Number.isInteger);

  const band = data.length > 0 ? plotWidth / data.length : 0;
  const barWidth = Math.min(34, Math.max(5, band - 14));

  const todayKey = toDayKey(new Date(), LIST_TIME_ZONE);

  // room for a count over every bar without the numbers running together
  const labelEveryBar = band >= 30;

  // keep x labels from colliding once the bands get narrow
  const labelEvery = band < 34 ? Math.ceil(34 / band) : 1;

  const summary = data
    .map((point) => `${formatLongDate(point.date)}: ${point.count}`)
    .join(', ');

  const active = hovered === null ? null : data[hovered];

  return (
    <div className="interview-chart-figure" ref={wrapRef}>
      {width > 0 && (
        <svg
          role="img"
          aria-label={`Candidates by interview date - ${summary}`}
          width={width}
          height={HEIGHT}
          className="interview-chart"
        >
          {ticks.map((tick) => {
            const y = baseline - (tick / axisMax) * plotHeight;

            return (
              <g key={tick}>
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={width - PAD.right}
                  y2={y}
                  className={tick === 0 ? 'chart-axis' : 'chart-grid'}
                />
                <text x={PAD.left - 8} y={y + 3.5} className="chart-tick">
                  {tick}
                </text>
              </g>
            );
          })}

          {data.map((point, index) => {
            const height = (point.count / axisMax) * plotHeight;
            const x = PAD.left + index * band + (band - barWidth) / 2;
            const y = baseline - height;

            const isToday = point.date === todayKey;
            const isHovered = hovered === index;
            const labelled = labelEveryBar || isToday || point.count === peak || isHovered;

            return (
              <g key={point.date}>
                <path
                  d={roundedTopBarPath(x, y, barWidth, height, 4)}
                  className={`interview-chart-bar${isHovered ? ' is-hovered' : ''}`}
                />

                {labelled && height > 0 && (
                  <text
                    x={x + barWidth / 2}
                    y={y - 6}
                    textAnchor="middle"
                    className="interview-chart-value"
                  >
                    {point.count}
                  </text>
                )}

                {index % labelEvery === 0 && (
                  <text
                    x={x + barWidth / 2}
                    y={baseline + 15}
                    textAnchor="middle"
                    className={`interview-chart-label${isToday ? ' is-today' : ''}`}
                  >
                    {formatShortDate(point.date)}
                  </text>
                )}

                {isToday && (
                  <text
                    x={x + barWidth / 2}
                    y={baseline + 27}
                    textAnchor="middle"
                    className="interview-chart-today"
                  >
                    TODAY
                  </text>
                )}

                {/* a hit target spanning the band, not just the bar */}
                <rect
                  x={PAD.left + index * band}
                  y={PAD.top}
                  width={band}
                  height={plotHeight}
                  fill="transparent"
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                />
              </g>
            );
          })}
        </svg>
      )}

      {active && (
        <div
          className="chart-tooltip"
          style={{ left: `${PAD.left + hovered * band + band / 2}px` }}
          role="status"
        >
          <strong>{formatLongDate(active.date)}</strong>
          <span>
            {active.count} candidate{active.count === 1 ? '' : 's'}
          </span>
        </div>
      )}
    </div>
  );
}

function getStatusClass(status) {
  switch (status) {
    case 'Scheduled':
      return 'status-scheduled';

    case 'Waiting':
      return 'status-waiting';

    case 'In Progress':
      return 'status-progress';

    case 'Completed':
      return 'status-completed';

    case 'Cancelled':
      return 'status-cancelled';

    case 'Hired':
      return 'status-hired';

    default:
      return '';
  }
}
