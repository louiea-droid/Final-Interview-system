# Bulletin Board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A third TV board, "Bulletin board", plus a "Bulletin box" element
for any board. The box cycles birthdays (from a new Staff list), new hires,
company news and event photo albums. The TV can take turns between boards.

**Architecture:**
- **Pure rules** live in two new libs, each with a node test:
  - `src/lib/staff.js`: CSV import, birthdays, the hire to staff link;
  - `src/lib/bulletin.js`: which items a box shows, the box normaliser, and
    whether a board has anything to show.
- **The new element kind** `bulletin` (list `layout.bulletins`) is wired
  through the editor the same way `shape` is.
- **The third board** follows the Welcome board's pattern exactly: its own
  draft and published docs, and `board` on History entries.
- **New Firestore collections** `staff` and `albums` go through the existing
  `firebaseClient` table layer.

**Tech Stack:** React 18 + Vite, Firebase (Firestore, Storage), plain JSX,
node `assert` tests (`node src/lib/x.test.js`).

**Spec:** `docs/superpowers/specs/2026-12-18-bulletin-board-design.md`.
Read it first, especially "Calls made after the builder check": those
override anything earlier in the spec.

## Global Constraints

- **Do not commit.** The user commits (CLAUDE.md). Each task ends with
  "leave uncommitted".
- **No new npm dependencies.** CSV is parsed by hand; Excel saves CSV.
- **No change to `firestore.rules` or `storage.rules`.** New Storage folders
  are `staff/`, `news/` and `albums/`, images only, under 10 MB.
- **Dates:**
  - all date logic uses Manila time through `nowKey()` (`"YYYY-MM-DD
    HH:MM"`) and `addDays(key, n)` in `src/lib/candidateVisibility.js`;
  - day keys are `"YYYY-MM-DD"`;
  - birthdays are stored as `"MM-DD"`, with no year.
- **Board ids:** `'candidates' | 'welcome' | 'bulletin'`. The label is
  "Bulletin board".
- **Board docs:** `settings/bulletinLayoutDraft` and
  `settings/bulletinLayout`.
- **Box defaults:** `seconds: 8` (clamped 3–60). `shows` defaults to all four
  `true`.
- **Caps per box cycle:** 6 news items, 8 photos per album, 10 hires.
- **The new hires window:** `start_date` from `addDays(today, -6)` to today,
  inclusive.
- **News placement:**
  - `show_in` is `'strip' | 'bulletin' | 'both'`;
  - a missing value means `'strip'`;
  - new posts default to `'both'`;
  - the headline is at most 60 chars.
- **Rotation:** the default steps are `[{ board: 'candidates', seconds: 60 },
  { board: 'bulletin', seconds: 30 }]`, and `enabled` defaults to `false`.
- **The welcome switch label** changes from "Show on Welcome board" to "Show
  on Welcome & Bulletin boards" everywhere, including AdminHelp.
- **Popups:** never portal them to `document.body` (CLAUDE.md). Use a native
  `<dialog>` rendered in place.
- **Effects:** never save or close from an unmount cleanup (StrictMode).
- **Help text:** when adding or renaming a button, update the text in
  `src/pages/AdminHelp.jsx`.
- **Browser checks:**
  - use the throwaway Firebase account described in CLAUDE.md, and delete it
    afterwards;
  - writes are refused for it, so check the UI and the refusal path;
  - never click Publish.

## Review Focus

1. **A CSV exported from Excel:**
   - a BOM, CRLF line endings, quoted names with commas ("Cruz, Ben");
   - a header like "Full Name, Dept, Date of Birth";
   - blank trailing lines.

   Each must import cleanly; only a truly unreadable birthday is listed as an
   error. Test in Task 1.
2. **Weekend and leap-day birthdays:**
   - a Friday must show Saturday's and Sunday's birthdays, labelled;
   - in a non-leap year, a 29 Feb birthday shows on 28 Feb, including when
     the 28th is the Sunday a Friday covers.

   Test in Task 4.
3. **Old announcements** (no `show_in`) must stay out of bulletin boxes and
   stay in the strip. Test in Task 4 (`showsInBulletin`, `showsInStrip`).
4. **Bulletin data in older layouts:**
   - a layout saved before this work has no `bulletins` and must load with
     `[]`;
   - a garbage `shows` or `seconds` must normalise, not crash.

   Test in Task 4 (`normalizeBulletins`).
5. **TV rotation with every board empty,** or with only one ticked board, must
   not flicker or spin: stay on the first ticked board. Test in Task 11
   (`nextRotationBoard`).

---

### Task 1: Staff rules (pure)

**Files:**
- Create: `src/lib/staff.js`
- Test: `src/lib/staff.test.js`

**Interfaces:**
- Produces:
  - `parseBirthday(text: string) -> 'MM-DD' | null`
  - `nameKey(name: string) -> string`
  - `parseStaffCsv(text: string) -> { rows: {name, department, birthday}[], errors: {line: number, reason: string}[] }`
  - `planImport(existing: StaffDoc[], rows) -> { creates: object[], updates: {id, patch}[] }`
  - `staffFromHire(candidate, patch) -> object`
  - `hiresToBackfill(candidates, staff) -> Candidate[]`
