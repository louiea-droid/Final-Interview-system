import { Italic, Underline } from 'lucide-react';

import { CASE_OPTIONS, FONT_OPTIONS, SHADOW_OPTIONS, WEIGHT_OPTIONS } from '../lib/textStyle';

const DEFAULT_COLOR = '#e7c66a';

/*
 * The look of a short label (the Bulletin box's birthday title or date):
 * font, weight, size, colour, italic/underline, case, spacing, shadow.
 * `value` is a normalizeLabelStyle object; a missing key means the board's default.
 */
export default function LabelStyleFields({ id, value, onChange }) {
  const set = (key, next) => onChange({ ...value, [key]: next });
  const selectOf = (key, label, options, parse = String) => (
    <label htmlFor={`${id}-${key}`}>
      {label}
      <select
        id={`${id}-${key}`}
        className="form-select"
        value={value[key] ?? ''}
        onChange={(event) => set(key, event.target.value === '' ? undefined : parse(event.target.value))}
      >
        <option value="">Default</option>
        {options.map((option) => (
          <option key={option.value} value={option.value} style={option.stack ? { fontFamily: option.stack } : undefined}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <div className="vb-field-row">
        {selectOf('font', 'Font', FONT_OPTIONS)}
        {selectOf('weight', 'Weight', WEIGHT_OPTIONS, Number)}
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor={`${id}-size`}>Size</label>
        <div className="scale-field">
          <input
            id={`${id}-size`}
            type="range"
            min="50"
            max="200"
            step="5"
            value={value.size ?? 100}
            onChange={(event) => set('size', Number(event.target.value))}
          />
          <span className="scale-field-value">{value.size ?? 100}%</span>
        </div>
      </div>

      <div className="vb-field-row">
        <label htmlFor={`${id}-color`}>
          Colour
          <input
            id={`${id}-color`}
            className="form-input"
            type="color"
            value={value.color ?? DEFAULT_COLOR}
            onChange={(event) => set('color', event.target.value)}
          />
        </label>
        <div className="vb-label-style-toggles">
          Style
          <div className="vb-segment">
            {[
              { key: 'italic', label: 'Italic', Icon: Italic },
              { key: 'underline', label: 'Underline', Icon: Underline },
            ].map(({ key, label, Icon }) => (
              <button
                key={key}
                type="button"
                className={`vb-segment-button ${value[key] ? 'active' : ''}`}
                title={label}
                aria-label={label}
                aria-pressed={value[key] === true}
                onClick={() => set(key, !value[key])}
              >
                <Icon size={14} />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="vb-field-row">
        {selectOf('textCase', 'Case', CASE_OPTIONS)}
        {selectOf('shadow', 'Shadow', SHADOW_OPTIONS)}
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor={`${id}-spacing`}>Letter spacing</label>
        <div className="scale-field">
          <input
            id={`${id}-spacing`}
            type="range"
            min="-0.05"
            max="0.4"
            step="0.005"
            value={value.letterSpacing ?? 0.04}
            onChange={(event) => set('letterSpacing', Number(event.target.value))}
          />
          <span className="scale-field-value">{(value.letterSpacing ?? 0.04).toFixed(3)}em</span>
        </div>
      </div>

      {Object.keys(value).length > 0 && (
        <button type="button" className="secondary-button" onClick={() => onChange({})}>
          Reset look
        </button>
      )}
    </>
  );
}
