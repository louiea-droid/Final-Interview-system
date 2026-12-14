import { hiresByDepartment, hiresByMonth } from '../lib/dashboardStats';

/*
 * Two single-series bar lists - hires per start month, hires per department.
 * One hue (identity comes from the text label on each bar, never the colour),
 * the count written at the bar's end, a hover title on each row.
 */
function BarList({ title, rows, empty }) {
  const peak = Math.max(1, ...rows.map((row) => row.count));
  return (
    <div className="hiring-bars">
      <h3>{title}</h3>
      {rows.length ? (
        <ul>
          {rows.map((row) => (
            <li key={row.label} title={`${row.label}: ${row.count} ${row.count === 1 ? 'hire' : 'hires'}`}>
              <span className="hiring-bar-label">{row.label}</span>
              <span className="hiring-bar-track">
                {row.count > 0 && <span className="hiring-bar" style={{ width: `${(row.count / peak) * 100}%` }} />}
              </span>
              <span className="hiring-bar-value">{row.count}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hiring-empty">{empty}</p>
      )}
    </div>
  );
}

export default function HiringCard({ candidates, today }) {
  const months = hiresByMonth(candidates, today).map((m) => ({ label: m.label, count: m.count }));
  const departments = hiresByDepartment(candidates)
    .slice(0, 6)
    .map((d) => ({ label: d.name, count: d.count }));

  return (
    <div className="hiring-card-body">
      <BarList title="By start month (last 6)" rows={months} empty="" />
      <BarList title="Top departments" rows={departments} empty="No hires with a department yet." />
    </div>
  );
}
