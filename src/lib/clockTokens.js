/*
 * A live clock is an ordinary text whose words contain {time} or {date}.
 * TextContent swaps them for the current time in the text's own `clock`
 * zone each time it renders.
 */
const TOKENS = /\{(time|date)\}/g;
const DEFAULT_CLOCK = { timeZone: 'Asia/Manila', seconds: true };

/* Intl.supportedValuesOf is missing before Safari 15.4 (package.json targets
   Safari 14) - fall back to a short list rather than break every board. */
export const TIME_ZONES = Intl.supportedValuesOf?.('timeZone') ?? [
  'Asia/Manila', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Dubai', 'Asia/Kolkata', 'Australia/Sydney',
  'Europe/London', 'Europe/Paris', 'America/New_York', 'America/Chicago', 'America/Denver',
  'America/Los_Angeles', 'Pacific/Honolulu', 'UTC',
];

/* The picker's options: a saved zone this browser spells differently
   (Asia/Kolkata vs Asia/Calcutta) is kept, so the select never shows a wrong one. */
export function zoneOptions(current, zones = TIME_ZONES) {
  return zones.includes(current) ? zones : [current, ...zones];
}

function isZone(timeZone) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function normalizeClock(value) {
  const timeZone = typeof value?.timeZone === 'string' && isZone(value.timeZone)
    ? value.timeZone
    : DEFAULT_CLOCK.timeZone;
  return { timeZone, seconds: value?.seconds !== false };
}

export function hasClockTokens(text) {
  return /\{(time|date)\}/.test(String(text ?? ''));
}

/*
 * One shared timer for every clock on the page, fired just after each real
 * second, so all clocks change together and never lag. Each tick re-aims at
 * the next second, so drift doesn't build up. It stops when nobody listens.
 */
const listeners = new Set();
let timer = null;

function untilNextSecond(now = Date.now()) {
  return 1000 - (now % 1000);
}

function tick() {
  timer = null; // this timeout has fired; a subscribe during the loop may start the next one
  const now = new Date();
  for (const listener of listeners) listener(now);
  if (listeners.size > 0 && timer === null) timer = setTimeout(tick, untilNextSecond(now.getTime()));
}

export function subscribeSecond(listener) {
  listeners.add(listener);
  if (timer === null) timer = setTimeout(tick, untilNextSecond());
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

const formatters = new Map();

function formatter(timeZone, kind) {
  const key = `${timeZone}|${kind}`;
  if (!formatters.has(key)) {
    const options = kind === 'date'
      ? { weekday: 'long', month: 'short', day: 'numeric' }
      : { hour: 'numeric', minute: '2-digit', ...(kind === 'seconds' ? { second: '2-digit' } : {}), hour12: true };
    formatters.set(key, new Intl.DateTimeFormat('en-US', { timeZone, ...options }));
  }
  return formatters.get(key);
}

export function fillClockTokens(text, date, clock) {
  const { timeZone, seconds } = normalizeClock(clock);
  return String(text ?? '').replace(TOKENS, (_, token) =>
    formatter(timeZone, token === 'date' ? 'date' : seconds ? 'seconds' : 'time').format(date)
  );
}