- `StaffDoc` is `{ id, name, department, birthday, photo_url, photo_crop,
  active, candidate_id?, auto?, created_at }`.

- [ ] **Step 1: Write the failing test** `src/lib/staff.test.js` (header comment `// Run with: node src/lib/staff.test.js`). Its assertions:

```js
assert.equal(parseBirthday('03-05'), '03-05');
assert.equal(parseBirthday('3-5'), '03-05');
assert.equal(parseBirthday('1990-03-05'), '03-05');
assert.equal(parseBirthday('3/5/1990'), '03-05');   // M/D/YYYY (US, as Excel exports)
assert.equal(parseBirthday('3/5'), '03-05');
assert.equal(parseBirthday('Mar 5'), '03-05');
assert.equal(parseBirthday('March 5, 1990'), '03-05');
assert.equal(parseBirthday('5 March'), '03-05');
assert.equal(parseBirthday('02-29'), '02-29');
assert.equal(parseBirthday('02-30'), null);
assert.equal(parseBirthday('13-01'), null);
assert.equal(parseBirthday(''), null);
assert.equal(parseBirthday('soon'), null);

assert.equal(nameKey('  Ana   REYES '), 'ana reyes');

const csv = '\uFEFFFull Name,Dept,Date of Birth\r\n"Cruz, Ben",Finance,3/5/1990\r\nAna Reyes,Marketing,\r\nBad Date,HR,someday\r\n\r\n';
const parsed = parseStaffCsv(csv);
assert.deepEqual(parsed.rows, [
  { name: 'Cruz, Ben', department: 'Finance', birthday: '03-05' },
  { name: 'Ana Reyes', department: 'Marketing', birthday: null },
]);
assert.deepEqual(parsed.errors, [{ line: 4, reason: 'Birthday "someday" not understood' }]);
assert.deepEqual(parseStaffCsv('foo,bar\n1,2').errors, [{ line: 1, reason: 'No "name" column' }]);

const existing = [{ id: 's1', name: 'Ana Reyes', department: 'Marketing', birthday: null }];
assert.deepEqual(planImport(existing, [
  { name: 'ana  reyes', department: 'Marketing', birthday: '07-01' },
  { name: 'Ben Cruz', department: 'Finance', birthday: null },
]), {
  creates: [{ name: 'Ben Cruz', department: 'Finance', birthday: null, active: true }],
  updates: [{ id: 's1', patch: { birthday: '07-01' } }],
});
// empty cells never wipe stored values; identical rows produce no update
assert.deepEqual(planImport(existing, [{ name: 'Ana Reyes', department: '', birthday: null }]), { creates: [], updates: [] });

const cand = { id: 'c1', name: 'Ben Cruz', photo_url: 'u', photo_crop: { x: 0, y: 0, width: 100, height: 100 } };
assert.deepEqual(staffFromHire(cand, { department: 'Finance' }), {
  name: 'Ben Cruz', department: 'Finance', photo_url: 'u', photo_crop: cand.photo_crop,
  candidate_id: 'c1', auto: true, active: true, birthday: null,
});
assert.deepEqual(
  hiresToBackfill([{ id: 'c1', status: 'Hired' }, { id: 'c2', status: 'Hired' }, { id: 'c3', status: 'Scheduled' }], [{ candidate_id: 'c1' }]).map((c) => c.id),
  ['c2']
);
```

- [ ] **Step 2: Run** `node src/lib/staff.test.js`. Expected: it fails, because the module isn't found.
- [ ] **Step 3: Implement `src/lib/staff.js`.**
  - Pure, with no Firebase imports.
  - **CSV parsing:**
    - strip the BOM;
    - split on `\r?\n` with quote-aware field parsing (`""` is an escaped
      quote);
    - skip blank lines.
  - **Line numbers** count file lines starting at 1, with the header as line 1.
  - **Header matching** is case-insensitive:
    - name: `name | full name | employee`;
    - department: `department | dept | team`;
    - birthday: `birthday | birth date | date of birth | dob`.
  - **Month names:** use the 3-letter prefix of English month names.
  - **Day check:** a day is valid if it is at most the month's maximum, with
    February allowing 29.
  - **`staffFromHire`** uses `patch.department ?? candidate.department`.
  - **`hiresToBackfill`** returns hired candidates with no staff doc whose
    `candidate_id` matches.
- [ ] **Step 4: Run** `node src/lib/staff.test.js`. Expected: no output, exit 0.
- [ ] **Step 5:** leave uncommitted.

### Task 2: The Staff page

**Files:**
- Modify: `src/lib/firebaseBackend.js` (`COLLECTIONS`, and add
  `subscribeStaff`)
- Create: `src/pages/AdminStaff.jsx`
- Create: `src/components/StaffImportDialog.jsx`
- Modify:
  - `src/main.jsx` (route `staff`);
  - `src/pages/AdminLayout.jsx` (sidebar link "Staff" after "Hired");
  - `src/styles/globals.css`;
  - `src/pages/AdminHelp.jsx`.

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `subscribeStaff(listener) -> unsubscribe`, which gives rows with `id`;
  - `subscribeAlbums(listener)`, added now for Task 10;
  - `COLLECTIONS` includes `'staff'` and `'albums'`.

