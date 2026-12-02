# Board Clock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a live clock on the Visual Board. It is added from the editor's Text tab, with seconds and a time zone chosen per clock. It is designed with the existing text controls (font, fill or gradient, shadow, outline, opacity, animation).

**Architecture:** A clock is an ordinary text element whose words contain a token: `{time}` or `{date}`. It also has an optional `clock: { timeZone, seconds }` field. `TextContent.jsx` is shared by the live board, the editor canvas and the PNG export. It swaps the tokens for the current time when it renders, and ticks once a second, but only for texts that contain a token. Drag, resize, rotate, styling, animation and layer order all work already.

**Tech Stack:** React, `Intl.DateTimeFormat`, `Intl.supportedValuesOf('timeZone')`, Node `assert` tests.

**Spec:** None. The user skipped the design questions. Their asks were:
- a clock;
- with seconds;
- a choice of time zone;
- that they can design themselves.

The build is native: Claude does it in this session.

## Global Constraints

- Per-text settings: `clock: { timeZone: string, seconds: boolean }`. The default is `{ timeZone: 'Asia/Manila', seconds: true }`, and an invalid zone falls back to Manila.
- `{time}`:
  - `1:05:09 PM` with seconds, `1:05 PM` without;
  - format options `hour: 'numeric', minute: '2-digit'`, `second: '2-digit'` when seconds are on, and `hour12: true`.
- `{date}`:
  - `Wednesday, Dec 2`;
  - format options `weekday: 'long', month: 'short', day: 'numeric'`.
- Tokens are case-sensitive and are replaced everywhere they appear. Any other `{word}` is left alone.
- Texts without a token must not start a timer.
- No new dependencies.

## Review Focus

1. **A text with no token:** it has no interval and renders unchanged.
2. **A token inside a bulleted list:** each line shows the filled-in time, because tokens are replaced before the lines are split. Tested in Task 1.
3. **Editing a clock:** the canvas editor and the panel textarea show the raw `{time}`, so saving never freezes the time into the text.
4. **A saved clock reloads with its zone:** `normalizeText` rebuilds every field, so it must keep `clock`.
5. **Unmount:** the interval is cleared on delete or hide, with no console warnings.

---

### Task 1: Clock token helper

**Files:** Create `src/lib/clockTokens.js`. Test: `src/lib/clockTokens.test.js`.

**Produces:**
- `hasClockTokens(text) -> boolean`
- `fillClockTokens(text, date, clock?) -> string`
- `normalizeClock(value) -> { timeZone, seconds }`
- `TIME_ZONES: string[]`

- [ ] Test (written below as `clockTokens.test.js`): Manila `1:05:00 PM` by default; `1:05 PM` without seconds; New York `12:05 AM`; `{date}`; repeated tokens; `\n`; other `{words}` untouched; empty string. `normalizeClock` defaults and a bad zone. `hasClockTokens`.
- [ ] Run it, and see it fail.
- [ ] Implement: one `/\{(time|date)\}/g` regex. Cache the formatters in a Map keyed by zone and kind. Check the zone with `try { new Intl.DateTimeFormat('en-US', { timeZone }) }`.
- [ ] Run it, and see it pass.

### Task 2: Live render, Clock preset, panel controls

**Files:**
- `src/components/TextContent.jsx`
- `src/lib/textPresets.js`, and its test
- `src/lib/boardLayout.js` `normalizeText`
- `src/pages/AdminVisualBoard.jsx`: the preset button, the text panel and the hint
- `src/pages/AdminHelp.jsx:60`

- [ ] **Preset test.** The id list ends with `'clock'`, and `byId.clock.text === '{time}'`. Run it and see it fail.
- [ ] **The preset:**
  `{ id: 'clock', label: 'Clock', text: '{time}', fontSize: 3.4, bulletList: false, style: subheading style }`.
  Run the test and see it pass.
- [ ] **`normalizeText`:** `...(text.clock ? { clock: normalizeClock(text.clock) } : {})`.
- [ ] **`TextContent`:**
  - a local `useNow(enabled)` that runs a 1 s interval only when `enabled`, and clears it on cleanup;
  - `shown = fillClockTokens(text.text, now, text.clock)`, used in both branches.
- [ ] **Text panel:** when `hasClockTokens(selectedText.text)`, show these below "Bulleted list":
  - a "Time zone" `<select className="form-select">` over `TIME_ZONES` (underscores shown as spaces);
  - a "Show seconds" checkbox.
  Both write `clock: { ...normalizeClock(selectedText.clock), <field> }`.
- [ ] **Preset button:** show `fillClockTokens(preset.text, new Date())`.
- [ ] **Copy:**
  - The hint gains: `Type {time} or {date} to show a live clock.`
  - The Help page's Text tab gains: `(including a live Clock)`.
- [ ] **Run** the clockTokens, textPresets and layerNames tests. Run `npm run build`.
- [ ] **Browser check:**
  - add a Clock;
  - check it ticks;
  - change the zone and turn seconds off;
  - double-click it, and see the editor show `{time}`;
  - delete it, and check the console is clean.
- [ ] **No commit** (the user commits).

## Left to the builder

- `font-variant-numeric: tabular-nums`, if the digits visibly jiggle.
- Skipped: an analogue face and a 24-hour format. Add them when asked.
