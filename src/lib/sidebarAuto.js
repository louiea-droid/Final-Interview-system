/*
 * Settings > Sidebar: "Auto-collapse" keeps the admin sidebar as an icon rail
 * that opens over the page while the mouse (or keyboard focus) is on it.
 * A per-browser choice, like the theme and the header clocks.
 */
import { useEffect, useState } from 'react';

const KEY = 'interview-sidebar-auto';
const EVENT = 'interview-sidebar-auto';

export function loadSidebarAuto() {
  try {
    return window.localStorage.getItem(KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveSidebarAuto(on) {
  try {
    window.localStorage.setItem(KEY, String(on));
  } catch {
    /* a browser refusing storage still gets the change for this page */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: on }));
}

/** The current setting, following changes from Settings and other tabs. */
export function useSidebarAuto() {
  const [on, setOn] = useState(loadSidebarAuto);
  useEffect(() => {
    const local = (event) => setOn(event.detail === true);
    const other = (event) => event.key === KEY && setOn(event.newValue === 'true');
    window.addEventListener(EVENT, local);
    window.addEventListener('storage', other);
    return () => {
      window.removeEventListener(EVENT, local);
      window.removeEventListener('storage', other);
    };
  }, []);
  return on;
}
