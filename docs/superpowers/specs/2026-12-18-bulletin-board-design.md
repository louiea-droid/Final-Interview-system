# Bulletin board: design

Date: 2026-12-18. Status: builder-checked, awaiting the user's approval.

## Why

The office TV only shows hiring boards today: the Candidate board (today's
interviews) and the Welcome board (interns starting today). Announcements are a
single line of text in a strip. The user wants the TV to also work as the
company bulletin board, for **staff walking past the TV during the day**.
That means birthdays, event photos, new hires and company news.

Everything must read in about 3 seconds from across a room: big photos, big
names, short text.

## Goals

- **A third board, "Bulletin board"**, built in the existing Visual Board
  editor like the other two. It has the same Publish, History, Export PNG and
  templates.
- **A new "Bulletin box" element** whose "Shows" setting picks any mix of:
  Birthdays, New hires, Company news, Event photos. The box cycles through
  what it shows.
  - The box can be dropped on **any** board. The small version on the
    Candidate and Welcome boards is this same box.
  - The user asked that "the big feature can be swapped by the side rail".
    Any box can show anything, and boxes can be moved and resized, so the
    admin can swap them.
- **The default Bulletin layout is the user's pick: big feature plus side
  rail.**
  - A large box on the left shows Event photos and Company news.
  - A rail on the right holds two boxes: Birthdays (top) and New hires
    (bottom).