- [ ] **Step 1:** In `firebaseBackend.js`, add `'staff'` and `'albums'` to `COLLECTIONS`, plus `subscribeStaff` and `subscribeAlbums`, each one line through `subscribeTable`.
- [ ] **Step 2: Build `AdminStaff.jsx`** at `/admin/staff`, styled like `AdminHired.jsx`.
  - **The list:** a search box, and filter chips "All / No birthday yet /
    Archived".
  - **Each row:** a `CandidatePhoto` thumbnail, the name, a department tag
    (via `useDepartments`), the birthday shown as "Mar 5" or "—", and an
    Archived pill.
  - **Add / Edit:** a native `<dialog>` with:
    - Name (required);
    - Department: a select from `useDepartments` plus "None";
    - Birthday: a month select plus a day select, stored as `MM-DD` or null;
    - a photo upload through the existing candidate upload helper, to Storage
      `staff/`, with crop through `PhotoCropModal`, saving `photo_crop`;
    - Archived (sets `active: false`).
  - **Delete:** use the Interviews pattern, a toast with Undo through
    `restoreRows('staff', rows)`.
  - **Writes** go through `firebaseClient.from('staff').insert/update/delete`.
    Add `created_at: new Date().toISOString()` on insert.
  - **Empty state:** "No staff yet. Import a spreadsheet or add someone."
  - **Loading:** use `SkeletonRows` while loading.
- [ ] **Step 3: Build `StaffImportDialog.jsx`.**
  - **Input:** a file input (`.csv`) read with `file.text()`, then
    `parseStaffCsv`, then `planImport(staff, rows)`.
  - **Preview:** shows "N new · N updated", the error lines with their
    reasons, and an Import button.
  - **Import:** inserts the creates (`created_at` and `photo_url: null`
    added), then applies the updates.
  - **Result:** a toast with the counts; on a refusal, an error toast that
    leaves the dialog open.
  - **Help line:** "Save your spreadsheet as CSV. Columns: name, department,
    birthday."
- [ ] **Step 4: Add an "Add hired people to Staff" button** on the Staff
  page.
  - It is shown only when `hiresToBackfill(candidates, staff).length > 0`.
  - It inserts `staffFromHire(c, {})` for each one.
  - It needs a `subscribeCandidates` subscription on this page.
- [ ] **Step 5: Add the route and sidebar link.** Use a cake or users icon,
  the same style as the others.
- [ ] **Step 6: Add a Help section "Staff list"** to `AdminHelp.jsx`. It
  covers: Add, Import spreadsheet, Add hired people to Staff, Archived, and
  that birthdays show on the Bulletin board.
- [ ] **Step 7: Browser check** (throwaway account):
  - the page loads, the filters work, and the Add dialog opens and closes
    with Esc;
  - importing a sample CSV shows the right preview;
  - Save shows the refusal toast.
- [ ] **Step 8:** leave uncommitted.

### Task 3: Hiring writes the Staff entry

**Files:**
- Modify: `src/components/HireDialog.jsx`, `src/pages/AdminHired.jsx`,
  `src/pages/AdminHelp.jsx`

**Interfaces:**
- Consumes: `staffFromHire` and `subscribeStaff` (Tasks 1–2).

- [ ] **Step 1: After a hire's candidate update succeeds,** HireDialog
  upserts the staff entry.
  - Find a staff doc with `candidate_id === item.id`, through a one-shot
    `firebaseClient.from('staff').select().eq('candidate_id', id)`.
  - If there is none, insert `{ ...staffFromHire(item, patch), created_at }`.
  - Otherwise, update `{ name, department, photo_url, photo_crop }` from the
    hire.
  - This applies to both single and bulk hires.
  - A staff write failure shows `showToast.error("Hired, but the Staff list
    couldn't be updated: …")` and does not undo the hire.
- [ ] **Step 2: Undo hire** (the `unhirePatch` path) deletes the linked staff
  doc only if `auto === true && !birthday`.
- [ ] **Step 3: Relabel the switch** to "Show on Welcome & Bulletin boards"
  in AdminHired.jsx and AdminHelp.jsx (line 80).
- [ ] **Step 4: Browser check:**
  - Mark as hired shows the hire refusal toast (it is the first write, so
    the staff write is never reached);
  - the relabelled switch is visible.
- [ ] **Step 5:** leave uncommitted.

### Task 4: Bulletin rules (pure)

**Files:**
- Create: `src/lib/bulletin.js`
- Test: `src/lib/bulletin.test.js`

**Interfaces:**
- Consumes: `addDays` from `candidateVisibility.js`; `isShownOnBoard` from
  `announcementVisibility.js`; `normalizeFill` and `solidFill` from
  `fill.js`; `normalizeStroke` from `shapeStyle.js`; `normalizeOpacity` from
  `opacity.js`; `cleanLayerName` from `layerNames.js`. Check that each
  imports no Firebase; if one does, inline the small piece needed.
