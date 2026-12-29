// Pure helpers for a candidate's optional interview_time ("HH:MM", Manila time).

import { reorderTo } from './candidateOrder.js';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export const isTime = (value) => typeof value === 'string' && TIME.test(value);

/** "13:30" -> "1:30 PM"; '' when there's no time. */
export function formatTime(value) {
  if (!isTime(value)) return '';
  const [hour, minute] = value.split(':');
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`;
}

/** One date's candidates by time; people without one keep their order after everyone who has one. */
export function sortByTime(group) {
  const key = (candidate) => (isTime(candidate.interview_time) ? candidate.interview_time : '99');
  return reorderTo(group, [...group].sort((a, b) => key(a).localeCompare(key(b))));
}
