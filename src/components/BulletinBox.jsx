import { useEffect, useRef, useState } from 'react';

import CandidatePhoto from './CandidatePhoto';
import { anniversaryText, birthdayCellLook, birthdayDate, birthdayGrid, birthdayHeading, labelCss, nextItemId } from '../lib/bulletin';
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
        {current.type === 'birthdays' && current.people.length > 1 ? (
          <BirthdayGroup box={box} people={current.people} departments={departments} />
        ) : (
          <Item item={single(current)} size={size} wide={wide} departments={departments} box={box} />
        )}
      </div>
      {sample && <span className="bulletin-sample-badge">Sample</span>}
    </div>
  );
}

/* A celebrant's date, plus the weekend day on a Friday: "Dec 19, Saturday". */
const when = (person, label, box) => [birthdayDate(person.birthday, box.birthdayDateFormat), label].filter(Boolean).join(', ');

/* A one-person birthday group draws as today's single birthday slide. */
const single = (item) =>
  item.type === 'birthdays' ? { type: 'birthday', id: item.id, ...item.people[0] } : item;

/* A label look as inline CSS, its size as a share of the size around it. */
const lookCss = (look = {}) => ({ ...labelCss(look), ...(look.size ? { fontSize: `${look.size / 100}em` } : {}) });

/* The birthday title and date, each in its own look; the date only when shown. */
function BirthdayKicker({ box, date }) {
  const heading = birthdayHeading(box.birthdayTitle, Boolean(date));
  return (
    <>
      {heading && <span style={lookCss(box.birthdayTitleStyle)}>{heading}</span>}
      {heading && date && ' · '}
      {date && <span style={lookCss(box.birthdayDateStyle)}>{date}</span>}
    </>
  );
}

/*
 * Everyone with a birthday on one slide: a heading over a grid sized to the
 * count (birthdayGrid). Sizes come from birthdayCellLook (floors, tag dropped in tiny cells), so more
 * people means smaller photos and names, and nothing leaves the box.
 */
function BirthdayGroup({ box, people, departments }) {
  const width = box.width * 19.2 * 0.92; // board px inside the padding
  const height = box.height * 10.8 * 0.9;
  const title = Math.min(34, height * 0.07);
  const { cols, rows } = birthdayGrid(people.length, width, height - title * 1.8);
  const side = Math.min(width / cols, (height - title * 1.8) / rows);
  const look = birthdayCellLook(side);
  return (
    <div
      className="bulletin-group"
      style={{
        padding: `${boardPx(box.height * 10.8 * 0.05)} ${boardPx(box.width * 19.2 * 0.04)}`,
        gap: boardPx(title * 0.5),
      }}
    >
      <span className="bulletin-kicker" style={{ fontSize: boardPx(title) }}>
        <BirthdayKicker box={box} date="" />
      </span>
      <div
        className="bulletin-grid"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
      >
        {people.map(({ person, label }) => {
          const color = person.department ? departmentColor(person.department, departments) : null;
          return (
            <div
              key={person.id}
              className="bulletin-cell"
              style={{ gap: boardPx(look.gap), padding: boardPx(side * 0.04) }}
            >
              {person.photo_url ? (
                <div className="bulletin-avatar bulletin-cell-avatar" style={{ height: boardPx(look.avatar) }}>
                  <CandidatePhoto className="bulletin-cell-photo" url={person.photo_url} crop={person.photo_crop} alt="" />
                </div>
              ) : (
                <div
                  className="bulletin-avatar bulletin-cell-avatar bulletin-avatar-empty"
                  style={{ height: boardPx(look.avatar), fontSize: boardPx(look.avatar * 0.43) }}
                >
                  {(person.name || '?').trim().charAt(0)}
                </div>
              )}
              <strong className="bulletin-name bulletin-cell-name" style={{ fontSize: boardPx(look.name) }}>
                {person.name}
              </strong>
              {when(person, label, box) && (
                <span className="bulletin-kicker bulletin-cell-line" style={{ fontSize: boardPx(look.date) }}>
                  <span style={lookCss(box.birthdayDateStyle)}>{when(person, label, box)}</span>
                </span>
              )}
              {person.department && look.showDept && (
                <span
                  className="bulletin-dept bulletin-cell-line"
                  style={{ fontSize: boardPx(look.dept), ...(color ? { background: color[0], color: color[1] } : {}) }}
                >
                  {person.department}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Item({ item, size, wide, departments, box }) {
  if (item.type === 'birthday' || item.type === 'hire' || item.type === 'anniversary') {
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
              ? <BirthdayKicker box={box} date={when(person, item.label, box)} />
              : item.type === 'anniversary'
                ? ['🎉 ' + anniversaryText(item.years), item.label].filter(Boolean).join(' · ')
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
