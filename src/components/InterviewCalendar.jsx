import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { MONTHS, WEEKDAYS, buildCalendarGrid, formatDateValue } from './DateField';
import { nowKey } from '../lib/candidateVisibility';

/**
 * Month view of the Interviews list: each day shows how many candidates are
 * booked. Clicking a booked day hands its "YYYY-MM-DD" key to `onPickDate`.
 */
export default function InterviewCalendar({ counts, initialDate, onPickDate }) {
  // "today" is Manila's, like the board's own date rules
  const todayKey = nowKey().slice(0, 10);
  const [year, month] = (initialDate ?? todayKey).split('-').map(Number);
  const [view, setView] = useState({ year, month: month - 1 });

  function shift(by) {
    const next = new Date(view.year, view.month + by, 1);
    setView({ year: next.getFullYear(), month: next.getMonth() });
  }

  const monthPrefix = formatDateValue({ ...view, day: 1 }).slice(0, 8);
  const monthTotal = [...counts].reduce((sum, [key, count]) => (key.startsWith(monthPrefix) ? sum + count : sum), 0);

  return (
    <section className="interview-calendar" aria-label="Interview calendar">
      <header className="interview-calendar-head">
        <button type="button" className="icon-button" onClick={() => shift(-1)} aria-label="Previous month">
          <ChevronLeft size={16} />
        </button>
        <h2>
          {MONTHS[view.month]} {view.year}
          <span>{monthTotal} {monthTotal === 1 ? 'interview' : 'interviews'}</span>
        </h2>
        <button type="button" className="icon-button" onClick={() => shift(1)} aria-label="Next month">
          <ChevronRight size={16} />
        </button>
      </header>

      <div className="interview-calendar-grid">
        {WEEKDAYS.map((day) => (
          <span key={day} className="interview-calendar-weekday">{day}</span>
        ))}
        {buildCalendarGrid(view.year, view.month).map((cell) => {
          const key = formatDateValue(cell);
          const count = counts.get(key) ?? 0;
          const classes = [
            'interview-calendar-day',
            cell.outside && 'is-outside',
            key === todayKey && 'is-today',
            count > 0 && 'has-interviews',
          ].filter(Boolean).join(' ');

          return (
            <button
              type="button"
              key={key}
              className={classes}
              disabled={!count}
              onClick={() => onPickDate(key)}
              aria-label={`${MONTHS[cell.month]} ${cell.day}: ${count} ${count === 1 ? 'candidate' : 'candidates'}`}
            >
              <span className="interview-calendar-date">{cell.day}</span>
              {count > 0 && <span className="interview-calendar-count">{count}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
