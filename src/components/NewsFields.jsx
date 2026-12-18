import { useEffect, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';

import CandidatePhoto from './CandidatePhoto';
import PhotoCropModal from './PhotoCropModal';
import { uploadImage } from '../lib/firebaseBackend';

export const HEADLINE_MAX = 60;

const PLACES = [
  { id: 'strip', label: 'Strip' },
  { id: 'bulletin', label: 'Bulletin' },
  { id: 'both', label: 'Both' },
];

/** The form's starting values for an announcement (new posts go to both places). */
export function newsFieldsFrom(announcement) {
  return {
    showIn: announcement ? announcement.show_in ?? 'strip' : 'both',
    headline: announcement?.headline ?? '',
    photoUrl: announcement?.photo_url ?? null,
    photoCrop: announcement?.photo_crop ?? null,
    file: null,
  };
}

/**
 * Uploads a newly picked photo, then gives the fields to save: { values } or { error }.
 * A strip-only post shows no photo, so a photo picked before switching to Strip isn't uploaded.
 */
export async function newsFieldsToSave(fields) {
  let photoUrl = fields.photoUrl;
  if (fields.file && fields.showIn !== 'strip') {
    const uploaded = await uploadImage('news', fields.file);
    if (uploaded.error) return { error: uploaded.error };
    photoUrl = uploaded.url;
  }
  return {
    values: {
      show_in: fields.showIn,
      headline: fields.headline.trim() || null,
      photo_url: photoUrl,
      photo_crop: photoUrl ? fields.photoCrop : null,
    },
  };
}

/*
 * Where an announcement shows (the strip, the Bulletin board, or both), plus
 * the headline and photo it gets on the Bulletin board.
 */
export default function NewsFields({ value, onChange, idPrefix }) {
  const [preview, setPreview] = useState(value.photoUrl);
  const [cropping, setCropping] = useState(false);
  const onBulletin = value.showIn !== 'strip';
  const set = (patch) => onChange({ ...value, ...patch });

  useEffect(() => {
    if (!value.file) {
      setPreview(value.photoUrl);
      return undefined;
    }
    const url = URL.createObjectURL(value.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value.file, value.photoUrl]);

  return (
    <div className="news-fields">
      <div className="news-fields-row">
        <span className="form-label">Show in</span>
        <span className="ann-seg" role="group" aria-label="Show in">
          {PLACES.map((place) => (
            <button
              key={place.id}
              type="button"
              aria-pressed={value.showIn === place.id}
              onClick={() => set({ showIn: place.id })}
            >
              {place.label}
            </button>
          ))}
        </span>
      </div>

      {onBulletin && (
        <>
          <label className="form-label" htmlFor={`${idPrefix}-headline`}>
            Headline <span className="news-optional">(optional, Bulletin board only)</span>
          </label>
          <input
            id={`${idPrefix}-headline`}
            className="form-input"
            maxLength={HEADLINE_MAX}
            placeholder="e.g. Office closed Dec 25"
            value={value.headline}
            onChange={(event) => set({ headline: event.target.value })}
          />
          <small className="ann-count">
            {value.headline.length} / {HEADLINE_MAX}
          </small>

          <span className="form-label">
            Photo <span className="news-optional">(optional, Bulletin board only)</span>
          </span>
          <div className="news-photo">
            {preview && <CandidatePhoto className="news-photo-preview" url={preview} crop={value.photoCrop} alt="" />}
            <label className="secondary-button">
              <ImagePlus size={13} />
              {preview ? 'Replace' : 'Add photo'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) set({ file, photoCrop: null });
                  event.target.value = '';
                }}
              />
            </label>
            {preview && (
              <>
                <button type="button" className="secondary-button" onClick={() => setCropping(true)}>
                  Crop
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => set({ file: null, photoUrl: null, photoCrop: null })}
                >
                  <X size={13} />
                  Remove
                </button>
              </>
            )}
          </div>
        </>
      )}

      {cropping && (
        <PhotoCropModal
          imageSrc={preview}
          initialCrop={value.photoCrop}
          onSave={(photoCrop) => set({ photoCrop })}
          onClose={() => setCropping(false)}
        />
      )}
    </div>
  );
}
