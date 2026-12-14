import { useEffect, useRef, useState } from 'react';
import { Palette, RotateCcw, Timer, Type, X } from 'lucide-react';

import FillEditor from './FillEditor';
import { fillBoxCss } from '../lib/fill';
import { resolveAnnouncementStyle } from '../lib/announcementStyle';
import { CASE_OPTIONS, FONT_OPTIONS, SHADOW_OPTIONS, WEIGHT_OPTIONS } from '../lib/textStyle';

/* One shade from each row of the fill editor's palette; the full palette
   (gradients too) opens under the row. */
const TEXT_COLORS = ['#f4ca5d', '#ffffff', '#a51d1d', '#2f8fd6', '#8b5bf5'];
const BACKGROUND_COLORS = ['#2e0505', '#0b1f3a', '#0d2b1c', '#241033', '#1a1a1a'];
const ICON_OPTIONS = ['📢', '📣', '🔔', '⭐', '🎉', '⚠️'];

const TEXT_SLIDERS = [
  { key: 'fontSize', label: 'Size', min: 1, max: 6, step: 0.1, show: (v) => v.toFixed(1) },
  { key: 'letterSpacing', label: 'Letter spacing', min: -0.05, max: 0.4, step: 0.005, show: (v) => `${v.toFixed(2)}em` },
  { key: 'lineHeight', label: 'Line height', min: 0.9, max: 2, step: 0.05, show: (v) => v.toFixed(2) },
];

/* The banner exactly as the TV draws it (VisualBoard's announcements layer). */
export function AnnouncementBanner({ style, text }) {
  return (
    <div className="announcement-style-preview" style={fillBoxCss(style.background)}>
      {style.showIcon && (
        <span className="announcement-style-preview-icon" aria-hidden="true">
          {style.icon}
        </span>
      )}
      <p style={resolveAnnouncementStyle(style)}>{text}</p>
    </div>
  );
}

/* Settings > the banner's look, in a side drawer. A native <dialog> so it sits
   in the top layer, rendered in place so it keeps the admin CSS variables.
   Every change saves straight away (onChange), so Done only closes it. */
export default function AnnouncementStyleDrawer({ open, onClose, style, onChange, onReset, sample }) {
  const ref = useRef(null);
  const [moreColors, setMoreColors] = useState(null); // 'fill' | 'background' | null

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="ann-drawer"
      aria-labelledby="ann-drawer-title"
      onClose={onClose}
      // a click on the backdrop lands on the <dialog> itself
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="ann-drawer-inner">
        <header className="ann-drawer-head">
          <div>
            <h2 id="ann-drawer-title">Banner style</h2>
            <p>Applies to every announcement. Changes save as you make them.</p>
          </div>
          <button type="button" className="ann-icon-button" aria-label="Close" onClick={onClose}>
            <X size={15} />
          </button>
        </header>

        <div className="ann-tv ann-drawer-preview">
          <AnnouncementBanner style={style} text={sample} />
        </div>

        <details className="ann-group" open>
          <summary>
            <Type size={14} />
            Text
          </summary>
          <div className="ann-group-body">
            <div className="ann-field-grid">
              <StyleSelect label="Font" value={style.fontFamily} options={FONT_OPTIONS} onChange={(fontFamily) => onChange({ fontFamily })} />
              <StyleSelect label="Weight" value={style.weight} options={WEIGHT_OPTIONS} onChange={(weight) => onChange({ weight: Number(weight) })} />
              <StyleSelect label="Letter case" value={style.textCase} options={CASE_OPTIONS} onChange={(textCase) => onChange({ textCase })} />
              <StyleSelect label="Shadow" value={style.shadow} options={SHADOW_OPTIONS} onChange={(shadow) => onChange({ shadow })} />
            </div>
            {TEXT_SLIDERS.map((slider) => (
              <StyleSlider key={slider.key} {...slider} value={style[slider.key]} onChange={(v) => onChange({ [slider.key]: v })} />
            ))}
          </div>
        </details>

        <details className="ann-group" open>
          <summary>
            <Palette size={14} />
            Colours
          </summary>
          <div className="ann-group-body">
            {[
              ['fill', 'Text colour', TEXT_COLORS],
              ['background', 'Banner background', BACKGROUND_COLORS],
            ].map(([field, label, colors]) => (
              <div key={field} className="ann-field">
                <span className="ann-field-label">{label}</span>
                <div className="ann-swatches">
                  {colors.map((color) => {
                    const on = style[field].type === 'solid' && style[field].color === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        className={`ann-swatch${on ? ' active' : ''}`}
                        style={{ background: color }}
                        aria-label={`${label} ${color}`}
                        aria-pressed={on}
                        title={color}
                        onClick={() => onChange({ [field]: { type: 'solid', color, opacity: 1 } })}
                      />
                    );
                  })}
                  <button
                    type="button"
                    className={`ann-swatch ann-swatch-more${moreColors === field ? ' active' : ''}`}
                    aria-label={`More ${label.toLowerCase()} options`}
                    aria-expanded={moreColors === field}
                    title="More colours and gradients"
                    onClick={() => setMoreColors(moreColors === field ? null : field)}
                  >
                    <Palette size={13} />
                  </button>
                </div>
                {moreColors === field && (
                  <div className="ann-more-colors">
                    <FillEditor fill={style[field]} onChange={(fill) => onChange({ [field]: fill })} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </details>

        <details className="ann-group" open>
          <summary>
            <Timer size={14} />
            Icon &amp; timing
          </summary>
          <div className="ann-group-body">
            <div className="ann-field">
              <label className="ann-field-label ann-check">
                <input
                  type="checkbox"
                  className="settings-checkbox"
                  checked={style.showIcon}
                  onChange={(event) => onChange({ showIcon: event.target.checked })}
                />
                Show an icon before the message
              </label>
              {style.showIcon && (
                <div className="ann-icons">
                  {ICON_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={`ann-icon-option${style.icon === option ? ' active' : ''}`}
                      aria-label={`Use ${option} as the icon`}
                      aria-pressed={style.icon === option}
                      onClick={() => onChange({ icon: option })}
                    >
                      {option}
                    </button>
                  ))}
                  <input
                    type="text"
                    className="ann-icon-input"
                    value={style.icon}
                    maxLength={8}
                    title="Type any other emoji"
                    aria-label="Custom icon"
                    onChange={(event) => onChange({ icon: event.target.value })}
                  />
                </div>
              )}
            </div>
            <StyleSlider
              label="Seconds per message"
              hint="Only matters when more than one announcement is on the TV."
              min={3}
              max={30}
              step={1}
              value={style.cycleSeconds}
              show={(v) => `${v} s`}
              onChange={(cycleSeconds) => onChange({ cycleSeconds })}
            />
          </div>
        </details>

        <footer className="ann-drawer-foot">
          <button type="button" className="secondary-button" onClick={onReset}>
            <RotateCcw size={13} />
            Reset to default
          </button>
          <button type="button" className="primary-button" onClick={onClose}>
            Done
          </button>
        </footer>
      </div>
    </dialog>
  );
}

function StyleSelect({ label, value, options, onChange }) {
  return (
    <label className="ann-field">
      <span className="ann-field-label">{label}</span>
      <select className="form-select" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value} style={option.stack ? { fontFamily: option.stack } : undefined}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function StyleSlider({ label, hint, min, max, step, value, show, onChange }) {
  return (
    <label className="ann-field">
      <span className="ann-field-label">{label}</span>
      <span className="ann-slider">
        <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
        <output>{show(value)}</output>
      </span>
      {hint && <small className="ann-field-hint">{hint}</small>}
    </label>
  );
}
