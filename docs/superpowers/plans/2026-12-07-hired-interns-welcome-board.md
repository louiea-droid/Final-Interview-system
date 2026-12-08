# Hired Interns and the Welcome Board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mark candidates as hired (start date and department), list them on a new Hired page, give the Visual Board editor a second "Welcome board" that shows today's starters, let Settings choose which board the TV shows, and rename Records to Interviews.

**Architecture:** Hiring is extra fields on the existing candidate doc. The Welcome board is a second pair of Firestore layout docs with the same layout shape, plus History entries tagged with `board`. Every board function takes a `board` key (`'candidates'` by default). The editor remounts per board, keyed on `?board=`. The built-in `layout.candidates` box is fed today's starters on the Welcome board.

**Tech Stack:** React 18 + Vite, react-router-dom, Firebase (Firestore/Storage), plain JSX, node `assert` test scripts.

**Spec:** `docs/superpowers/specs/2026-12-07-hired-interns-welcome-board-design.md`

## Global Constraints

- **Don't commit.** The user commits (CLAUDE.md). Every "commit" step below means "leave it uncommitted".
- **"Today"** is Manila's date: `nowKey(date).slice(0, 10)` from `src/lib/candidateVisibility.js`.
- **Board keys** are `'candidates'` and `'welcome'`. Anything else normalises to `'candidates'`.
- **New Firestore docs:** `settings/welcomeLayoutDraft` and `settings/welcomeLayout`. The catch-all rule in `firestore.rules` already covers them, so there are no rule changes.
- **Hire fields** on a candidate: `status: 'Hired'`, `status_before_hire`, `start_date` (`YYYY-MM-DD`), `department` (trimmed, non-empty), and `show_on_welcome` (missing counts as `true`). Undo sets the last four to `null`.
- **Copy:**
  - "Interviews" replaces every user-visible "Records".
  - Board names: "Candidate board" / "Welcome board".
  - Box label on the Welcome board: "Interns box".
  - Empty text: "No new interns today."
  - First-copy heading: "Welcome to the team".
  - Dashboard card: "Starting today", with the note "on the Welcome board".
- **Never save from an unmount cleanup.** StrictMode runs cleanups twice in dev.
- **When a button is renamed,** update `src/pages/AdminHelp.jsx` too.
- **Tests** are node scripts: `node src/lib/<name>.test.js`.

## Review Focus

1. **Saving the Interviews Edit form for a hired person must keep them Hired.** Task 1 `statusOnSave` tests, wired in Task 5.
2. **Edit hire, then Undo hire, must restore the status from before the first hire, not 'Hired'.** Task 1 `hirePatch` test.
3. **A starter appears at 00:00 Manila on their start date and is gone at 00:00 the next day,** whatever the machine's own time zone. Task 1 `welcomeInterns` boundary tests.
4. **A pending draft save must not land on the other board** after the board switch. Task 8 browser check: edit, switch immediately, reload both boards.
5. **Old History entries with no `board` show only under Candidate board, and pruning keeps 10 per board.** Task 2 `historyForBoard` tests.

---

### Task 1: Hiring helpers

**Files:**
- Create: `src/lib/hiring.js`
- Create: `src/lib/hiring.test.js`
- Modify: `src/lib/candidateVisibility.js` (add `welcomeInterns`)
- Modify: `src/lib/candidateVisibility.test.js`

**Interfaces:**
- Produces from `hiring.js`:
  - `HIRED = 'Hired'`
  - `isHired(candidate) -> boolean`
  - `hirePatch(candidate, { startDate, department }) -> object | null`
  - `unhirePatch(candidate) -> object`
  - `statusOnSave(formStatus, liveCandidate) -> string`
  - `departmentSuggestions(rows) -> string[]`
  - `hiredSections(rows, now) -> { today: Candidate[], others: Candidate[] }` (`now` is a nowKey string)
- Produces from `candidateVisibility.js`: `welcomeInterns(rows, now) -> Candidate[]`.

- [ ] **Step 1: Write the failing tests.** In `hiring.test.js` (same header style as `candidateVisibility.test.js`):

