/*
 * The two clocks in the admin header: a per-browser choice (like the theme),
 * set in Settings > Header clocks. Each is { timeZone, label }.
 */
import { useEffect, useState } from 'react';

const KEY = 'admin-header-clocks';
const EVENT = 'admin-header-clocks';

export const DEFAULT_CLOCKS = [
  { timeZone: 'Asia/Manila', label: 'Philippine' },
  { timeZone: 'America/New_York', label: 'Eastern' },
];

function isZone(timeZone) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

// "America/New_York" -> "New York"
export const cityOf = (timeZone) => timeZone.split('/').pop().replace(/_/g, ' ');

export function normalizeClocks(value) {
  if (!Array.isArray(value)) return DEFAULT_CLOCKS;
  return DEFAULT_CLOCKS.map((fallback, i) => {
    const c = value[i];
    const timeZone = typeof c?.timeZone === 'string' && isZone(c.timeZone) ? c.timeZone : fallback.timeZone;
    const label = typeof c?.label === 'string' && c.label.trim() ? c.label.trim().slice(0, 24) : cityOf(timeZone);
    return { timeZone, label };
  });
}

export function loadClocks() {
  try {
    return normalizeClocks(JSON.parse(window.localStorage.getItem(KEY)));
  } catch {
    return DEFAULT_CLOCKS;
  }
}

export function saveClocks(clocks) {
  window.localStorage.setItem(KEY, JSON.stringify(normalizeClocks(clocks)));
  window.dispatchEvent(new Event(EVENT));
}

/** The current clocks, following changes from Settings (and other tabs). */
export function useHeaderClocks() {
  const [clocks, setClocks] = useState(loadClocks);
  useEffect(() => {
    const update = () => setClocks(loadClocks());
    window.addEventListener(EVENT, update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener(EVENT, update);
      window.removeEventListener('storage', update);
    };
  }, []);
  return clocks;
}
