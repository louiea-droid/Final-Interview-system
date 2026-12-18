import { useEffect, useRef, useState } from 'react';

import CandidatePhoto from './CandidatePhoto';
import { nextItemId } from '../lib/bulletin';
import { boardPx } from '../lib/candidateCard';
import { fillBoxCss } from '../lib/fill';
import { departmentColor } from '../lib/hiring';
import { strokeCss } from '../lib/shapeStyle';

/*
 * Where each box is in its cycle, by box id. Module-level, so a box keeps its
 * place when the TV takes turns between boards and the box remounts.
 */
const positions = new Map();

/** The box's place on the board: centre point, size and rotation in board %. */
export function bulletinBoxStyle(box) {
  return {
    left: `${box.x}%`,
    top: `${box.y}%`,
    width: `${box.width}%`,
    height: `${box.height}%`,
    transform: `translate(-50%, -50%) rotate(${box.rotation}deg)`,
    borderRadius: '6px',
    overflow: 'hidden',
    ...fillBoxCss(box.fill),
    ...strokeCss(box.stroke),
  };
}

/*
 * One Bulletin box's content: the items it shows, one at a time for
 * `box.seconds` each. Text is sized in board px (cqh against the whole board)
 * scaled by the box's own height, so a small box on another board stays
 * readable. Renders nothing when there's nothing to show (unless `sample`).
 */
export default function BulletinBox({ box, items, sample = false, departments }) {
  /* Tracked by item id, not position: when the list changes (a birthday ends,
     a post is added) the box stays on the same item, or starts over if it's gone. */
  const [currentId, setCurrentId] = useState(() => positions.get(box.id) ?? null);
  const current = items.find((item) => item.id === currentId) ?? items[0];
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    if (current) positions.set(box.id, current.id);
  }, [box.id, current?.id]);

  useEffect(() => {
    if (items.length < 2) return undefined;
    const timer = window.setTimeout(() => setCurrentId(nextItemId(itemsRef.current, current.id)), box.seconds * 1000);
    return () => window.clearTimeout(timer);
  }, [current?.id, items.length, box.seconds]);

  if (!current) return null;

  const unit = box.height * 10.8; // the box's height in board px
  const size = (share, max) => boardPx(Math.min(max, unit * share));
  const wide = box.width * 19.2 > unit * 1.3;

  return (
    <div className="bulletin-box">
      <div key={current.id} className="bulletin-item">
        <Item item={current} size={size} wide={wide} departments={departments} />
      </div>
      {sample && <span className="bulletin-sample-badge">Sample</span>}
    </div>
  );
}

function Item({ item, size, wide, departments }) {
  if (item.type === 'birthday' || item.type === 'hire') {
    const person = item.person;
    const color = person.department ? departmentColor(person.department, departments) : null;
    return (
      <div className={`bulletin-person ${wide ? 'bulletin-person-wide' : ''}`}>
        {person.photo_url ? (
          <CandidatePhoto className="bulletin-avatar" url={person.photo_url} crop={person.photo_crop} alt="" />
        ) : (
          <div className="bulletin-avatar bulletin-avatar-empty" style={{ fontSize: size(0.16, 90) }}>
            {(person.name || '?').trim().charAt(0)}
          </div>
        )}
        <div className="bulletin-person-text">
          <span className="bulletin-kicker" style={{ fontSize: size(0.06, 26) }}>
            {item.type === 'birthday'
              ? `🎂 Happy birthday${item.label ? ` · ${item.label}` : '!'}`
              : '👋 Welcome to the team'}
          </span>
          <strong className="bulletin-name" style={{ fontSize: size(0.11, 64) }}>{person.name}</strong>
          {person.department && (
            <span
              className="bulletin-dept"
              style={{ fontSize: size(0.05, 22), ...(color ? { background: color[0], color: color[1] } : {}) }}
            >
              {person.department}
            </span>
          )}
        </div>
      </div>
    );
  }

  if (item.type === 'news') {
    if (item.photo_url) {
      return (
        <div className="bulletin-photo">
          <CandidatePhoto className="bulletin-photo-fill" url={item.photo_url} crop={item.photo_crop} alt="" />
          <div className="bulletin-band">
            {item.headline && <strong style={{ fontSize: size(0.08, 48) }}>{item.headline}</strong>}
            <span style={{ fontSize: size(0.05, 26) }}>{item.message}</span>
          </div>
        </div>
      );
    }
    return (
      <div className="bulletin-news">
        <strong className="bulletin-headline" style={{ fontSize: size(item.headline ? 0.11 : 0.08, 64) }}>
          {item.headline || item.message}
        </strong>
        {item.headline && <span style={{ fontSize: size(0.055, 30) }}>{item.message}</span>}
      </div>
    );
  }

  // event photo
  return (
    <div className="bulletin-photo">
      {item.url ? (
        <img className="bulletin-photo-fill" src={item.url} alt="" />
      ) : (
        <div className="bulletin-photo-fill bulletin-photo-empty" />
      )}
      {item.title && (
        <div className="bulletin-band">
          <span style={{ fontSize: size(0.055, 28) }}>{item.title}</span>
        </div>
      )}
    </div>
  );
}