```js
// hirePatch: needs a valid date and a non-blank department
assert.equal(hirePatch({ status: 'Completed' }, { startDate: '', department: 'HR' }), null);
assert.equal(hirePatch({ status: 'Completed' }, { startDate: '2026-12-15', department: '  ' }), null);
assert.deepEqual(hirePatch({ status: 'Completed' }, { startDate: '2026-12-15', department: ' HR ' }), {
  status: 'Hired', status_before_hire: 'Completed', start_date: '2026-12-15', department: 'HR', show_on_welcome: true,
});
// editing an existing hire keeps the pre-hire status and the welcome switch
assert.deepEqual(
  hirePatch({ status: 'Hired', status_before_hire: 'Cancelled', show_on_welcome: false }, { startDate: '2026-12-20', department: 'Sales' }),
  { status: 'Hired', status_before_hire: 'Cancelled', start_date: '2026-12-20', department: 'Sales', show_on_welcome: false }
);
// a candidate with no status counts as Scheduled
assert.equal(hirePatch({}, { startDate: '2026-12-15', department: 'HR' }).status_before_hire, 'Scheduled');

// unhirePatch restores the earlier status
assert.deepEqual(unhirePatch({ status: 'Hired', status_before_hire: 'Completed' }), {
  status: 'Completed', status_before_hire: null, start_date: null, department: null, show_on_welcome: null,
});
assert.equal(unhirePatch({ status: 'Hired' }).status, 'Scheduled');

// statusOnSave: the Edit form never changes Hired, and never writes a stale Hired
assert.equal(statusOnSave('Scheduled', { status: 'Hired' }), 'Hired');
assert.equal(statusOnSave('Hired', { status: 'Completed' }), 'Completed');
assert.equal(statusOnSave('Cancelled', { status: 'Scheduled' }), 'Cancelled');

// departmentSuggestions: from hired rows only, trimmed, first spelling wins, sorted
assert.deepEqual(
  departmentSuggestions([
    { status: 'Hired', department: ' Sales' }, { status: 'Hired', department: 'sales' },
    { status: 'Hired', department: 'HR' }, { status: 'Completed', department: 'Ops' }, { status: 'Hired' },
  ]),
  ['HR', 'Sales']
);

// hiredSections: today's starters by name; the rest newest start first, then name
const rows = [
  { id: 'a', name: 'Zed', status: 'Hired', start_date: '2026-12-07' },
  { id: 'b', name: 'Amy', status: 'Hired', start_date: '2026-12-07' },
  { id: 'c', name: 'Cal', status: 'Hired', start_date: '2026-12-01' },
  { id: 'd', name: 'Dee', status: 'Hired', start_date: '2026-12-20' },
  { id: 'e', name: 'Eve', status: 'Completed', start_date: '2026-12-07' },
];
const s = hiredSections(rows, '2026-12-07 09:00');
assert.deepEqual(s.today.map((c) => c.id), ['b', 'a']);
assert.deepEqual(s.others.map((c) => c.id), ['d', 'c']);
```

In `candidateVisibility.test.js` add:

```js
// welcomeInterns: hired, starting today in Manila, not switched off; ignores show_in_visual; by name
const hires = [
  { name: 'Zoe', status: 'Hired', start_date: '2026-09-29', show_in_visual: false },
  { name: 'Ana', status: 'Hired', start_date: '2026-09-29' },
  { name: 'Off', status: 'Hired', start_date: '2026-09-29', show_on_welcome: false },
  { name: 'Old', status: 'Hired', start_date: '2026-09-28' },
  { name: 'Not', status: 'Completed', start_date: '2026-09-29' },
];
assert.deepEqual(welcomeInterns(hires, nowKey(new Date('2026-09-28T16:00:00Z'))).map((c) => c.name), ['Ana', 'Zoe'], 'from midnight Manila');
assert.deepEqual(welcomeInterns(hires, nowKey(new Date('2026-09-28T15:59:00Z'))).map((c) => c.name), ['Old'], 'not before');
assert.deepEqual(welcomeInterns(hires, nowKey(new Date('2026-09-29T16:00:00Z'))), [], 'gone the next day');
```

