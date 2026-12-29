import { Star } from 'lucide-react';

const STARS = [1, 2, 3, 4, 5];

/* A 1-5 rating. With `onChange` the stars are buttons, and picking the current rating again clears it. */
export default function Rating({ value, onChange, name }) {
  const star = (n) => <Star size={onChange ? 18 : 13} aria-hidden="true" className={n <= (value ?? 0) ? 'is-on' : ''} />;
  if (!onChange) {
    return (
      <span className="rating" role="img" aria-label={`Rated ${value} out of 5`}>
        {STARS.map((n) => <span key={n}>{star(n)}</span>)}
      </span>
    );
  }
  return (
    <span className="rating" role="group" aria-label={`Rating for ${name}`}>
      {STARS.map((n) => (
        <button key={n} type="button" aria-label={`${n} out of 5`} aria-pressed={value === n} onClick={() => onChange(value === n ? null : n)}>
          {star(n)}
        </button>
      ))}
    </span>
  );
}
