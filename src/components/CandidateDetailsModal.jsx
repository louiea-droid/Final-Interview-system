'use client';

import { useEffect, useState } from 'react';
import { UserRound } from 'lucide-react';

import CandidatePhoto from './CandidatePhoto';
import Rating from './Rating';
import { formatTime } from '../lib/interviewTime';
import { getStatusPillClass } from '../lib/candidateStatus';
import { isShownOnBoard } from '../lib/candidateVisibility';

function formatInterviewDate(date) {
  const parsed = new Date(`${date}T00:00:00Z`);

  if (Number.isNaN(parsed.getTime())) return date;

  return new Intl.DateTimeFormat('en-US', {
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

function formatAddedDate(dateTime) {
  const parsed = new Date(dateTime);

  if (Number.isNaN(parsed.getTime())) return dateTime;

  return new Intl.DateTimeFormat('en-US', {
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Manila',
  }).format(parsed);
}

export default function CandidateDetailsModal({
  candidate,
  onClose,
}) {
  const [photoZoomed, setPhotoZoomed] = useState(false);

  useEffect(() => {
    if (!photoZoomed) return;

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setPhotoZoomed(false);
    };

    document.addEventListener('keydown', closeOnEscape);

    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [photoZoomed]);

  return (
    <div className="confirmation-overlay" role="presentation" onClick={onClose}>
      <div
        className="candidate-details-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="candidate-details-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close-button candidate-details-close"
          onClick={onClose}
          aria-label="Close candidate details"
        >
          &times;
        </button>

        <div className="candidate-details-photo-wrap">
          {candidate.photo_url ? (
            <button
              type="button"
              className="candidate-details-photo-button"
              onClick={() => setPhotoZoomed(true)}
              aria-label={`Preview ${candidate.name}'s photo at full size`}
            >
              <CandidatePhoto
                url={candidate.photo_url}
                crop={candidate.photo_crop}
                alt={candidate.name}
                className="candidate-details-photo"
              />
            </button>
          ) : (
            <div className="candidate-details-photo candidate-details-photo--empty">
              <UserRound size={40} />
            </div>
          )}
        </div>

        <h2 id="candidate-details-title" className="candidate-details-name">
          {candidate.name}
        </h2>

        <span className={getStatusPillClass(candidate.status)}>
          {candidate.status}
        </span>

        <div className="candidate-details-grid">
          <div className="candidate-details-field">
            <span className="candidate-details-label">Course</span>
            <span className="candidate-details-value">
              {candidate.course || 'Not specified'}
            </span>
          </div>

          <div className="candidate-details-field">
            <span className="candidate-details-label">Interview Date</span>
            <span className="candidate-details-value">
              {candidate.interview_date
                ? [formatInterviewDate(candidate.interview_date), formatTime(candidate.interview_time)].filter(Boolean).join(', ')
                : 'Not scheduled'}
            </span>
          </div>

          <div className="candidate-details-field">
            <span className="candidate-details-label">Date Added</span>
            <span className="candidate-details-value">
              {formatAddedDate(candidate.created_at)}
            </span>
          </div>

          <div className="candidate-details-field">
            <span className="candidate-details-label">Visual Board</span>
            <span className="candidate-details-value">
              {isShownOnBoard(candidate) ? 'Shown' : 'Hidden'}
            </span>
          </div>

          {candidate.rating && (
            <div className="candidate-details-field">
              <span className="candidate-details-label">Rating</span>
              <span className="candidate-details-value"><Rating value={candidate.rating} /></span>
            </div>
          )}

          {candidate.notes && (
            <div className="candidate-details-field candidate-details-notes">
              <span className="candidate-details-label">Private notes</span>
              <span className="candidate-details-value">{candidate.notes}</span>
            </div>
          )}
        </div>
      </div>

      {photoZoomed && candidate.photo_url && (
        <div
          className="photo-lightbox-overlay"
          role="presentation"
          onClick={(event) => {
            event.stopPropagation();
            setPhotoZoomed(false);
          }}
        >
          <button
            type="button"
            className="modal-close-button photo-lightbox-close"
            onClick={(event) => {
              event.stopPropagation();
              setPhotoZoomed(false);
            }}
            aria-label="Close photo preview"
          >
            &times;
          </button>

          <img
            src={candidate.photo_url}
            alt={candidate.name}
            className="photo-lightbox-image"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