- [ ] **Step 2: Run the tests to check they fail**

Run: `node src/lib/hiring.test.js; node src/lib/candidateVisibility.test.js`

Expected: both fail. `hiring.js` doesn't exist yet, and `welcomeInterns` isn't exported.

- [ ] **Step 3: Implement.**
- **`hirePatch`:** if the candidate is already hired, keep their `status_before_hire` and `show_on_welcome` (default `true`). Otherwise `status_before_hire` is `candidate.status || 'Scheduled'`.
- **`statusOnSave`:** returns `'Hired'` when `liveCandidate` is hired. Otherwise it returns `formStatus`, unless that is `'Hired'`, in which case it returns `liveCandidate.status`.
- **`welcomeInterns`:** sorts with `a.name.localeCompare(b.name)`.

- [ ] **Step 4: Run the tests to check they pass**

Run: `node src/lib/hiring.test.js && node src/lib/candidateVisibility.test.js`

Expected: no output and exit code 0.

- [ ] **Step 5: Leave it uncommitted.**

---

### Task 2: Board keys and labels

**Files:**
- Create: `src/lib/boards.js` (pure, no Firebase imports)
- Create: `src/lib/boards.test.js`

**Interfaces:**
- Produces:
  - `BOARDS = ['candidates', 'welcome']`
  - `normalizeBoard(value) -> 'candidates' | 'welcome'`
  - `boardFromSearch(search: string) -> board`, which reads `?board=`
  - `historyForBoard(entries, board) -> entries`
  - `welcomeSeed(layout) -> layout`
  - `BOARD_LABELS`: `{ candidates: 'Candidate board', welcome: 'Welcome board' }`
  - `BOX_LABELS`: `{ candidates: 'Candidate Board', welcome: 'Interns box' }`
  - `EMPTY_TEXT`: `{ candidates: 'No final interview applicants currently listed.', welcome: 'No new interns today.' }`
  - `DETAIL_FIELD`: `{ candidates: 'course', welcome: 'department' }`

- [ ] **Step 1: Write the failing tests**

```js
assert.equal(normalizeBoard('welcome'), 'welcome');
assert.equal(normalizeBoard('nope'), 'candidates');
assert.equal(normalizeBoard(undefined), 'candidates');
assert.equal(boardFromSearch('?board=welcome&export=1'), 'welcome');
assert.equal(boardFromSearch(''), 'candidates');

const entries = [{ id: 1 }, { id: 2, board: 'welcome' }, { id: 3, board: 'candidates' }];
assert.deepEqual(historyForBoard(entries, 'candidates').map((e) => e.id), [1, 3]);
assert.deepEqual(historyForBoard(entries, 'welcome').map((e) => e.id), [2]);

const base = { texts: [{ id: 'heading', text: 'Final Interview\nApplicants' }, { id: 'x', text: 'keep' }] };
const seeded = welcomeSeed(base);
assert.equal(seeded.texts[0].text, 'Welcome to the team');
assert.equal(seeded.texts[1].text, 'keep');
assert.equal(base.texts[0].text, 'Final Interview\nApplicants', 'input untouched');
```

- [ ] **Step 2: Run the tests to check they fail**

Run: `node src/lib/boards.test.js`

Expected: FAIL, module not found.

- [ ] **Step 3: Implement `src/lib/boards.js`.**

- [ ] **Step 4: Run the tests to check they pass**

Run: `node src/lib/boards.test.js`

Expected: exit code 0.

- [ ] **Step 5: Leave it uncommitted.**

---

### Task 3: Board-aware storage and the live-board setting

**Files:**
- Modify: `src/lib/firebase/collections.js`
- Modify: `src/lib/boardLayout.js:390-600`
- Modify: `src/lib/boardSettings.js`

**Interfaces:**
- Consumes: `normalizeBoard` and `welcomeSeed` (Task 2).
- Produces. Each `board` argument is last and defaults to `'candidates'`:
  - `loadBoardLayout(board)`
  - `subscribeBoardLayout(listener, board)`
  - `loadDraftLayout(board)`
  - `subscribeDraftLayout(listener, board)`
  - `saveDraftLayout(layout, board)`
  - `saveBoardLayout(layout, board)`
  - `publishBoardLayout(layout, board)`
  - `recordPublish(layout, board)`, which writes `board` on the entry
