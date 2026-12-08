import { TIME_ZONES, zoneOptions } from '../lib/clockTokens';
import { DEFAULT_CLOCKS, cityOf, saveClocks, useHeaderClocks } from '../lib/headerClocks';

/* Settings > Header clocks: which two time zones the top bar shows, and their
   labels. Saved in this browser only, like the light/dark theme. */
export default function HeaderClocksPanel() {
  const clocks = useHeaderClocks();

  function update(index, patch) {
    saveClocks(clocks.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  return (
    <>
      {clocks.map((clock, i) => (
        <div key={i} className="settings-option header-clock-row">
          <span>
            <strong>Clock {i + 1}</strong>
          </span>
          <span className="header-clock-fields">
            <select
              className="form-select"
              aria-label={`Clock ${i + 1} time zone`}
              value={clock.timeZone}
              // a new zone brings its city name as the label; type over it to change it
              onChange={(event) => update(i, { timeZone: event.target.value, label: cityOf(event.target.value) })}
            >
              {zoneOptions(clock.timeZone, TIME_ZONES).map((zone) => (
                <option key={zone} value={zone}>
                  {zone.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
            <input
              className="form-input"
              aria-label={`Clock ${i + 1} label`}
              maxLength={24}
              defaultValue={clock.label}
              key={clock.label}
              onBlur={(event) => event.target.value.trim() !== clock.label && update(i, { label: event.target.value })}
              onKeyDown={(event) => event.key === 'Enter' && event.target.blur()}
            />
          </span>
        </div>
      ))}
      <button type="button" className="secondary-button header-clock-reset" onClick={() => saveClocks(DEFAULT_CLOCKS)}>
        Reset to Philippine and Eastern
      </button>
    </>
  );
}
