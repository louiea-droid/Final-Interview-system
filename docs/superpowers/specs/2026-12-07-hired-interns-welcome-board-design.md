# Hired interns and the Welcome board: design

Date: 2026-12-07. Status: approved by the user; builder-check questions
answered.

## Intent

Interviewees who get hired become interns, and the office wants to welcome
them on the TV on their first day. Today the app has no idea who was hired:
a candidate is just a name, course, photo and interview date, and drops off
the board once their date passes. This adds:

1. a way to mark a candidate **Hired**, with a **start date** and a
   **department**;
2. a **Hired** admin page listing them;
3. a second board, the **Welcome board**, designed in the same Visual Board
   editor and showing whoever **starts today**;
4. a setting that picks which board the TV (`/visual`) shows;
5. renaming the **Records** page to **Interviews**.

## Goals

- Mark someone hired in a couple of clicks from the Interviews page.
- On an intern's start date the Welcome board shows their photo, name and
  department automatically, with nothing typed onto the board.
- The Welcome board is designed with every existing editor tool, and has
  its own draft, Publish and History.
- One board is live at a time, and the admin chooses which.

## Non-goals

- Showing both boards in rotation, or on two different addresses.
- A managed list of departments (free text with suggestions is enough for
  now).
- Intern tracking beyond hiring: attendance, end of internship, evaluations.
- Changing the web address `/admin/records`. Only the label changes.

## Anti-goals (would make this a failure even if it works)

- Publishing or editing one board touching the other board.
- An admin polishing the board that isn't live without knowing it.
- A hired person being copied into a second record, so that a photo fixed in
  one place is still wrong in the other.
- Breaking the existing candidate board, its History or its saved templates.

## Decisions made with the user

- **Approach A:** the Welcome board is a second, separate board (below).
- **Board switch in the editor:** `Candidate board | Welcome board`.
- **Which board is live:** chosen by a setting, one at a time.
- **Hired data:** start date and department.
- **Who shows on the Welcome board:** hires whose start date is **today**
  (Manila time). They appear from midnight and drop off at the next
  midnight. There is nothing to configure.
- **New sidebar page:** "Hired".
- **Rename:** "Records" becomes "Interviews" everywhere it's shown.

## Approaches considered

- **A. A second, separate board (chosen).** The Welcome board gets its own
  draft and published Firestore docs and its own History. The editor works
  on whichever board the switch points at, and the layout shape is the same.
  The built-in candidate box (`layout.candidates`) shows today's starters on
  the Welcome board instead of today's candidates. It touches many call
  sites, since most board code must be told which board, but it invents
  nothing new.
- **B. Both boards in one layout doc.** Rejected. Publish and History would
  cover both boards, so publishing a welcome tweak would push half-finished
  candidate-board edits live. It also changes the stored layout shape that
  old History entries and templates depend on.
- **C. The Welcome board as a template that gets applied and published.**
  Rejected. It overwrites the candidate board every time, and it isn't the
  switch the user asked for.

## Design

### Data: hiring lives on the candidate

No new collection. A hired candidate's own doc in `candidates` gets:

- `status: 'Hired'` (the existing status field; the Interviews Edit form has
  a Status dropdown of Scheduled / Completed / Cancelled, `statuses` in
  `AdminHistory.jsx`);
- `status_before_hire`: the status they had when marked hired;
- `start_date`: `"YYYY-MM-DD"`, a Manila calendar date;
- `department`: a string, trimmed and required;
- `show_on_welcome`: boolean, `true` when marked hired. A missing value
  counts as shown.

