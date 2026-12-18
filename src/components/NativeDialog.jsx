import { useEffect, useRef } from 'react';

/*
 * A native modal <dialog>, rendered in place (never portalled: the admin CSS
 * variables live on .admin-layout). The browser draws it in the top layer,
 * keeps Tab inside and makes the page behind inert. Esc calls onClose, unless
 * a popup inside it is open (that popup's own Esc closes just it) or
 * `escCloses` is false (a form holding work that Esc would throw away).
 */
export default function NativeDialog({ title, onClose, children, wide = false, escCloses = true }) {
  const ref = useRef(null);
  // checked when Esc goes down: the inner popup's own Esc handler removes it
  // before the dialog's cancel event arrives
  const childOpenAtEsc = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`app-modal ${wide ? 'app-modal-wide' : ''}`}
      aria-label={title}
      onKeyDownCapture={(event) => {
        if (event.key === 'Escape') childOpenAtEsc.current = Boolean(ref.current.querySelector('.confirmation-overlay'));
      }}
      onCancel={(event) => {
        event.preventDefault();
        const childOpen = childOpenAtEsc.current;
        childOpenAtEsc.current = false;
        if (escCloses && !childOpen) onClose();
      }}
    >
      <div className="confirmation-popup app-modal-body">
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
