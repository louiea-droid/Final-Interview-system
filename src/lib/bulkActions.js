// Pure helpers for the Interviews page's bulk actions and calendar (no Firebase).
import { isHired } from './hiring.js';

/** Which rows a bulk status change writes: hired rows keep their status (use Edit hire). */
export function statusTargets(rows, status) {
  const hired = rows.filter(isHired);
  const ids = rows.filter((row) => !isHired(row) && row.status !== status).map((row) => row.id);
  return { ids, skippedHired: hired.length };
}

/** Candidates per interview date ("YYYY-MM-DD"); unscheduled rows are left out. */
export function countByDate(rows) {
  const counts = new Map();
  for (const row of rows) {
    if (row.interview_date) counts.set(row.interview_date, (counts.get(row.interview_date) ?? 0) + 1);
  }
  return counts;
}
