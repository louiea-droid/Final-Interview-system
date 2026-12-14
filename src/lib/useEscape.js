import { useEffect, useRef } from 'react';

/*
 * Esc closes a popup. Only for popups where closing loses nothing - forms
 * with typed-in work (Add / Edit candidates, Edit announcement) leave it off.
 */
export function useEscape(onClose, enabled = true) {
  const latest = useRef(onClose);
  latest.current = onClose;

  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented) latest.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
