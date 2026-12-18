import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImagePlus, Images, Pencil, Plus, Trash2, X } from 'lucide-react';

import { firebaseClient, restoreRows, subscribeAlbums, uploadImage } from '../lib/firebaseBackend';
import { albumEnded, movePhoto } from '../lib/bulletin';
import { nowKey } from '../lib/candidateVisibility';
import { pickImageFiles } from '../lib/imageFiles';
import { useToast } from './ToastProvider';
import DateField from './DateField';
import NativeDialog from './NativeDialog';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function untilLabel(showUntil) {
  if (!showUntil) return 'No end date';
  const [, month, day] = showUntil.split('-').map(Number);
  return `Showing until ${MONTHS[month - 1]} ${day}`;
}

/* Event photo albums: the "Event photos" tab of the Announcements page. */
export default function AlbumsPanel() {
  const showToast = useToast();
  const [albums, setAlbums] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(null); // an album, or {} for a new one

  useEffect(
    () =>
      subscribeAlbums((rows) => {
        setAlbums(rows);
        setLoaded(true);
      }),
    []
  );

  const today = nowKey().slice(0, 10);
  const [current, ended] = useMemo(() => {
    const sorted = [...albums].sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')));
    return [sorted.filter((album) => !albumEnded(album, today)), sorted.filter((album) => albumEnded(album, today))];
  }, [albums, today]);

  async function toggle(album) {
    const { error } = await firebaseClient.from('albums').update({ active: album.active === false }).eq('id', album.id);
    if (error) showToast.error(error.message);
  }

  async function remove(album) {
    const { error } = await firebaseClient.from('albums').delete().eq('id', album.id);
    if (error) {
      showToast.error(error.message);
      return;
    }
    showToast.info(`"${album.title}" deleted.`, {
      duration: 8000,
      action: {
        label: 'Undo',
        onClick: async () => {
          const { error: undoError } = await restoreRows('albums', [album]);
          if (undoError) showToast.error(undoError.message);
        },
      },
    });
  }

  function rows(list) {
    return list.map((album) => {
      const active = album.active !== false;
      return (
        <li key={album.id} className="album-row">
          <button
            type="button"
            role="switch"
            aria-checked={active}
            className={`visual-toggle ${active ? 'on' : ''}`}
            onClick={() => toggle(album)}
            aria-label={`${active ? 'Take' : 'Put'} "${album.title}" ${active ? 'off' : 'on'} the Bulletin board`}
          >
            <span className="visual-toggle-track">
              <span className="visual-toggle-thumb" />
            </span>
          </button>
          {album.photos?.[0] ? (
            <img className="album-cover" src={album.photos[0].url} alt="" />
          ) : (
            <div className="album-cover"><Images size={18} /></div>
          )}
          <div className="album-row-text">
            <strong>{album.title}</strong>
            <small>
              {album.photos?.length ?? 0} photo{album.photos?.length === 1 ? '' : 's'} · {untilLabel(album.show_until)}
            </small>
          </div>
          <span className="ann-row-actions">
            <button type="button" className="edit-button" onClick={() => setEditing(album)} aria-label={`Edit "${album.title}"`} title="Edit">
              <Pencil size={12} />
            </button>
            <button type="button" className="delete-button" onClick={() => remove(album)} aria-label={`Delete "${album.title}"`} title="Delete">
              <Trash2 size={12} />
            </button>
          </span>
        </li>
      );
    });
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div className="panel-title-area">
          <div className="panel-title-icon">
            <Images size={14} />
          </div>
          <div>
            <h2 className="panel-title">Event photos</h2>
            <p className="panel-subtitle">Albums that play in Bulletin boxes with "Event photos" ticked.</p>
          </div>
        </div>
        <button type="button" className="primary-button" onClick={() => setEditing({})}>
          <Plus size={14} /> New album
        </button>
      </div>

      {!loaded ? null : albums.length === 0 ? (
        <div className="empty-state"><p>No albums yet. Click New album to add photos from an event.</p></div>
      ) : (
        <ul className="album-list">
          {rows(current)}
          {ended.length > 0 && (
            <>
              <li><h3 className="ann-group-title">Ended <span>{ended.length}</span></h3></li>
              {rows(ended)}
            </>
          )}
        </ul>
      )}

      {editing && <AlbumDialog album={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

let localKey = 0;

function AlbumDialog({ album, onClose }) {
  const showToast = useToast();
  const isNew = !album.id;
  const [title, setTitle] = useState(album.title ?? '');
  const [showUntil, setShowUntil] = useState(album.show_until ?? '');
  // { key, url } once stored, { key, file, preview } until Save uploads it
  const [photos, setPhotos] = useState(() => (album.photos ?? []).map((photo) => ({ key: ++localKey, url: photo.url })));
  const [over, setOver] = useState(false);
  const [progress, setProgress] = useState(null); // { done, total } while uploading
  const [busy, setBusy] = useState(false);

  // Revoke the local previews when the dialog goes away (all of them, not just the first ones).
  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => () => photosRef.current.forEach((photo) => photo.preview && URL.revokeObjectURL(photo.preview)), []);

  function add(files) {
    const picked = pickImageFiles(files);
    const skipped = (files?.length ?? 0) - picked.length;
    if (skipped) showToast.error(`${skipped} file${skipped === 1 ? '' : 's'} skipped: only PNG, JPG or WEBP.`);
    setPhotos((list) => [...list, ...picked.map((file) => ({ key: ++localKey, file, preview: URL.createObjectURL(file) }))]);
  }

  function removePhoto(key) {
    setPhotos((list) => {
      const gone = list.find((photo) => photo.key === key);
      if (gone?.preview) URL.revokeObjectURL(gone.preview);
      return list.filter((photo) => photo.key !== key);
    });
  }

  async function save(event) {
    event.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    const pending = photos.filter((photo) => photo.file);
    let done = 0;
    for (const photo of pending) {
      setProgress({ done: done + 1, total: pending.length });
      let url = null;
      let error = null;
      try {
        ({ url, error } = await uploadImage('albums', photo.file));
      } catch (caught) {
        error = caught;
      }
      if (error) {
        setBusy(false);
        setProgress(null);
        showToast.error(`Photo ${done + 1} of ${pending.length} couldn't be uploaded: ${error.message}`);
        return;
      }
      // Stored: keep it as a url, so trying Save again doesn't upload it twice.
      URL.revokeObjectURL(photo.preview);
      setPhotos((list) => list.map((item) => (item.key === photo.key ? { key: item.key, url } : item)));
      photo.url = url;
      done += 1;
    }
    setProgress(null);
    const values = {
      title: title.trim(),
      show_until: showUntil || null,
      photos: photos.map((photo) => ({ url: photo.url })),
    };
    const { error } = isNew
      ? await firebaseClient.from('albums').insert({ ...values, active: true, created_at: new Date().toISOString() })
      : await firebaseClient.from('albums').update(values).eq('id', album.id);
    setBusy(false);
    if (error) {
      showToast.error(error.message);
      return;
    }
    showToast.success(isNew ? `"${values.title}" added.` : 'Album saved.');
    onClose();
  }

  return (
    <NativeDialog title={isNew ? 'New album' : 'Edit album'} onClose={onClose} wide escCloses={!busy && photos.every((photo) => !photo.file)}>
      <form className="staff-form" onSubmit={save}>
        <label className="form-label" htmlFor="album-title">Title</label>
        <input id="album-title" className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} required />

        <span className="form-label">Show until (optional)</span>
        <div className="album-until">
          <DateField id="album-until" value={showUntil} onChange={setShowUntil} placeholder="No end date" />
          {showUntil && (
            <button type="button" className="secondary-button" onClick={() => setShowUntil('')}>Clear</button>
          )}
        </div>

        <span className="form-label">Photos ({photos.length})</span>
        <label
          className={`album-drop ${over ? 'is-over' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            add(e.dataTransfer.files);
          }}
        >
          <ImagePlus size={18} />
          <span>Drop photos here or click to choose (PNG, JPG or WEBP)</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            hidden
            onChange={(e) => {
              add(e.target.files);
              e.target.value = '';
            }}
          />
        </label>

        {photos.length > 0 && (
          <ul className="album-thumbs">
            {photos.map((photo, index) => (
              <li key={photo.key}>
                <img src={photo.url ?? photo.preview} alt={`Photo ${index + 1}`} />
                <div className="album-thumb-actions">
                  <button type="button" onClick={() => setPhotos((list) => movePhoto(list, index, -1))} disabled={index === 0} aria-label={`Move photo ${index + 1} earlier`}>
                    <ChevronLeft size={13} />
                  </button>
                  <button type="button" onClick={() => removePhoto(photo.key)} aria-label={`Remove photo ${index + 1}`}>
                    <X size={13} />
                  </button>
                  <button type="button" onClick={() => setPhotos((list) => movePhoto(list, index, 1))} disabled={index === photos.length - 1} aria-label={`Move photo ${index + 1} later`}>
                    <ChevronRight size={13} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {progress && <p className="staff-import-summary" role="status">Uploading {progress.done} of {progress.total}</p>}

        <div className="confirmation-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="primary-button" disabled={busy || !title.trim()}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </NativeDialog>
  );
}
