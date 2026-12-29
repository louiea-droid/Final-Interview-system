/*
 * Whether a candidate should appear on the /visual board.
 *
 * show_in_visual is optional so rows saved before that column
 * existed keep working everywhere it's read — a missing value
 * counts as shown.
 */
export function isShownOnBoard(candidate) {
  return candidate.show_in_visual !== false;
}

/* The interviews happen in the Philippines, so "today" is Manila's date. */
const BOARD_TIME_ZONE = 'Asia/Manila';

/** The time in Manila as "YYYY-MM-DD HH:MM" - interview_date's format plus the time. */
export function nowKey(date = new Date()) {
  // sv-SE writes "YYYY-MM-DD HH:MM"; h23 so midnight is 00:00, never 24:00
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: BOARD_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

/* Someone with an interview time leaves the board this long after it. */
const MINUTES_AFTER_TIME = 60;

/**
 * Whether the candidate's interview is over at `now` (a nowKey string): an
 * hour after their own interview_time if they have one, else from
 * `hideTime` ("HH:MM") on their interview day, or, with no time, once that
 * day has ended. Undated candidates never are.
 */
export function isPastInterview(candidate, now, hideTime = '') {
  const date = candidate.interview_date;
  if (!date) return false;
  if (candidate.interview_time) {
    const end = new Date(`${date}T${candidate.interview_time}:00Z`).getTime() + MINUTES_AFTER_TIME * 60000;
    return now >= new Date(end).toISOString().slice(0, 16).replace('T', ' ');
  }
  return hideTime ? now >= `${date} ${hideTime}` : now.slice(0, 10) > date;
}

/*
 * The candidates the board shows, in board order: never the ones hidden from
 * the board, and - with the board setting on - not the ones whose interview
 * is over. Shared by /visual and the editor's canvas.
 */
export function boardCandidates(rows, settings, now) {
  return rows
    .filter((candidate) => isShownOnBoard(candidate))
    .filter(
      (candidate) =>
        !settings.hidePastCandidates || !isPastInterview(candidate, now, settings.hidePastTime)
    )
    .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));
}

// Hired interns starting today (Manila), for the welcome board. Ignores show_in_visual.
export function welcomeInterns(rows, now) {
  const today = now.slice(0, 10);
  return rows
    .filter((c) => c.status === 'Hired' && c.start_date === today && c.show_on_welcome !== false)
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

/* Stand-in cards for the Welcome board editor when nobody starts today, so the
   box can still be designed: the latest hires (real photos), topped up with
   placeholders. Editor canvas only - never the TV or the export. */
export function welcomeSamples(rows, count = 3) {
  const latest = rows
    .filter((c) => c.status === 'Hired')
    .sort((a, b) => (b.start_date || '').localeCompare(a.start_date || ''))
    .slice(0, count)
    .map((c) => ({ ...c, id: `sample-${c.id}` }));
  const filler = Array.from({ length: count - latest.length }, (_, i) => ({
    id: `sample-${i}`,
    name: 'New Intern',
    course: 'BS Course',
    department: 'Department',
  }));
  return [...latest, ...filler];
}

/** "YYYY-MM-DD" plus `days` (negative goes back), across months and years. */
export function addDays(key, days) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
