/* The Text tab's click-to-add styles, in the board's own fonts and gold. */
import { GRADIENT_PRESETS, solidFill } from './fill.js';
import { DEFAULT_CLOSING_STYLE, DEFAULT_EXTRA_TEXT_STYLE, DEFAULT_HEADING_STYLE } from './textStyle.js';

const BODY_STYLE = {
  ...DEFAULT_EXTRA_TEXT_STYLE,
  weight: 400,
  lineHeight: 1.4,
  fill: solidFill('#e6e6e6'),
};

export const TEXT_PRESETS = [
  { id: 'heading', label: 'Heading', text: 'Heading', fontSize: 5, bulletList: false, style: DEFAULT_HEADING_STYLE },
  {
    id: 'subheading',
    label: 'Subheading',
    text: 'Subheading',
    fontSize: 3.4,
    bulletList: false,
    style: { ...DEFAULT_EXTRA_TEXT_STYLE, weight: 700, fill: solidFill('#f2f2f2') },
  },
  { id: 'body', label: 'Body', text: 'Body text for details and notes', fontSize: 2, bulletList: false, style: BODY_STYLE },
  { id: 'bullets', label: 'Bullet list', text: 'First point\nSecond point', fontSize: 2, bulletList: true, style: BODY_STYLE },
  { id: 'script', label: 'Script', text: 'Best of Luck!', fontSize: 4.4, bulletList: false, style: DEFAULT_CLOSING_STYLE },
];

const gradient = (label) => GRADIENT_PRESETS.find((preset) => preset.label === label).fill;
const MANILA = 'Asia/Manila';

/*
 * The Text tab's clock templates: live clocks (clockTokens.js) in ready-made
 * looks. Each is an ordinary text afterwards, so every style stays editable.
 */
export const CLOCK_PRESETS = [
  {
    id: 'clock-classic',
    label: 'Classic',
    text: '{time}',
    fontSize: 3.4,
    clock: { timeZone: MANILA, seconds: true },
    style: { ...DEFAULT_EXTRA_TEXT_STYLE, weight: 700, fill: solidFill('#f2f2f2') },
  },
  {
    id: 'clock-gold',
    label: 'Gold glow',
    text: '{time}',
    fontSize: 4.6,
    clock: { timeZone: MANILA, seconds: true },
    style: { ...DEFAULT_HEADING_STYLE, textCase: 'none' },
  },
  {
    id: 'clock-bold',
    label: 'Bold numbers',
    text: '{time}',
    fontSize: 6,
    clock: { timeZone: MANILA, seconds: true },
    style: { ...DEFAULT_EXTRA_TEXT_STYLE, fontFamily: 'bebas', weight: 400, letterSpacing: 0.06, shadow: 'hard', fill: gradient('Silver') },
  },
  {
    id: 'clock-elegant',
    label: 'Elegant',
    text: '{time}',
    fontSize: 4,
    clock: { timeZone: MANILA, seconds: false },
    style: { ...DEFAULT_EXTRA_TEXT_STYLE, fontFamily: 'playfair', weight: 600, italic: true, shadow: 'gold', fill: gradient('Rose gold') },
  },
  {
    id: 'clock-outline',
    label: 'Outlined',
    text: '{time}',
    fontSize: 5,
    clock: { timeZone: MANILA, seconds: true },
    style: {
      ...DEFAULT_EXTRA_TEXT_STYLE,
      fontFamily: 'montserrat',
      weight: 800,
      shadow: 'none',
      fill: solidFill('#1a0a0c'),
      outline: { width: 2, color: '#f4ca5d' },
    },
  },
  {
    id: 'clock-date',
    label: 'Date and time',
    text: '{date}\n{time}',
    fontSize: 2.6,
    clock: { timeZone: MANILA, seconds: false },
    style: { ...DEFAULT_EXTRA_TEXT_STYLE, fontFamily: 'montserrat', weight: 600, lineHeight: 1.3, fill: solidFill('#f2f2f2') },
  },
  {
    id: 'clock-label',
    label: 'Labelled',
    text: 'Manila time · {time}',
    fontSize: 2,
    clock: { timeZone: MANILA, seconds: true },
    style: { ...DEFAULT_EXTRA_TEXT_STYLE, weight: 600, textCase: 'uppercase', letterSpacing: 0.14, fill: gradient('Sunrise') },
  },
  {
    id: 'clock-script',
    label: 'Script',
    text: '{time}',
    fontSize: 5,
    clock: { timeZone: MANILA, seconds: false },
    style: { ...DEFAULT_CLOSING_STYLE },
  },
  {
    id: 'clock-minimal',
    label: 'Minimal',
    text: '{time}',
    fontSize: 3.6,
    clock: { timeZone: MANILA, seconds: true },
    style: { ...DEFAULT_EXTRA_TEXT_STYLE, weight: 400, letterSpacing: 0.12, shadow: 'none', fill: solidFill('#d9d9d9') },
  },
  {
    id: 'clock-ember',
    label: 'Ember',
    text: '{time}',
    fontSize: 5.4,
    clock: { timeZone: MANILA, seconds: true },
    style: { ...DEFAULT_EXTRA_TEXT_STYLE, fontFamily: 'oswald', weight: 700, letterSpacing: 0.04, shadow: 'hard', fill: gradient('Ember') },
  },
  {
    id: 'clock-ocean',
    label: 'Ocean',
    text: '{time}',
    fontSize: 4.4,
    clock: { timeZone: MANILA, seconds: true },
    style: { ...DEFAULT_EXTRA_TEXT_STYLE, fontFamily: 'poppins', weight: 700, fill: gradient('Ocean') },
  },
  {
    id: 'clock-royal',
    label: 'Royal',
    text: '{time}',
    fontSize: 4.4,
    clock: { timeZone: MANILA, seconds: true },
    style: { ...DEFAULT_EXTRA_TEXT_STYLE, fontFamily: 'montserrat', weight: 900, fill: gradient('Royal') },
  },
  {
    id: 'clock-white-outline',
    label: 'White outline',
    text: '{time}',
    fontSize: 5.6,
    clock: { timeZone: MANILA, seconds: false },
    style: {
      ...DEFAULT_EXTRA_TEXT_STYLE,
      fontFamily: 'bebas',
      weight: 400,
      letterSpacing: 0.05,
      shadow: 'gold',
      fill: gradient('Board gold'),
      outline: { width: 3, color: '#ffffff' },
    },
  },
  {
    id: 'clock-now',
    label: 'Now',
    text: 'Now · {time}',
    fontSize: 3.8,
    clock: { timeZone: MANILA, seconds: false },
    style: { ...DEFAULT_HEADING_STYLE, fontFamily: 'bebas', weight: 400, letterSpacing: 0.08 },
  },
  {
    id: 'clock-day',
    label: 'Day',
    text: '{date}',
    fontSize: 3.2,
    clock: { timeZone: MANILA, seconds: false },
    style: { ...DEFAULT_EXTRA_TEXT_STYLE, fontFamily: 'playfair', weight: 600, italic: true, shadow: 'soft', fill: gradient('Silver') },
  },
  {
    id: 'clock-stacked',
    label: 'Stacked',
    text: '{time}\n{date}',
    fontSize: 4.2,
    clock: { timeZone: MANILA, seconds: false },
    style: { ...DEFAULT_HEADING_STYLE, textCase: 'none', lineHeight: 1.1 },
  },
].map((preset) => ({ ...preset, bulletList: false }));
