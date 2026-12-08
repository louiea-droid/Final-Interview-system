import { useEffect, useRef, useState } from 'react';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/*
 * Edits one carousel photo's framing in a popup: the preview is the frame's own
 * shape, drawn exactly like PhotoCarousel draws it, so what you see is what the
 * board shows. Drag to move, slider to zoom, or show the whole photo uncropped.
 * Nothing changes until Save, which hands back one patch (one undo step).
 */
export default function CarouselPhotoDialog({ photo, frameFit = 'cover', aspect, onDraftChange, onSave, onClose }) {
  const dialogRef = useRef(null);
  const previewRef = useRef(null);
  const dragRef = useRef(null);
  const [draft, setDraft] = useState({
    zoom: photo.zoom,
    offsetX: photo.offsetX,
    offsetY: photo.offsetY,
    fit: photo.fit,
  });

  /* A native modal <dialog> sits in the browser's top layer, above every
     editor ruler, panel and toolbar whatever their z-index; it also makes
     the page behind inert and keeps Tab inside. */
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  // the board's frame mirrors the preview live (the editor holds it on this photo)
  useEffect(() => onDraftChange?.(draft), [draft]);

  const fit = draft.fit ?? frameFit;

  function onPointerDown(event) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, offsetX: draft.offsetX, offsetY: draft.offsetY };
  }

  function onPointerMove(event) {
    const start = dragRef.current;
    if (!start) return;
    const box = previewRef.current.getBoundingClientRect();
    setDraft((current) => ({
      ...current,
      offsetX: Math.round(clamp(start.offsetX + ((event.clientX - start.x) / box.width) * 100, -50, 50)),
      offsetY: Math.round(clamp(start.offsetY + ((event.clientY - start.y) / box.height) * 100, -50, 50)),
    }));
  }

  function onKeyDown(event) {
    // keep the editor's own shortcuts (Delete, arrows, Ctrl+Z...) away from the board
    event.stopPropagation();
  }

  return (
    <dialog
      ref={dialogRef}
      className="carousel-photo-modal"
      aria-labelledby="carousel-photo-title"
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        // Esc: close through React so the parent drops the dialog
        event.preventDefault();
        onClose();
      }}
    >
      <div className="confirmation-popup carousel-photo-dialog">
        <h2 id="carousel-photo-title">Edit photo</h2>
        <p className="vb-properties-hint">Drag the photo to move it. This is exactly how the frame will show it.</p>

        <div
          ref={previewRef}
          className="carousel-photo-preview"
          style={{ aspectRatio: aspect, width: `min(100%, calc(55vh * ${aspect}))` }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => (dragRef.current = null)}
          onPointerCancel={() => (dragRef.current = null)}
        >
          <img
            src={photo.url}
            alt=""
            draggable={false}
            style={{
              objectFit: fit,
              transform: `translate(${draft.offsetX}%, ${draft.offsetY}%) scale(${draft.zoom})`,
            }}
          />
        </div>

        <label className="form-label" htmlFor="carousel-photo-zoom">Zoom</label>
        <div className="scale-field">
          <input
            id="carousel-photo-zoom"
            type="range"
            min="1"
            max="4"
            step="0.05"
            value={draft.zoom}
            onChange={(event) => setDraft((current) => ({ ...current, zoom: Number(event.target.value) }))}
          />
          <span className="scale-field-value">{draft.zoom.toFixed(2)}x</span>
        </div>

        <label className="carousel-photo-whole">
          <input
            type="checkbox"
            checked={fit === 'contain'}
            onChange={(event) =>
              setDraft((current) => ({ ...current, fit: event.target.checked ? 'contain' : 'cover' }))
            }
          />
          Show whole photo (no cropping)
        </label>

        <div className="confirmation-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => setDraft({ zoom: 1, offsetX: 0, offsetY: 0, fit: undefined })}
          >
            Reset
          </button>
          <button type="button" className="secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="primary-button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
          >
            Save
          </button>
        </div>
      </div>
    </dialog>
  );
}