- Produces: board settings gain `liveBoard` (default `'candidates'`).

- [ ] **Step 1: Add the new docs to `collections.js`.** Add `welcomeLayoutDoc = doc(db, 'settings', 'welcomeLayout')` and `welcomeLayoutDraftDoc = doc(db, 'settings', 'welcomeLayoutDraft')`.
- [ ] **Step 2: Add a lookup in `boardLayout.js`.** Add a private `docsFor(board) -> { published, draft }` and thread `board` through every function listed above.
- [ ] **Step 3: Seed the Welcome board's draft.** For `'welcome'`, `loadDraftLayout` and `subscribeDraftLayout` fall back in this order:
  - the welcome draft;
  - the welcome published layout;
  - `welcomeSeed(await loadBoardLayout('candidates'))`.
- [ ] **Step 4: Store the live-board setting.** In `boardSettings.js`, add `liveBoard: 'candidates'` to `DEFAULT_BOARD_SETTINGS`. Add `liveBoard: normalizeBoard(data?.liveBoard)` to `normalizeBoardSettings`.
- [ ] **Step 5: Run the build to check it passes**

Run: `npm run build`

Expected: the build succeeds. Every existing caller still works through the defaults.

- [ ] **Step 6: Leave it uncommitted.**

---

### Task 4: Rename Records → Interviews

**Files:**
- `src/pages/AdminLayout.jsx:32-33,164-167`
- `src/pages/AdminHelp.jsx`: every "Records"
- `src/pages/AdminSettings.jsx:120`
- `src/components/UploadLinkPanel.jsx:70`
- `src/pages/AdminVisualBoard.jsx:161`: the box hint

Code comments and the routes `/admin/records` and `/admin/history` stay.

- [ ] **Step 1: Replace the user-visible strings.**
- [ ] **Step 2: Check nothing user-visible is left**

Run: `grep -rn "Records" src --include=*.jsx | grep -v "^\s*//\|\*"`

Expected: no user-visible matches. Only comments are left.

- [ ] **Step 3: Leave it uncommitted.**

---

### Task 5: Mark as hired on the Interviews page

**Files:**
- Create: `src/components/HireDialog.jsx`
- Modify: `src/pages/AdminHistory.jsx`:
  - the row actions near line 822;
  - the Edit form status near lines 968 and 1066;
  - `saveEdit` near line 312.
- Modify: `src/lib/candidateStatus.js` (add `Hired: 'candidate-status hired'`)
- Modify: `src/styles/globals.css`: add `.candidate-status.hired` next to `.candidate-status.completed` (line ~3055), using the gold accent.

**Interfaces:**
- Consumes: `hirePatch`, `unhirePatch`, `statusOnSave`, `departmentSuggestions`, `isHired` (Task 1).
- Produces: `<HireDialog candidate suggestions onSave(patch) onUndo() onClose() />`:
  - Start date: `<input type="date">`.
  - Department: a text input with a `<datalist>` of `suggestions`.
  - Save is disabled until `hirePatch` returns non-null.
  - Undo hire shows only when `isHired(candidate)`.
  - Esc closes it, and Tab stays inside the dialog (same pattern as `PhotoReviewDialog`).
  - Hired pages (Task 6) reuse it.

- [ ] **Step 1: Build `HireDialog.jsx`.** Saving writes `firebaseClient.from('candidates').update(patch).eq('id', candidate.id)`. On an error it shows `showToast.error(error.message)`. On success it shows "Marked as hired." / "Hire updated." / "Hire undone."
- [ ] **Step 2: Add the row action.** Each Interviews row gets **Mark as hired**, or **Edit hire** when the candidate is hired. Both open the dialog. The Edit form's Status `<select>` is replaced by the Hired pill while the live candidate is hired.
- [ ] **Step 3: Protect the status in `saveEdit`.** Write `status: statusOnSave(candidate.status, liveRow)`, where `liveRow` is the subscribed candidate with the same id. A save then never overwrites a hire made while the form was open.
- [ ] **Step 4: Check it in the browser** (throwaway admin, see CLAUDE.md "Testing"). Its writes are refused, so for each of these, check that the dialog builds the right patch (log it), the toast appears, and the Edit form shows the pill:
  - Mark as hired;
  - Edit hire;
  - Undo hire.