- **A Staff list holding everyone in the company** (the user's choice). It
  is the source of the birthdays.
- **Company news** is the existing announcements, with an optional headline
  and photo added.
- **Event photo albums.**
- **The TV can take turns between boards.** The user said to combine all
  three of these:
  - a single board on the TV, as now;
  - the TV taking turns automatically;
  - bulletin boxes on the existing boards.

## Non-goals

- Staff logging in, posting or reacting. Only the admin posts.
- Showing ages. Only the day and month of a birthday are used.
- Work anniversaries, polls, weather or menus. These are not asked for; add
  them later as new "Shows" kinds.
- Scheduling a different board for each time of day. The user skipped this
  earlier; "take turns" is a simple cycle.

## Anti-goals

- **Anything that needs a daily manual edit.** Birthdays and new hires must
  update themselves, or the board dies.
- **Text too small to read from a distance.** Boxes cycle one item at a
  time; they don't shrink to fit many.
- **Breaking the existing boards.** The Candidate and Welcome boards and the
  announcement strip keep working unchanged, unless the admin adds a
  bulletin box.

## Approaches considered

1. **A third board in the existing editor (picked by the user).**
   - **How:** a new `bulletin` element kind, plus new data: staff, news
     photos, albums and TV rotation.
   - **Trade-off:** the most work up front, but the editor features apply
     straight away, and the box on the other boards comes for free.
2. **A separate `/bulletin` page with a coded layout.**
   - **Trade-off:** faster, but nothing can be dragged or resized, and the
     small box would duplicate the code. It contradicts "can be swapped".
3. **Only the existing editor pieces** (a carousel frame, text elements).
   - **Trade-off:** birthdays and new hires can't update themselves. That
     breaks the main anti-goal.

## How it works today (what this touches)

- **Boards.**
  - `src/lib/boards.js`: `BOARDS = ['candidates', 'welcome']`, plus
    labels, empty texts and `welcomeSeed`.
  - Drafts and published layouts live per board in `settings/*` docs.
  - In `boardLayout.js`, every function takes `board` last.
  - The editor remounts per board (`?board=`).
  - History entries carry `board`, and 10 are kept per board.
- **The TV.** `/visual` (`VisualBoard.jsx`) shows `boardSettings.liveBoard`
  from `settings/board` (`src/lib/boardSettings.js`, `normalizeBoard`).
  - Settings > TV board (`BoardStatusPanel.jsx`) has a "Show on TV" button
    per board.
  - The Dashboard "On the TV" card has "Switch the TV to <other board>". It
    assumes two boards (`BOARDS.find(id => id !== liveBoard)`).
- **Element kinds.** Layout elements are kept in lists by kind
  (`LIST_BY_KIND`, for example `cards` for card slots).
  - `layerInfo` and `selectableElements` decide what is drawn.
  - The editor reuses its panels per kind.
- **Announcements.** These are the Firestore `announcements` docs: `message`
  (240 chars max), `active` and `scheduled_at`.
  - `announcementVisibility.js` decides what shows.
  - The strip is `AnnouncementBanner.jsx`, styled by `announcementStyle.js`.
- **Hires.** A hire is a candidate with `status: 'Hired'`, `start_date`,
  `department`, `photo_url` and `photo_crop`.
  - `welcomeInterns` picks those starting today in Manila time.
  - Department colours come from `useDepartments`.
- **Rules.**
  - Firestore: anyone reads everything except `submissions` and
    `uploadLinks`; only the admin UID writes.
  - Storage: any folder takes admin image uploads under 10 MB.
  - **No rules change is needed** for new collections or for a new
    `staff/`, `albums/` or `news/` Storage folder.

## Design

### 1. Staff list (new)

- **Data:** a Firestore collection `staff` with one doc per person:
  `{ name, department, birthday: "MM-DD" | null, photo_url, photo_crop,
  active, created_at }`. Only the month and day are kept (no year, so no
  age).
- **The page:** Admin > **Staff** (`/admin/staff`), with a sidebar link.
  - A searchable list, plus Add, Edit and Delete.
  - The photo uses the same upload and crop as candidates
    (`PhotoCropModal`, `CandidatePhoto`).
  - The department is picked from the Settings departments list.
  - A filter for "No birthday yet".
- **Spreadsheet import (CSV):**
  - columns `name, department, birthday`;
  - accepted birthday formats: `MM-DD`, `YYYY-MM-DD`, `M/D/YYYY`, or a month
    name like "Mar 5". The year is dropped.
  - A preview shows the new and updated rows, and lists the unreadable rows
    with the reason, before saving.
  - People are matched by name (case- and space-insensitive), so re-importing
    updates rather than duplicates.
  - Excel saves CSV, so no xlsx library is needed.
- **Photos:** added per person on the Staff page.
  - *(Builder's call, can come later:)* a bulk photo drop matched by file
    name, reusing `photoFileName.js`.
- **From hiring:** when a candidate is marked hired, a staff entry is created
  or updated with their name, department and photo. The birthday stays empty
  and shows under "No birthday yet". It links back with `candidate_id`, so
  re-hiring or editing a hire doesn't duplicate them.
- **Leavers:** `active: false` (an "Archived" switch) hides a person from
  the board without deleting them.

### 2. Company news (extended announcements)

- **Two new optional fields** on `announcements`:
  - `headline` (up to 60 chars);
  - `photo_url` (+ `photo_crop`), stored under Storage `news/`.
- **The New announcement form:** Headline and Photo are added as optional
  fields. The existing 240-char message stays.
- **"Show in" (the user's choice):** a new field `show_in: 'strip' |
  'bulletin' | 'both'`, picked on the form.
  - New posts default to `'both'`.
  - Existing announcements have no field and are treated as `'strip'`, so
    old posts never pop up as big cards.
  - The strip shows `strip` and `both`; bulletin boxes show `bulletin` and
    `both`.
  - The list on the Announcements page shows where each post appears.
- **The strip on the Candidate and Welcome boards is otherwise unchanged.**
  It shows `message` only.
- **In a bulletin box,** a news item shows big:
  - with a photo: the photo fills the box, with the headline and message on
    a dark band at the bottom;
  - without a photo: the headline is large, with the message under it.
- The visibility rules (`active` and `scheduled_at`) are the same as today.

### 3. Event photo albums (new)

- **Data:** a Firestore collection `albums`: `{ title, photos: [{ url }],
  show_until: "YYYY-MM-DD" | null, active, created_at }`. The photos go
  in Storage under `albums/`.
- **Where they're managed:** a new **Albums** tab on the Announcements page,
  "Event photos". It has Create album (title, drop many photos, Show until),
  reorder and remove photos, and an on/off switch.
- **Photo sizes:** big photos are shrunk on upload to 2400 px on the long
  side, the same as the existing photo pipeline. There's no background
  removal.
- **On the board:** an album shows its photos in turn, with the album title
  as a caption, then hands over to the next item. It shows until the end of
  `show_until` (Manila time), or forever if empty.
- **Shown in a box:** up to 8 photos per album per cycle, so one big album
  doesn't hog the box. *(Builder's call on the exact number.)*

### 4. The Bulletin box element (new kind)

- **Data:** a new list `layout.bulletins` (kind `bulletin` in
  `LIST_BY_KIND`):
  `{ id, x, y, width, height, rotation, opacity, visible, locked, groupId?,
  name?, shows: { birthdays, hires, news, photos }, seconds, style }`.
  - The defaults are `seconds: 8` and everything ticked.
  - `style` holds the frame and fill: the existing fill/stroke helpers,
    defaulting to the plum card with a gold hairline like the rest of the
    board.
- **The editor:**
  - "Bulletin box" goes in the Elements tab, so it can be added to **any**
    board.
  - Its panel has a "Shows" section of four checkboxes (the Settings
    checkbox style), "Seconds per item", and the frame style.
- **How a box picks what to show,** recomputed each minute in Manila time:
  - **Birthdays:** active staff whose `MM-DD` is today.
    - On a Friday, it also includes Saturday's and Sunday's birthdays, so
      weekend birthdays aren't missed.
    - On 28 February of a non-leap year, it includes 29 February birthdays.
    - Each person shows with photo, name, department tag and "Happy
      birthday!".
  - **New hires:** hires whose `start_date` is in the last 7 days (today
    included) and who have `show_on_welcome !== false`. Each shows with
    photo, name, department and "Welcome to the team".
  - **News:** visible announcements with `show_in` of `bulletin` or
    `both`, newest first.
  - **Photos:** active, not-expired albums.
- **The order:** the box cycles all its items in this order, one at a time,
  for `seconds` each (a photo album takes `seconds` per photo).
- **Empty boxes:** a box with nothing to show is left off the TV. In the
  editor, it shows sample items with a "Sample" badge, like the Welcome
  board's sample cards.
- **Text sizing:** sizes scale with the box, like the candidate card text
  (cqh against the board), so a small box on the Candidate board stays
  legible. A single person fills a narrow rail box; there's no tiny grid.
- **The pure helpers** go in a new `src/lib/bulletin.js`, with a test:
  - `bulletinItems(shows, data, now)` gives the ordered list;
  - `birthdaysOn(staff, dateKey)` covers the Friday and leap-year rules;
  - `recentHires(rows, dateKey)`;
  - `parseBirthday(text)` for the CSV import.

### 5. The Bulletin board (third board)

- **`boards.js`:**
  - `BOARDS` gains `'bulletin'`, with the label "Bulletin board";
  - a `bulletinSeed(layout)` seeds the first draft.
- **`bulletinSeed`** keeps the board's background, logo and heading (the
  heading is changed to "Bulletin board"). It then:
  - hides the candidates box and the announcement strip;
  - adds the default boxes:

```
┌──────────────────────────────┬────────────┐
│ Box 1: Shows news + photos   │ Box 2:     │
│ (about 62% wide)             │ Birthdays  │
│                              ├────────────┤
│                              │ Box 3:     │
│                              │ New hires  │
└──────────────────────────────┴────────────┘
```

- **Drafts and history:** the drafts, the published doc and History follow
  the existing pattern: the Firestore docs `settings/bulletinLayoutDraft`
  and `settings/bulletinLayout`, and History entries with
  `board: 'bulletin'`.
- **The board switch:** the editor's switch lists all three boards.
- **Board-specific code:** anywhere that assumes exactly two boards
  (`BOX_LABELS`, `EMPTY_TEXT`, `DETAIL_FIELD`, `scrollsCards`, card slots,
  the Dashboard switch) must handle `bulletin`. The bulletin board has no
  candidates box or card slots.

### 6. The TV: one board or taking turns

- **Settings:** `settings/board` gains `rotation: { enabled: false, steps:
  [{ board, seconds }] }`. The default steps are candidates 60 s, then
  bulletin 30 s.
- **Settings > TV board:**
  - the existing "Show on TV" per board stays, for one board;
  - a new "Take turns" switch, with a seconds box per board and a tick for
    which boards take part.
  - Turning "Take turns" on ignores `liveBoard`.
- **`/visual`:** when rotation is on, it cycles through the published layouts
  of the ticked boards, with a short fade between boards.
  - A board with nothing to show is skipped for that turn. Examples: the
    Candidate board with nobody today while "hide when empty" is on, or a
    Bulletin board whose boxes are all empty.
  - If every board is empty, it stays on the first.
- **Dashboard "On the TV":**
  - it shows "Taking turns: Candidates 60 s · Bulletin 30 s" when on;
  - the "Switch the TV" button becomes a small menu of the three boards.

## Build order

Each step is usable on its own:

1. **The Staff list:** page, CSV import, and the hire link.
2. **The Bulletin box and Bulletin board:**
   - birthdays and new hires;
   - news without photos;
   - the box on any board.
3. **Richer news and albums:** news headlines and photos, then event photo
   albums.
4. **The TV taking turns.**

## Constraints

- **Firestore and Storage rules:** no change is needed. The TV is signed
  out, so `staff` must be publicly readable, the same as candidates. This
  means each person's name, department, photo and birthday month and day are
  readable by anyone with the app's address. No year is stored. **The user
  accepted this on 2026-12-18 ("public same as candidates").**
- **Testing:** the throwaway test account can't write. Real saves (staff,
  albums, publish, rotation) need the user to check them once.
- **The Help page** (`AdminHelp.jsx`) must describe the new pages and
  buttons. CLAUDE.md requires its labels to match.

## Calls made after the builder check (Claude's calls; the user may override)

- **Bulletin boxes on the Candidate and Welcome boards are independent.**
  - A box shows whenever it has items, and stays where it was placed.
  - The candidates box's own rules ("hide when empty", Welcome's "today
    only") are unchanged and don't affect bulletin boxes.
- **Which boards the rotation skips:** a pure helper,
  `boardHasContent(board, layout, data, now)`.
  - The Bulletin board counts as empty when all of its visible boxes are
    empty.
  - The Candidate and Welcome boards count as empty only when nobody is
    listed (or slotted), "hide when empty" is on, **and** none of their
    bulletin boxes have items.
  - The announcement strip doesn't count.
  - `/visual` subscribes once to the shared data (candidates,
    announcements, staff, albums). It loads each ticked board's published
    layout, but renders only the current one.
- **New hires come from the candidate rows** (photo, crop and department as
  on the hire). Staff entries are used only for birthdays.
  - The existing `show_on_welcome` switch becomes the single opt-out,
    relabelled "Show on Welcome & Bulletin boards".
  - The 7-day window stays: Welcome greets people on their first day, and
    Bulletin keeps them up for their first week.
- **Hiring writes a staff entry** in the same batch as the hire, single or
  bulk, keyed by `candidate_id`.
  - Undo hire deletes that entry only if it was auto-created and still has
    no birthday. Otherwise it is left for the admin to archive.
- **Backfill:** a one-time "Add hired people to Staff" button on the Staff
  page. It is idempotent, by `candidate_id`.
  - The CSV import matches by name across all staff entries, including
    hire-made ones, and merges into them.
- **The box's cycle keeps its place across board turns** (a module-level
  position per box id).
  - Each kind is capped per cycle: 6 news items, 8 photos per album, 10
    hires.
  - Settings shows a note when a board's turn is shorter than one
    box cycle.
- **The editor uses real data,** with samples only when a box would
  otherwise be empty. View > Preview a date also drives birthdays, new
  hires and album expiry (`bulletinItems` takes `now`).
- **Birthday details:**
  - On Friday, weekend birthdays show with a small "Saturday" / "Sunday"
    label.
  - 29 February birthdays show on 28 February in non-leap years (as in section 4).
  - Manila time is used everywhere.
- **Album photos have no crop.** They are drawn as `cover`, centred. The
  `crop` field is dropped from the album data.

## Left to the builder

- Exact sizes, fonts, the fade timing and the dark band styling, keeping to
  the board's plum and gold look.
- The album photo cap per cycle, and the CSV column-name tolerance (for
  example "Full name" vs "name").
- Where Albums lives if a tab on Announcements feels cramped. A sidebar link
  is fine.
