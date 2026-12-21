# Bulletin box: all birthdays on one slide — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A per-box switch that shows all of today's birthday celebrants together on one slide, in a grid sized to the count.

**Architecture:** Pure rules in `src/lib/bulletin.js` (the switch's default, the grouped item, the grid maths), drawn by `BulletinBox.jsx`, with one checkbox in the editor's Bulletin box panel.

**Tech Stack:** React (JSX), plain CSS in `src/styles/globals.css`, node `assert` tests.

**Spec:** `docs/superpowers/specs/2026-12-21-bulletin-birthday-group-design.md`

## Global Constraints

- Don't commit: the user commits. Skip every commit step.
- Checkbox copy: "Show all birthdays together".
- Heading copy on the slide: "🎂 Happy birthday!"
- New hires are unchanged (one at a time).
- Text sizes stay in board px via `boardPx` (cqh against the whole board), like the rest of BulletinBox.

## Review Focus

- 1 celebrant with grouping on: looks like today's single slide (large photo, name), not a tiny grid cell.
- Many celebrants (12+) in the big box: everything fits inside the box, nothing overflows; long names wrap or ellipsize.
- Friday: Saturday/Sunday celebrants carry their day label on their own cell.
- A box with grouping on and no birthdays: no empty "Happy birthday" slide on the TV (item omitted), samples in the editor.
- Old saved boxes (no `groupBirthdays`): wide box groups, narrow box cycles, with no save needed.

---

### Task 1: Rules in bulletin.js

**Files:**
- Modify: `src/lib/bulletin.js`
- Test: `src/lib/bulletin.test.js`

**Interfaces:**
- Produces:
  - `groupsBirthdays(box) -> boolean`: `box.groupBirthdays` if it's a boolean, else `box.width * 19.2 > box.height * 10.8 * 1.3` (the same "wide" test BulletinBox uses).
  - `bulletinItems(shows, data, now, group = false)`: when `group` and `shows.birthdays` and there is ≥1 birthday, emits ONE item `{ type: 'birthdays', id: 'birthdays', people: [{ person, label }] }` in the birthdays' place instead of the per-person items. No birthdays → no item.
  - `sampleItems(shows, group = false)`: when `group`, the birthdays sample is a `type: 'birthdays'` item with 3 people (Ana Reyes/Marketing, Ben Cruz/Finance, Carla Santos/HR; ids `sample-1..3`).
  - `birthdayGrid(count, width, height) -> { cols, rows }`: `width`/`height` are the box's size in board px. Picks `cols` in 1..count (rows = ceil(count/cols)) maximising the side of the largest square cell, `min(width/cols, height/rows)`; ties go to fewer rows, then fewer columns.
  - `normalizeBulletins` keeps `groupBirthdays` only when it is a boolean (missing stays missing).

- [ ] **Step 1: Write the failing tests** (append to bulletin.test.js and add the new names to its import)

```js
assert.equal(groupsBirthdays({ width: 62, height: 66 }), true);   // the seeded big box
assert.equal(groupsBirthdays({ width: 28, height: 32 }), false);  // a side box
assert.equal(groupsBirthdays({ width: 28, height: 32, groupBirthdays: true }), true);
assert.equal(groupsBirthdays({ width: 62, height: 66, groupBirthdays: false }), false);

// grouped: one item holding everyone, labels kept (2026-12-18 is a Friday; Ana 12-18, Ben 12-19 Saturday)
const grouped = bulletinItems({ birthdays: true, hires: false, news: false, photos: false }, { staff }, '2026-12-18 09:00', true);
assert.equal(grouped.length, 1);
assert.equal(grouped[0].type, 'birthdays');
assert.deepEqual(grouped[0].people.map((p) => [p.person.name, p.label]), [['Ana', null], ['Ben', 'Saturday']]);
assert.deepEqual(bulletinItems({ birthdays: true }, { staff: [] }, '2026-12-18 09:00', true), []);
// ungrouped stays per person
assert.equal(bulletinItems({ birthdays: true }, { staff }, '2026-12-18 09:00').filter((i) => i.type === 'birthday').length, 2);

assert.equal(sampleItems({ birthdays: true }, true)[0].people.length, 3);
assert.equal(sampleItems({ birthdays: true })[0].type, 'birthday');

assert.deepEqual(birthdayGrid(1, 1190, 713), { cols: 1, rows: 1 });
assert.deepEqual(birthdayGrid(2, 1190, 713), { cols: 2, rows: 1 });
assert.deepEqual(birthdayGrid(4, 1190, 713), { cols: 2, rows: 2 }); // ties 3x2, fewer columns wins
assert.deepEqual(birthdayGrid(12, 1190, 713), { cols: 4, rows: 3 });
assert.deepEqual(birthdayGrid(3, 300, 900), { cols: 1, rows: 3 }); // tall box stacks

assert.equal(normalizeBulletins([{ id: 'g', groupBirthdays: true }])[0].groupBirthdays, true);
assert.equal('groupBirthdays' in normalizeBulletins([{ id: 'g' }])[0], false);
```

(Check the `staff` fixture at the top of the test file matches the names/dates above; adjust the expected names to the fixture if it differs.)

- [ ] **Step 2: Run, expect failure** — `node src/lib/bulletin.test.js` → fails (`groupsBirthdays` not exported).
- [ ] **Step 3: Implement** the five Interfaces items in `src/lib/bulletin.js`.
- [ ] **Step 4: Run, expect pass** — `node src/lib/bulletin.test.js && node src/lib/boards.test.js` → no output, exit 0.

### Task 2: Draw it and switch it

**Files:**
- Modify: `src/components/BulletinBox.jsx` (new `type: 'birthdays'` branch in `Item`)
- Modify: `src/styles/globals.css` (next to `.bulletin-person`, ~line 10295)
- Modify: `src/pages/AdminVisualBoard.jsx` (`bulletinContent` ~line 576; "Shows" section ~line 3792)
- Modify: `src/pages/VisualBoard.jsx` (~line 621), `src/components/RotationPanel.jsx` (~line 104)
- Modify: `src/pages/AdminHelp.jsx` (one sentence on the new checkbox in the Bulletin section)

**Interfaces:**
- Consumes: `groupsBirthdays`, `bulletinItems(..., group)`, `sampleItems(shows, group)`, `birthdayGrid` from Task 1.

- [ ] **Step 1: Callers** pass `groupsBirthdays(box)` as the 4th arg of `bulletinItems` in AdminVisualBoard, VisualBoard and RotationPanel, and as the 2nd arg of `sampleItems` in AdminVisualBoard.
- [ ] **Step 2: Editor checkbox** — directly after the Birthdays checkbox in "Shows", only when `selectedElement.shows.birthdays`: an indented `.settings-option settings-option-check` labelled "Show all birthdays together", `checked={groupsBirthdays(selectedElement)}`, `onChange` → `editor.updateBulletin(selected.id, { groupBirthdays: event.target.checked })`. Confirm `updateBulletin` passes unknown keys through (and that the layout normaliser keeps them via `normalizeBulletins`).
- [ ] **Step 3: The slide** — in `Item`, `type: 'birthdays'`: a heading "🎂 Happy birthday!" (kicker style, `size(0.07, 34)`) above a CSS grid with `gridTemplateColumns: repeat(cols, 1fr)` from `birthdayGrid(people.length, box.width * 19.2, box.height * 10.8 - headingRoom)`. Each cell: avatar (photo via `CandidatePhoto` or initial), name, department tag (same colours as today), and the label ("Saturday") under the name when set. Size cell text from the cell's own side in board px (cell side = min(boxW/cols, usable H/rows)), capped so one person matches today's single slide (`Math.min(max, side * share)` with the existing maxes 90/64/22). `Item` needs `box` (or the grid) passed in from `BulletinBox`. Names: `overflow-wrap: anywhere`, max 2 lines.
- [ ] **Step 4: Unit checks** — `node src/lib/bulletin.test.js && node src/lib/boards.test.js` pass; `npm run build` succeeds.
- [ ] **Step 5: Browser check** (`npm run dev`, Bulletin board editor, `?board=bulletin`): tick Birthdays on the big box → 3 sample celebrants in one grid with the Sample badge; checkbox toggles between grid and one-at-a-time; side Birthdays box defaults unticked and still cycles. Temporarily hard-code a 1- and a 12-person sample (revert after) and screenshot both: nothing overflows the box, 1 person looks like today's slide.