- [ ] **Step 5: Leave it uncommitted.**

---

### Task 6: The Hired page, sidebar and dashboard card

**Files:**
- Create: `src/pages/AdminHired.jsx`
- Modify: `src/main.jsx`: lazy route `hired` under `/admin`.
- Modify: `src/pages/AdminLayout.jsx`:
  - the sidebar link under Interviews, using the lucide `BadgeCheck` icon;
  - the title `'Hired'` for `/admin/hired`.
- Modify: `src/pages/AdminDashboard.jsx:246-250,391-409`

**Interfaces:**
- Consumes: `hiredSections`, `departmentSuggestions`, `unhirePatch` (Task 1), `HireDialog` (Task 5), `welcomeInterns` (Task 1), `CandidatePhoto`.

- [ ] **Step 1: Build `AdminHired.jsx`.** It uses `subscribeCandidates` and `hiredSections(rows, nowKey())`, and re-renders on a 30 s tick like the dashboard.
  - **"Starting today" section,** when `today` is non-empty.
  - **"All hires" section.**
  - **Each row:** photo, name, course, department, start date (formatted like the Interviews dates), a **Show on Welcome board** checkbox styled `.settings-checkbox` that writes `show_on_welcome` at once, and **Edit hire** / **Undo hire**.
  - **Empty state:** "Nobody hired yet. Mark someone as hired from Interviews."
- [ ] **Step 2: Add the route, sidebar link and title.**
- [ ] **Step 3: Rework the dashboard card.**
  - `newInterns` becomes `welcomeInterns(allCandidates, nowKey()).length`.
  - The card reads "Starting today", with the note "on the Welcome board".
  - The card links to `/admin/hired`.
- [ ] **Step 4: Check it in the browser.** The page renders, the empty state shows, and the sidebar link and header title are right.
- [ ] **Step 5: Leave it uncommitted.**

---

### Task 7: The live board follows the chosen board

**Files:**
- Modify: `src/components/CandidateBoard.jsx`:
  - add the props `detailField = 'course'` and `emptyText = EMPTY_TEXT.candidates`;
  - the card's second line reads `candidate[detailField]`.
- Modify: `src/pages/VisualBoard.jsx:136-300,366-392`
- Modify: `src/lib/exportBoard.js:141`
- Modify: `src/main.jsx`: no change; the preview route reads the param itself.

**Interfaces:**
- Consumes: `boardFromSearch`, `EMPTY_TEXT`, `DETAIL_FIELD` (Task 2); `welcomeInterns` (Task 1); `subscribeBoardLayout(listener, board)` and `subscribeDraftLayout(listener, board)` (Task 3); `boardSettings.liveBoard`.
- Produces: `exportBoard` takes a `board` argument and loads `/admin/visual-board/preview?export=1&board=<board>`.

- [ ] **Step 1: Pick the board in `VisualBoard`.**
  - The board is `usePublished ? boardSettings.liveBoard : boardFromSearch(location.search)`.
  - The layout subscription effect depends on `board`.
  - `candidates` becomes `board === 'welcome' ? welcomeInterns(raw, now) : boardCandidates(raw, boardSettings, now)`.
  - `CandidateBoard` gets `detailField={DETAIL_FIELD[board]}` and `emptyText={EMPTY_TEXT[board]}`.
  - The `hideEmptyCandidates` check applies to both boards.
- [ ] **Step 2: Pass the board to the export.** Thread `board` into `exportBoard`'s iframe URL.
- [ ] **Step 3: Check it in the browser.**
  - `/admin/visual-board/preview?board=welcome` shows the seeded Welcome layout with "No new interns today."
  - `/visual` is unchanged.