Undo hire puts back `status_before_hire` (or `'Scheduled'` if it's missing)
and sets the four hire fields to `null`. *(User's decision: restore the
previous status.)*

`candidates` is publicly readable, so department and start date become
public too. That's fine for a public welcome board.

`getStatusPillClass` gets a `Hired` style.

### Interviews page (renamed from Records)

- **Labels:** every visible "Records" becomes "Interviews": the sidebar, the
  header title for `/admin/records` and `/admin/history`, the Help page, the
  Settings upload-link note, `UploadLinkPanel`'s "waits in the Records inbox",
  and the editor's candidate box hint. Code comments can stay.
- **Routes and file names stay** (`/admin/records`, `AdminHistory.jsx`).
- **Marking someone hired:** each candidate row (and the Edit form) gets a
  **Mark as hired** action. It opens a small dialog:
  - **Start date:** a date input, empty by default.
  - **Department:** a text box with a `<datalist>` of the departments
    already used on hired candidates.
  - **Save** stays disabled until both are filled in.
- **Mark as hired saves straight away** (it doesn't wait for the Edit
  form's Save), and an open Edit form picks up the new status, so its later
  Save can't write the old status back.
- **A hired candidate** stays in the Interviews list, with a Hired pill.
  The row's action becomes **Edit hire**, which opens the same dialog plus
  an **Undo hire** button.
- **No accidental un-hiring.** While someone is hired, the Edit form shows a
  "Hired" pill instead of the Status dropdown, and saving the form never
  changes a Hired status. Edit hire and Undo hire are the only ways out.
  *(User's decision.)*

### Hired page (new)

- **Where:** `/admin/hired`, `src/pages/AdminHired.jsx`. It sits in the
  sidebar right under Interviews, with a lucide icon such as `BadgeCheck`.
- **What it lists:** every candidate with `status === 'Hired'`, sorted by
  start date, newest first. Today's starters are pinned at the top under a
  "Starting today" heading.
- **Each row shows:** photo (via `CandidatePhoto`, so the crop applies),
  name, course, department, start date, a **Show on Welcome board** switch
  (`show_on_welcome`, saved at once), and an action menu: **Edit hire** (the
  same dialog) and **Undo hire**.
- **Empty state:** "Nobody hired yet. Mark someone as hired from
  Interviews."
- **Help page:** a new "Hiring and the Welcome board" section.

### Two boards in storage

| | Candidate board (today) | Welcome board (new) |
|---|---|---|
| Draft | `settings/boardLayoutDraft` | `settings/welcomeLayoutDraft` |
| Published | `settings/boardLayout` | `settings/welcomeLayout` |
| History | `boardLayoutHistory` | same collection, entries carry `board: 'welcome'` |

- **Board keys:** `'candidates'` and `'welcome'`.
- **Functions in `boardLayout.js`:** load/subscribe/save/publish/record/prune
  take a `board` argument, defaulting to `'candidates'` so existing callers
  keep working.
- **Old History entries:** an entry with no `board` field counts as
  `'candidates'`. Pruning keeps the last 10 per board.
- **Templates are shared:** a template saved from either board can be
  applied to either board, since the layout shape is the same.
- **The first time the Welcome board is opened** with no draft and nothing
  published, it starts as a copy of the candidate board's published layout,
  with the headline text changed to "Welcome to the team". After that it's
  independent. *(My call.)*
- **Rules:** the new docs live under `settings/`, which the existing rules
  already cover (anyone can read, admins can write). The builder must check
  this in `firestore.rules`; if a doc-by-doc rule exists, add the two new
  docs, and the user deploys.

### The Welcome board's interns box

- **No new box type:** the Welcome board's built-in box (`layout.candidates`)
  is the interns box. Same placement, size, per-row setting and card look
  controls (width, height, name size, text size).
- **What it's fed:** `welcomeInterns(rows, now)`, a new pure helper in
  `candidateVisibility.js` with tests. It returns candidates with
  `status === 'Hired'`, `start_date === today` in Manila time (using the
  existing `nowKey`), and `show_on_welcome !== false`. It **ignores**
  `show_in_visual`, the candidate board's hide switch, so someone hidden
  after their interview still gets their welcome day. *(User's decision.)*
- **Card contents:** photo, name, and the **department** where the course
  goes. `CandidateBoard` takes the second line as a prop or field, so the
  course line logic (2-line cap, "...") applies to department unchanged.
- **Order:** by name, A to Z (`localeCompare`). `sort_order` only means
  something within one interview date. Drag-to-reorder on the Hired page is
  a possible later addition. *(User's decision.)*
- **Nobody starting today:** the same rule as the candidate box. If "Hide
  the candidate box when nobody is listed" is on, it hides; otherwise it
  shows an empty message, "No new interns today", instead of "No final
  interview applicants". *(My call: one switch for both boards.)*
- **The "Hide candidates after their interview date" settings** don't apply
  to the Welcome board.
- **Editor panel:** on the Welcome board, the Candidate Board panel is
  titled "Interns box" and its hint says what it shows. Board-level panels
  that mention candidates are relabelled the same way.
- **Everything else** on a layout (texts, clocks, photos, video, the
  announcement strip, icons, guides, export PNG) works the same on both
  boards.

### Which board is live

- **The setting:** `settings/board` gets `liveBoard: 'candidates' | 'welcome'`,
  defaulting to `'candidates'`, and `normalizeBoardSettings` keeps only
  those two values.
- **In Settings > Live Board:** a two-option choice, "Showing on the TV:
  Candidate board / Welcome board". Like the other switches there, it takes
  effect at once with no Save button.
- **`/visual`** already follows `subscribeBoardSettings`. It subscribes to
  the published doc of the live board and switches layout and data source
  when the setting changes, with no reload.
- **Previews:** the draft preview (`/admin/visual-board/preview`) and the
  dashboard preview follow the board they're previewing. The dashboard shows
  the live one. The draft preview and the Export PNG iframe take
  `?board=welcome`.

### Editor

- **The board switch:** a segmented `Candidate board | Welcome board`
  control at the left of the editor bar. The live board's side carries a
  small "Live" tag.
- **Switching boards:**
  - **Before it switches,** the current draft's pending save is flushed.
    Drafts autosave already, so nothing is lost. Never save from an unmount
    cleanup (StrictMode runs cleanups twice in dev).
  - **When it switches,** the selection, undo history and History dialog
    reset, and the canvas loads the other board's draft.
- **Remembering the board:** the chosen board is kept in the URL as
  `?board=welcome`, so a reload stays on the same board.
- **Publish, the unpublished-changes dot, History, Reset** all act on the
  current board only.

### Dashboard

- **The "New Interns" card** becomes **"Starting today"**: the number of
  hires whose start date is today. Its note reads "on the Welcome board".
  Clicking it opens the Hired page.

## Testing

- **Unit tests (node scripts, like the existing ones):**
  - `welcomeInterns`;
  - normalising `liveBoard`;
  - a `board`-aware History prune;
  - the datalist's department list (unique, trimmed, sorted).
- **One browser smoke check** with the throwaway admin account:
  - mark hired, then undo;
  - the Hired page;
  - switch boards in the editor;
  - the Welcome board's draft preview shows a starter;
  - the Settings live switch.
- **Saves are refused** for the throwaway account, so the user does one
  real end-to-end try: mark someone hired for today, publish the Welcome
  board, switch the TV, and check `/visual`.

## Left to the builder

- How `board` is threaded through `useBoardLayoutEditor` and
  `AdminVisualBoard`: a prop, a context, or a hook argument.
- The exact dialog layout and styling, matching the existing Records forms.
- Whether the Hired page shares row components with the Interviews list.
