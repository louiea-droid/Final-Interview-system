/* Grey stand-in rows while a list loads: a photo square and two text lines each. */
export default function SkeletonRows({ count = 6, label = 'Loading' }) {
  return (
    <div className="skeleton-rows" role="status" aria-label={label}>
      {Array.from({ length: count }, (_, index) => (
        <div className="skeleton-row" key={index} aria-hidden="true">
          <span className="skeleton-block skeleton-avatar" />
          <span className="skeleton-lines">
            <span className="skeleton-block" style={{ width: `${38 + ((index * 17) % 30)}%` }} />
            <span className="skeleton-block skeleton-line-short" style={{ width: `${22 + ((index * 11) % 20)}%` }} />
          </span>
        </div>
      ))}
    </div>
  );
}