- [ ] **Step 4: Leave it uncommitted.**

---

### Task 8: The board switch in the editor

**Files:**
- Modify: `src/pages/AdminVisualBoard.jsx`:
  - the component at line 287;
  - the loads at lines 394 and 427;
  - the history at lines 995-998;
  - publish at line 1095;
  - the canvas `CandidateBoard` at line 1455;
  - the bar near line 1900;
  - the Preview link at line 1939;
  - the panel labels at lines 160, 1353 and 2609.
- Modify: `src/styles/globals.css`: the segmented control and the "Live" tag. Match the BarMenu buttons.

**Interfaces:**
- Consumes: Tasks 2, 3 and 7.

- [ ] **Step 1: Remount the editor per board.**
  - Rename the existing component to `function BoardEditor({ board })`.
  - Add a new default export, `AdminVisualBoard`, which reads `board` with `useSearchParams` + `normalizeBoard` and renders `<BoardEditor key={board} board={board} />`.
  - The remount resets the selection, undo and dialogs.
  - Any pending rAF save still goes to the old board, because `persist` closes over it.
- [ ] **Step 2: Make `BoardEditor` board-aware.**
  - It passes `persist: (l) => saveDraftLayout(l, board)` to `useBoardLayoutEditor`.
  - It calls `loadDraftLayout(board)`, `loadBoardLayout(board)`, `publishBoardLayout(layout, board)` and `recordPublish(layout, board)`.
  - The History list and pruning use `historyForBoard(history, board)`.
  - The Preview link becomes `/admin/visual-board/preview?board=${board}`.
  - Export passes `board`.
  - The canvas feed and `CandidateBoard` props follow Task 7 Step 1.
  - The box labels and hint use `BOX_LABELS[board]`.
- [ ] **Step 3: Add the segmented switch.**
  - `Candidate board | Welcome board` sits at the left of the editor bar and calls `setSearchParams({ board })`.
  - A "Live" tag shows on `boardSettings.liveBoard`'s side.
- [ ] **Step 4: Check it in the browser.**
  - Switch to Welcome: the seeded copy has the heading "Welcome to the team", and the box is labelled "Interns box".
  - Move an element, then switch back at once: the candidate board doesn't have that change.
  - Reload `?board=welcome`: the editor stays on Welcome.
  - History shows only that board's entries.
- [ ] **Step 5: Leave it uncommitted.**

---

### Task 9: The Settings choice and the Help text

**Files:**
- Modify: `src/pages/AdminSettings.jsx` (the Live Board section, line ~69)
- Modify: `src/pages/AdminHelp.jsx`

**Interfaces:**
- Consumes: `saveBoardSettings`, `BOARD_LABELS`.

- [ ] **Step 1: Add the choice to Settings.** Put a "Showing on the TV" radio pair at the top of Live Board: Candidate board / Welcome board. It saves at once, like the other switches, and reverts on a refused write the same way they do.
- [ ] **Step 2: Add the Help section.** Add "Hiring and the Welcome board", covering:
  - Mark as hired on Interviews (start date, department);
  - the Hired page and its Show on Welcome board switch;
  - that starters show only on their start date;
  - the editor's board switch;
  - Settings → Showing on the TV.

  Use the exact labels from Tasks 5-8.
- [ ] **Step 3: Leave it uncommitted.**

---

### Task 10: Final check

- [ ] **Step 1: Run every unit test**

Run: `for f in src/lib/*.test.js; do node "$f" || echo "FAIL $f"; done`

Expected: no `FAIL` lines.

- [ ] **Step 2: Run the build**

Run: `npm run build`

Expected: success.

- [ ] **Step 3: Do a browser smoke check** with a throwaway admin (delete it afterwards):
  - the Interviews rename;
  - the Hire dialog;
  - the Hired page;
  - the editor switch;
  - the Welcome preview;
  - the Settings choice (the write is refused, and the radio reverts).
- [ ] **Step 4: Update CLAUDE.md.** Add a short "Session of 2026-12-07" note covering what was built, the new files, and what the user must try for real: mark someone hired for today, publish Welcome, switch the TV, and check `/visual`.
