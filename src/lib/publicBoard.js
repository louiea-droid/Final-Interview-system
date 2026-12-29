// What the public copy (Firestore publicBoard/data) holds about people: only what
// a board shows now or in the next 30 days. /visual reads nothing else about
// anyone, so a field not named here is private. No Firebase, so node can run it.

import { anniversariesOn, birthdaysOn, HIRE_WINDOW_DAYS, withStartDates } from './bulletin.js';
import { addDays, boardCandidates } from './candidateVisibility.js';
import { isHired } from './hiring.js';

export const PUBLIC_DAYS = 30;

const pick = (row, keys) => Object.fromEntries(keys.map((key) => [key, row[key] ?? null]));

const PERSON = ['id', 'name', 'photo_url', 'photo_crop'];
const ON_CANDIDATE_BOARD = ['course', 'interview_date', 'interview_time', 'sort_order'];
const HIRE = ['status', 'start_date', 'department'];

/** ponytail: one document holds 1 MB, about 2,000 people on the board at once. */
export function publicBoardData(candidates, staff, settings, now) {
  const today = now.slice(0, 10);
  const firstStart = addDays(today, 1 - HIRE_WINDOW_DAYS);
  const lastDay = addDays(today, PUBLIC_DAYS);
  const onBoard = new Set(boardCandidates(candidates, settings, now).map((c) => c.id));
  const isRecentHire = (c) =>
    isHired(c) && c.show_on_welcome !== false && c.start_date >= firstStart && c.start_date <= lastDay;

  const people = candidates
    .filter((c) => onBoard.has(c.id) || isRecentHire(c))
    .map((c) => ({
      ...pick(c, PERSON),
      show_in_visual: onBoard.has(c.id),
      ...(onBoard.has(c.id) ? pick(c, ON_CANDIDATE_BOARD) : {}),
      ...(isRecentHire(c) ? pick(c, HIRE) : {}),
    }));

  // the same rules the board uses, asked for each day ahead
  const birthdays = new Set();
  const anniversaries = new Set();
  const dated = withStartDates(staff, candidates);
  for (let day = 0; day <= PUBLIC_DAYS; day += 1) {
    const key = addDays(today, day);
    for (const { person } of birthdaysOn(staff, key)) birthdays.add(person.id);
    for (const { person } of anniversariesOn(dated, key)) anniversaries.add(person.id);
  }

  return {
    candidates: people.sort((a, b) => a.id.localeCompare(b.id)),
    staff: dated
      .filter((person) => birthdays.has(person.id) || anniversaries.has(person.id))
      .map((person) => ({
        ...pick(person, [...PERSON, 'department']),
        ...(birthdays.has(person.id) ? pick(person, ['birthday']) : {}),
        ...(anniversaries.has(person.id) ? pick(person, ['start_date']) : {}),
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  };
}