- Produces:
  - `BULLETIN_KINDS = ['birthdays', 'hires', 'news', 'photos']`
  - `showsInStrip(a) -> bool`, `showsInBulletin(a) -> bool`
  - `birthdaysOn(staff, dayKey) -> { person, label: null | 'Saturday' | 'Sunday' }[]`
  - `recentHires(candidates, dayKey) -> Candidate[]`
  - `bulletinNews(announcements) -> Announcement[]`
  - `liveAlbums(albums, dayKey) -> Album[]`
  - `bulletinItems(shows, data, now) -> Item[]`
    - `data = { staff, candidates, announcements, albums }`;
    - `now` is `"YYYY-MM-DD HH:MM"`.
  - `Item` is one of:
    - `{ type: 'birthday', id, person, label }`
    - `{ type: 'hire', id, person }`
    - `{ type: 'news', id, headline, message, photo_url, photo_crop }`
    - `{ type: 'photo', id, title, url }`
  - The ids are `birthday-<staffId>`, `hire-<candId>`, `news-<annId>` and
    `photo-<albumId>-<index>`.
  - `sampleItems(shows) -> Item[]` gives 1 sample per ticked kind, with ids
    `sample-<kind>` and names like "Ana Reyes".
  - `normalizeBulletins(list) -> Bulletin[]`
  - `DEFAULT_BULLETIN_FILL`, a plum `solidFill('#2a1531')`.

- [ ] **Step 1: Write the failing test.** Its assertions:

```js
// strip / bulletin placement; missing = strip
assert.equal(showsInStrip({}), true);            assert.equal(showsInBulletin({}), false);
assert.equal(showsInStrip({ show_in: 'bulletin' }), false);
assert.equal(showsInBulletin({ show_in: 'both' }), true);

const staff = [
  { id: 'a', name: 'Ana', birthday: '12-18', active: true },
  { id: 'b', name: 'Ben', birthday: '12-19' },          // Saturday
  { id: 'c', name: 'Cy', birthday: '12-20' },           // Sunday
  { id: 'd', name: 'Di', birthday: '12-18', active: false },
  { id: 'e', name: 'Ed', birthday: null },
  { id: 'f', name: 'Fe', birthday: '02-29' },
];
// 2026-12-18 is a Friday
assert.deepEqual(birthdaysOn(staff, '2026-12-18').map((x) => [x.person.id, x.label]),
  [['a', null], ['b', 'Saturday'], ['c', 'Sunday']]);
assert.deepEqual(birthdaysOn(staff, '2026-12-19').map((x) => x.person.id), ['b']); // Saturday still shows its own
assert.deepEqual(birthdaysOn(staff, '2027-02-28').map((x) => x.person.id), ['f']); // non-leap, Sunday
assert.deepEqual(birthdaysOn(staff, '2027-02-26').map((x) => [x.person.id, x.label]), [['f', 'Sunday']]); // Friday covers Sun 28th
assert.deepEqual(birthdaysOn(staff, '2028-02-28').map((x) => x.person.id), []);  // leap year: waits for the 29th

const hires = [
  { id: 'h1', status: 'Hired', start_date: '2026-12-18', name: 'Zed' },
  { id: 'h2', status: 'Hired', start_date: '2026-12-12', name: 'Amy' },     // 6 days ago: in
  { id: 'h3', status: 'Hired', start_date: '2026-12-11', name: 'Old' },     // 7 days ago: out
  { id: 'h4', status: 'Hired', start_date: '2026-12-19', name: 'Future' },  // out
  { id: 'h5', status: 'Hired', start_date: '2026-12-18', name: 'Off', show_on_welcome: false },
];
assert.deepEqual(recentHires(hires, '2026-12-18').map((c) => c.id), ['h1', 'h2']); // newest start first, then name

assert.deepEqual(liveAlbums([
  { id: 'x', photos: [{ url: 'p' }], show_until: '2026-12-18' },
  { id: 'y', photos: [{ url: 'p' }], show_until: '2026-12-17' },
  { id: 'z', photos: [], show_until: null },
  { id: 'w', photos: [{ url: 'p' }], active: false },
], '2026-12-18').map((a) => a.id), ['x']);

const items = bulletinItems(
  { birthdays: true, hires: false, news: true, photos: true },
  { staff, candidates: hires, announcements: [{ id: 'n1', message: 'Hi', show_in: 'both', created_at: '2026-12-01' }, { id: 'n2', message: 'Strip only' }],
    albums: [{ id: 'al', title: 'Party', photos: Array.from({ length: 10 }, (_, i) => ({ url: `u${i}` })), created_at: '2026-12-02' }] },
  '2026-12-18 09:00'
);
assert.deepEqual(items.map((i) => i.id).slice(0, 4), ['birthday-a', 'birthday-b', 'birthday-c', 'news-n1']);
assert.equal(items.filter((i) => i.type === 'photo').length, 8);   // cap 8 per album
assert.equal(items.at(-1).title, 'Party');

// normaliser
assert.deepEqual(normalizeBulletins(undefined), []);
const [b] = normalizeBulletins([{ id: 'b1', x: 50, y: 50, width: 40, height: 60, shows: 'junk', seconds: 999 }]);
assert.deepEqual(b.shows, { birthdays: true, hires: true, news: true, photos: true });
assert.equal(b.seconds, 60);
assert.equal(normalizeBulletins([{ x: 1 }]).length, 0); // no id: dropped
```

