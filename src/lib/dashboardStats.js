// Pure counts for the dashboard's Hiring card and week line (no Firebase).
import { isHired } from './hiring.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Hires per start-date month for the `count` months ending with today's ("YYYY-MM-DD"), oldest first. */
export function hiresByMonth(rows, today, count = 6) {
  const [year, month] = today.split('-').map(Number);
  const months = Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 - (count - 1 - i), 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    return { key, label: `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`, count: 0 };
  });
  const byKey = new Map(months.map((m) => [m.key, m]));
  for (const row of rows) {
    if (isHired(row) && row.start_date) {
      const bucket = byKey.get(row.start_date.slice(0, 7));
      if (bucket) bucket.count++;
    }
  }
  return months;
}

/** Hires per department, most first (ties A-Z); hires with no department are left out. */
export function hiresByDepartment(rows) {
  const counts = new Map();
  for (const row of rows) {
    const dept = (row.department || '').trim();
    if (isHired(row) && dept) counts.set(dept, (counts.get(dept) ?? 0) + 1);
  }
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Monday..Sunday ("YYYY-MM-DD") of the week holding `today`. */
export function weekRange(today) {
  const d = new Date(`${today}T00:00:00Z`);
  const fromMonday = (d.getUTCDay() + 6) % 7;
  const day = (offset) => new Date(d.getTime() + offset * 86400000).toISOString().slice(0, 10);
  return { start: day(-fromMonday), end: day(6 - fromMonday) };
}

/** Candidates whose interview falls in today's Monday..Sunday week. */
export function interviewsThisWeek(rows, today) {
  const { start, end } = weekRange(today);
  return rows.filter((row) => row.interview_date && row.interview_date >= start && row.interview_date <= end).length;
}