- [ ] **Step 2: Run** `node src/lib/bulletin.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement `bulletin.js`.**
  - **Weekdays:** use `new Date(dayKey + 'T12:00:00Z').getUTCDay()`, which
    gives the weekday of a Manila day key safely.
  - **`birthdaysOn`:**
    - it collects the days to check: today, plus Saturday and Sunday when
      today is Friday;
    - for each day, the matching `MM-DD`s are that day's, plus `'02-29'`
      when the day is `02-28` in a non-leap year;
    - people are ordered by day, then by name.
  - **`bulletinNews`:** `isShownOnBoard(a) && showsInBulletin(a)`, sorted by
    `created_at` descending, capped at 6.
  - **`recentHires`:** capped at 10.
  - **Items:** news items use `headline ?? ''`.
  - **`normalizeBulletins`:**
    - entries need `id`;
    - `x`, `y`, `width` and `height` are clamped 0–100;
    - `width` and `height` have a minimum of 5;
    - it keeps `rotation`, `opacity`, `visible`, `locked`, `groupId` and
      `name` the way `normalizeCards` in boardLayout.js does;
    - `shows` sets each key to `raw?.[k] !== false`, falling back to all
      true when it isn't an object;
    - `seconds` is clamped 3–60, with a default of 8;
    - `fill` is `normalizeFill(raw.fill, DEFAULT_BULLETIN_FILL)`;
    - `stroke` is `normalizeStroke(raw.stroke, { color: '#c9a03c', width: 1,
      style: 'solid' })`.
- [ ] **Step 4: Run** `node src/lib/bulletin.test.js`. Expected: exit 0.
- [ ] **Step 5:** leave uncommitted.

### Task 5: The Bulletin box component and layout field

**Files:**
- Modify: `src/lib/boardLayout.js`. Add
  `layout.bulletins = normalizeBulletins(parsed.bulletins)` in
  `normalizeLayout`, and `bulletins: []` in `DEFAULT_LAYOUT`. Include
  `bulletins` wherever `layerOrder` and `selectable` lists are built
  (line ~228 lists `shapes`; add `bulletins` the same way with `kind:
  'bulletin'`).
- Create: `src/components/BulletinBox.jsx`
- Modify: `src/styles/globals.css` (`.bulletin-*`)

**Interfaces:**
- Consumes: Task 4.
- Produces: `<BulletinBox box={Bulletin} items={Item[]} sample={bool}
  departments={list} />`.
  - It fills its parent.
  - It cycles `items` every `box.seconds`.
  - It returns `null` when `items` is empty and `sample` is false.

- [ ] **Step 1: Render one item at a time,** cross-fading over 400 ms.
  - **Birthday:** a round photo (`CandidatePhoto`), a large name, a
    department tag, and "Happy birthday!". When a label is set, it shows
    "🎂 Saturday".
  - **Hire:** the same layout, with "Welcome to the team".
  - **News with a photo:** the photo fills the box, with the headline and
    message on a dark band at the bottom.
  - **News without a photo:** a large headline (Playfair, gold) with the
    message under it. With no headline, the message is large.
  - **Photo:** `object-fit: cover`, centred, with the album title as a caption
    band.
  - **Text sizes** are in `cqh` against the board, like
    `CandidateBoard.jsx`'s text. Don't make the box a size container
    (CLAUDE.md). Scale them by the box height, so a small box stays legible.
  - **Frame:** `fillBoxCss(box.fill)` plus `strokeCss(box.stroke)`.
  - **Samples:** when `sample` is true, show a small "Sample" badge, like the
    Welcome editor's sample-cards badge.
- [ ] **Step 2: Keep the cycle position across board turns.**
  - Store a module-level `const positions = new Map()`, keyed by `box.id`,
    holding `{ itemId, startedAt }`.
  - On mount, resume at `itemId` if it is still in `items`, else at 0.
  - A photo item counts as one item (photos are already expanded).
- [ ] **Step 3: Run all lib tests** (the command is under Task 12). Expected:
  all pass. The `boardLayout` normaliser has no node test (it imports
  Firebase); `normalizeBulletins` is covered by Task 4.
- [ ] **Step 4:** leave uncommitted.

### Task 6: The Bulletin box in the editor

**Files:**
- Modify:
  - `src/lib/useBoardLayoutEditor.js`: `LIST_BY_KIND.bulletin =
    'bulletins'`; the element list at line ~111; size limits at ~437 (same
    as `shape`); an `addBulletin()` that appends `{ id, x: 50, y: 50, width:
    30, height: 40 }` through `normalizeBulletins` and `appendLayer`; and
    `updateBulletin(id, patch)`.
  - `src/pages/AdminVisualBoard.jsx`: `DELETABLE_KINDS`, the layer row switch
    near line 218, canvas rendering (copy the `shape` branch near line 1841:
    pointer-down, context menu, `SelectionHandles` with resize and rotate),
    and an Elements tab button "Bulletin box".
  - `src/lib/layerNames.js`: the automatic name "Bulletin box", or "Birthdays"
    / "New hires" / "News" / "Photos" when exactly one kind is ticked.
  - `src/lib/layerThumbs.js`: a thumbnail made from the box fill colour.
  - `src/lib/propertySections.js`: sections for kind `bulletin`.
  - `src/lib/*.test.js` for those three libs, extended.

**Interfaces:**
- Consumes: Tasks 4–5.
- Produces: the editor's data for boxes.
  - AdminVisualBoard subscribes to `subscribeStaff`, `subscribeAlbums` and
    the announcements it already loads.
  - It computes `bulletinItems(box.shows, data, previewNow)`, where
    `previewNow` is the existing View > Preview a date value, or
    `nowKey()`.
  - It falls back to `sampleItems(box.shows)` with `sample` set when the
    result is empty.

- [ ] **Step 1: Extend the lib tests first:**
  - `layerNames.test.js`: a box ticking only birthdays is named
    "Birthdays";
  - `layerThumbs.test.js`: the bulletin thumbnail is the fill colour;
  - `propertySections.test.js`: `bulletin` has the sections "Shows",
    "Timing" and "Style".
- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement the libs.**
  **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Wire the editor as listed under Files.**
  - **The panel** uses `PropertySection`s:
    - "Shows": four `.settings-checkbox` checkboxes, labelled Birthdays,
      New hires, Company news, Event photos;
    - "Timing": "Seconds per item", a `NumberField` from 3 to 60;
    - "Style": `FillEditor` and `BorderControls`, as for shapes.
  - **Every change is an undo step** (`updateBulletin`).
  - **Copy/paste across boards** already works for list kinds. Check that
    a `bulletin` pastes onto all boards.
- [ ] **Step 6: Browser check:**
  - add a box, then move, resize, rotate, untick kinds and change the
    seconds;
  - undo and redo work;
  - the box shows samples when there's no data;
  - Preview a date with Tomorrow changes the birthdays shown.
- [ ] **Step 7:** leave uncommitted.

### Task 7: The Bulletin box on the TV

**Files:**
- Modify: `src/pages/VisualBoard.jsx`

**Interfaces:**
- Consumes: Tasks 4–5. `/visual` subscribes to staff and albums only when
  the current layout has at least one visible bulletin.

- [ ] **Step 1: Render each visible `layout.bulletins` entry** in layer
  order.
  - Use the same position and rotation wrapper as shapes (near line 540).
  - Pass `items = bulletinItems(box.shows, data, nowKey())`, recomputed every
    60 s on the existing `announcementsNow` timer (raise it to 60 s if that's
    simpler, or keep 30 s).
  - Pass `sample = false`, so an empty box renders nothing.
- [ ] **Step 2: Filter the announcement strip** with `showsInStrip` as well
  as `isShownOnBoard` (line ~280). Do the same wherever the strip's message
  list is computed for the editor canvas in AdminVisualBoard and for the
  Announcements page preview.
- [ ] **Step 3: Browser check.** On `/admin/visual-board/preview` with a box
  in the draft, the box renders real data, or nothing when it's empty.
- [ ] **Step 4:** leave uncommitted.

### Task 8: The third board

**Files:**
- Modify:
  - `src/lib/boards.js`: add `'bulletin'` to `BOARDS`, `BOARD_LABELS`,
    `BOX_LABELS` (`'—'`), `EMPTY_TEXT` (`''`) and `DETAIL_FIELD`
    (`'department'`); add `bulletinSeed(layout)`.
  - `src/lib/boards.test.js`.
  - `src/lib/firebase/collections.js`: `bulletinLayoutDoc`,
    `bulletinLayoutDraftDoc`.
  - `src/lib/boardLayout.js`: `docsFor`, and `unpublishedFallback` (bulletin
    gives `bulletinSeed(await loadBoardLayout('candidates'))`).
  - `src/pages/AdminVisualBoard.jsx`: the board switch lists three boards,
    and on `board === 'bulletin'` the canvas, Layers and `selectableElements`
    skip the `candidates` and `card` kinds.
  - `src/pages/VisualBoard.jsx`: on `board === 'bulletin'`, don't render the
    candidates box or slots.
  - `src/components/BoardStatusPanel.jsx`: loop over `BOARDS`, and check it
    handles 3.
  - `src/pages/AdminDashboard.jsx`: replace the `otherBoard` button (line
    ~323) with a `BarMenu` "Switch the TV" listing the boards that aren't
    live.
  - `src/lib/candidateCard.js` `scrollsCards` and the card slots code: check
    that `board === 'bulletin'` is harmless, and treat it as Welcome-like
    off.
  - `src/pages/AdminHelp.jsx`.

**Interfaces:**
- Produces: `bulletinSeed(layout) -> layout` with:
  - the heading text set to `'Bulletin board'`;
  - `candidates.visible = false` and `announcements.visible = false`;
  - `bulletins` set to three boxes (ids `bulletin-feature`,
    `bulletin-birthdays`, `bulletin-hires`), with centre-point percentages:
    - feature `{ x: 35, y: 58, width: 62, height: 66, shows: { news: true,
      photos: true, birthdays: false, hires: false } }`;
    - birthdays `{ x: 83, y: 41, width: 28, height: 32, shows: only birthdays
      }`;
    - hires `{ x: 83, y: 76, width: 28, height: 32, shows: only hires }`;
  - each box passed through `normalizeBulletins`, and added to `layerOrder`.

- [ ] **Step 1: Extend `boards.test.js`:**
  - `BOARDS` has length 3;
  - `normalizeBoard('bulletin') === 'bulletin'`;
  - `bulletinSeed(DEFAULT_LAYOUT_LIKE)` has 3 bulletins, a hidden candidates
    box, and the heading 'Bulletin board'.
  - `boards.test.js` already builds a layout fixture; reuse it.
- [ ] **Step 2: Run it.** Expected: FAIL. **Step 3: Implement.** **Step 4:
  Run it.** Expected: PASS.
- [ ] **Step 5: Wire the files listed above.**
  - Search for `'welcome'` and `BOARDS.find` across `src/`, and handle each
    hit for three boards.
  - History already groups by `board`.
- [ ] **Step 6: Browser check:**
  - open `?board=bulletin`: the seeded layout shows 3 boxes with samples;
  - switching between all three boards works;
  - Settings shows three board cards;
  - the Dashboard menu lists the two boards that aren't live;
  - Export PNG of the bulletin draft works (Storage photos missing without
    CORS is known).
- [ ] **Step 7:** leave uncommitted.

### Task 9: News headline, photo, and "Show in"

**Files:**
- Modify: `src/pages/AdminAnnouncements.jsx`, `src/pages/AdminHelp.jsx`,
  `src/styles/globals.css`

- [ ] **Step 1: Add three fields** to the New announcement form and the edit
  form:
  - Headline (optional, at most 60, with a counter);
  - Photo (optional): upload to Storage `news/` with the existing upload
    helper; crop through `PhotoCropModal` into `photo_crop`; a Remove button;
  - "Show in": a 3-way segmented control, Strip / Bulletin / Both, with a
    default of Both on new posts.
  - Save writes `headline` (or null), `photo_url`, `photo_crop` and
    `show_in`.
- [ ] **Step 2: Each list row** gets a small tag: "Strip", "Bulletin" or
  "Strip + Bulletin". A row without `show_in` shows "Strip".
- [ ] **Step 3: The Preview card** shows the strip banner only when the
  choice includes Strip. When it includes Bulletin, it also shows a small
  `BulletinBox` with the single news item (`sample` false).
- [ ] **Step 4: Update the Help text** for the new fields.
- [ ] **Step 5: Browser check:**
  - the form fields work, with the 60-char limit and Remove photo;
  - Post shows the refusal toast;
  - the Preview updates.
- [ ] **Step 6:** leave uncommitted.

### Task 10: Event photo albums

**Files:**
- Create: `src/components/AlbumsPanel.jsx`
- Modify:
  - `src/pages/AdminAnnouncements.jsx`: a two-tab switch at the top,
    "Announcements | Event photos";
  - `src/pages/AdminHelp.jsx`;
  - `src/styles/globals.css`.

**Interfaces:**
- Consumes: `subscribeAlbums` (Task 2).
- An album doc is `{ title, photos: [{ url }], show_until: 'YYYY-MM-DD' |
  null, active: true, created_at }`.

- [ ] **Step 1: The album list** shows a cover thumbnail, the title, the photo
  count, "Showing until Dec 31" or "No end date", an on/off switch, Edit and
  Delete (toast plus Undo through `restoreRows('albums', …)`).
  - Ended albums (`show_until` before today in Manila) go under an "Ended"
    heading.
- [ ] **Step 2: Create / Edit** in a native `<dialog>`:
  - Title (required);
  - Show until: `DateField`, optional;
  - a drop zone plus a file picker for many images, using `pickImageFile`'s
    type rules for each file;
  - each image larger than 2400 px on the long side is scaled down to 2400
    px JPEG q0.92 before upload. Reuse the shrink helper from the upload
    page (`UploadPhotos.jsx` / `uploadSubmissions.js`) if it is exported;
    otherwise export it there, rather than copying it;
  - uploads go to Storage `albums/<random>.jpg` with the long-cache
    metadata, as in useBoardLayoutEditor;
  - a progress line, "Uploading 3 of 12";
  - thumbnails with ← → to reorder and × to remove;
  - Save writes the doc.
- [ ] **Step 3: Update the Help text** for the Event photos tab.
- [ ] **Step 4: Browser check:**
  - the dialog opens and closes with Esc, Tab stays inside it, and the drop
    zone highlights;
  - Save shows the refusal toast (the upload is refused first: check that
    the toast reads sensibly).
- [ ] **Step 5:** leave uncommitted.

### Task 11: The TV takes turns

**Files:**
- Modify:
  - `src/lib/boardSettings.js`: `rotation` in the defaults and in
    `normalizeBoardSettings`;
  - `src/lib/bulletin.js` and `src/lib/bulletin.test.js`: rotation helpers;
  - `src/pages/VisualBoard.jsx`;
  - `src/components/BoardStatusPanel.jsx`, or a new "Take turns" block in
    AdminSettings' TV board card;
  - `src/pages/AdminDashboard.jsx`;
  - `src/pages/AdminHelp.jsx`.

**Interfaces:**
- Produces, in `bulletin.js` (pure):
  - `normalizeRotation(raw) -> { enabled: bool, steps: { board, seconds }[] }`
    - `seconds` is clamped 10–600;
    - unknown boards and duplicates are dropped;
    - an empty list falls back to the default steps.
  - `boardHasContent({ board, layout, candidates, bulletinData, settings, now }) -> bool`
    - Bulletin: true if any visible box has `bulletinItems(...)`.
    - Candidate: true if `boardCandidates(...)` is non-empty, or
      `!settings.hideEmptyCandidates`, or any visible box has items.
    - Welcome: true if `welcomeInterns(...)` is non-empty, or
      `!settings.hideEmptyCandidates`, or any visible box has items.
    - The strip is ignored.
  - `nextRotationBoard(steps, currentIndex, hasContent: (board) => bool) -> index`
    - the next index after `currentIndex` (wrapping) whose board has content;
    - if none has content, it returns 0.
- `boardSettings.rotation` is saved in `settings/board`.

- [ ] **Step 1: Write the tests.** Note that `boardCandidates` and
  `welcomeInterns` come from candidateVisibility.js (pure).

```js
assert.deepEqual(normalizeRotation(undefined), { enabled: false, steps: [{ board: 'candidates', seconds: 60 }, { board: 'bulletin', seconds: 30 }] });
assert.deepEqual(normalizeRotation({ enabled: true, steps: [{ board: 'x', seconds: 5 }, { board: 'welcome', seconds: 5 }, { board: 'welcome', seconds: 90 }] }),
  { enabled: true, steps: [{ board: 'welcome', seconds: 10 }] });
const steps = [{ board: 'candidates' }, { board: 'welcome' }, { board: 'bulletin' }];
assert.equal(nextRotationBoard(steps, 0, (b) => b !== 'welcome'), 2);
assert.equal(nextRotationBoard(steps, 2, () => true), 0);
assert.equal(nextRotationBoard(steps, 1, () => false), 0);
assert.equal(nextRotationBoard([{ board: 'bulletin' }], 0, () => true), 0);
```

Add `boardHasContent` cases:
- a Bulletin layout whose only box is empty gives false;
- a Candidate board with nobody and `hideEmptyCandidates: true`, but with a
  box that has a birthday, gives true;
- the same with `hideEmptyCandidates: false` gives true.

- [ ] **Step 2: Run them.** Expected: FAIL. **Step 3: Implement.** **Step 4:
  Run them.** Expected: PASS.
- [ ] **Step 5: `/visual`.**
  - When `usePublished && rotation.enabled`, subscribe to the published
    layout of each board in `steps` (`subscribeBoardLayout(fn, board)`).
  - Keep `stepIndex` and switch with a timer of `steps[stepIndex].seconds`,
    using `nextRotationBoard`.
  - Render only the current board's layout, with a 600 ms opacity fade.
  - With rotation off, behaviour is unchanged (`liveBoard`).
  - Not in the preview embed or the export.
- [ ] **Step 6: Settings, in the TV board card.**
  - A "Take turns" `.settings-checkbox`. When ticked, each board gets a row
    with a tick and a seconds `NumberField`, from 10 to 600.
  - It saves instantly, like the other switches.
  - When on, "Show on TV" buttons show the hint "Taking turns. Turn off to
    pick one board."
  - **The cycle warning:** if a ticked board's seconds is less than its
    longest box cycle (that box's item count × seconds, from the published
    layout and live data), show a note: "Bulletin board: 30 s shows about 3
    of 9 items per turn. Boxes continue where they left off."
- [ ] **Step 7: Dashboard "On the TV".** It shows "Taking turns: Candidate
  board 60 s · Bulletin board 30 s" when rotation is on.
- [ ] **Step 8: Update the Help text.**
- [ ] **Step 9: Browser check:**
  - Settings shows the block, and a toggle shows the refusal toast;
  - the rotation itself is checked by temporarily forcing `rotation` in
    `/visual`'s state in a local edit that is reverted afterwards (not
    saved), confirming the fade, the order and the empty-board skip.
- [ ] **Step 10:** leave uncommitted.

### Task 12: Docs and the final check

**Files:**
- Modify: `CLAUDE.md` (a "Session of 2026-12-18: Bulletin board" section,
  covering what was built, the files, and what isn't verified), `AGENTS.md`
  (mention the `staff` and `albums` collections).

- [ ] **Step 1: Run every lib test:**

```bash
for f in src/lib/*.test.js; do node "$f" || echo "FAIL $f"; done
```
Expected: no `FAIL` lines.
- [ ] **Step 2: Run** `npm run build`. Expected: a build with no errors.
- [ ] **Step 3: Write the CLAUDE.md notes.** Include "Needs the user":
  - a real staff import;
  - one real hire creating a staff entry;
  - publishing the Bulletin board;
  - turning on Take turns and watching `/visual`;
  - the album upload.
- [ ] **Step 4:** leave uncommitted. Tell the user what to try.
