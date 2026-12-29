@AGENTS.md

## Where we left off (session of 2026-09-25)

Nothing below is committed yet. Everything sits uncommitted on
`fix/visual-preview`, mixed in with the user's own earlier uncommitted work.
**Don't commit without asking;** the user commits.

### Batch 1 of the Visual Board editor: finished and reviewed

- Design: `docs/superpowers/specs/2026-09-24-visual-board-batch1-design.md`
- Plan: `docs/superpowers/plans/2026-09-24-visual-board-batch1.md`
- Step-by-step log, with every decision made:
  `.superpowers/sdd/2026-09-24-visual-board-batch1/progress.md` (git-ignored)

**Done (Tasks 1–9):**
- align and distribute;
- multi-select delete, duplicate, lock, hide and nudge;
- smart guides with gap labels (Snap is on by default; Ctrl drags freely);
- 8 resize handles (Shift keeps proportions, Alt resizes from the centre);
- a rotate handle for shapes, text, logo, photos and video (a `rotation`
  field, also drawn on the live board);
- double-click text to edit it on the canvas;
- shortcuts (Ctrl+A/X/C/V/D/G, Ctrl+[ ], zoom, Ctrl+scroll, Space-drag pan,
  Enter, Esc);
- the fuller right-click menu.

**Finished on 2026-09-25:**
- **The right-click menu overflow is fixed.** The clamp only re-ran on
  `[x, y]`, so it went stale when the menu's rows changed while it was open,
  or when the window was resized.
- **Task 10 is done.**
- **The final review ran** on the most capable model (0 Critical, 4
  Important). All four are fixed and checked in the browser:
  - triangle handles were unclickable, because the clip-path now sits on an
    inner `.vb-shape-fill`;
  - multi-select layer order did nothing (new `moveLayers`);
  - text edits were lost on Firefox/Safari, because `select()` now blurs the
    editor first;
  - text corner-resize drifted (`boxWidth` now scales, and `addText` sets
    `boxWidth: 92`).
- **StrictMode trap:** `main.jsx` uses StrictMode, so effect cleanups run
  twice in dev. Never save or close from an unmount cleanup.

**Deferred minors: all fixed on 2026-11-10 (uncommitted), checked in the browser.**
- Enter skips locked text.
- Space and Enter go to a focused toolbar or panel button
  (`isControlTarget`); canvas elements still count as the canvas.
- `spaceHeld` is released on window blur.
- The menu scrolls (`max-height`), and a scroll inside it doesn't close it.
- The dead code was deleted.
- Moves keep their shape at the edge: `clampGroupDelta` in boardGeometry.js
  clamps one shared delta. A nudge clamps the whole selection, a drag clamps
  all the members, and align/distribute clamp each unit.
- The canvas text editor sets rows/cols as a fallback where `field-sizing`
  isn't supported. It shows the text's opacity, and its frame moved to the
  wrapper so it doesn't fade.
- The menu and rotate tooltip are portalled into `.vb-layout` in
  Fullscreen.
- Locked elements show no handles.
- Headless Playwright refuses real fullscreen, so fake it with
  `document.fullscreenElement` plus a `fullscreenchange` event.

**Testing:** saves need a signed-in admin. Create a throwaway Firebase
email/password account (REST `accounts:signUp`, key in `.env.local`). Its UID
isn't in the rules, so its saves are refused and the real draft is safe.
Delete the account afterwards. Never click Publish.

Unit checks: `node src/lib/photoCrop.test.js && node src/lib/boardGeometry.test.js && node src/lib/boardTransform.test.js`

### Other things done this session (all working)

- **Photo cropping:** it used to read pixels back from Firebase Storage, which
  failed because the bucket has no CORS. A crop is now saved as
  `photo_crop: { x, y, width, height }` (percentages) next to `photo_url`, and
  drawn by `src/components/CandidatePhoto.jsx` (maths in
  `src/lib/photoCrop.js`). The original photo is stored uncropped.
  `src/lib/cropImage.js` was deleted. Save Crop shows "Crop saved. Save the
  candidate to keep it."
- **Sign-in and security:**
  - Admin sign-in is now Firebase Auth email/password
    (`src/lib/firebase/auth.js`); `localAuth.js` was deleted and the password
    is no longer in the bundle.
  - `firestore.rules` and `storage.rules`: anyone can read, and only the UID
    `tNRXV3YjwghpgnORmJrOPcGgHKr2` (louiea@hyacinthindustriesllc.com) can
    write. Storage uploads must be images under 10 MB.
  - The user deployed rules and hosting, and signed-out writes were checked
    to return 403.
  - To add an admin, put their UID in both rules files and run
    `firebase deploy --only firestore:rules,storage`.
  - Claude Code's auto mode blocks `firebase deploy`, so the user runs deploys.
- **Bugs fixed that already existed:**
  - Reset, then clicking the headline, crashed the editor (the default texts
    had no `animation`);
  - Ctrl+A skipped the candidate board and announcement strip;
  - right-click menu items never ran;
  - the first step of every drag was lost.
- The user can delete `ADMIN_USERNAME`, `ADMIN_PASSWORD` and
  `ADMIN_SESSION_SECRET` from their env file, since nothing reads them now.

## Session of 2026-09-28: fix capitals for names and courses (done, uncommitted)

The Name and Course boxes on the Records page (Add and Edit forms) use
`src/components/CapsFixInput.jsx`: an Aa button inside the box opens a menu
(Capitalized / ALL CAPS / lowercase; an
option that would change nothing is greyed out). A paste-suggestion chip was tried and removed at the user's
request, because it duplicated the button. The rules are in `src/lib/properCase.js`: degree prefixes like BS
stay in capitals, as do text in brackets and roman numerals, and a word that
already has lowercase letters is left alone. Test with
`node src/lib/properCase.test.js`.

## Session of 2026-09-28: Settings page (done, uncommitted)

**Fixed:**
- The Account note wrongly said the credentials ship in the app. It now
  says only admin UIDs in the rules can edit.
- Light mode claimed to switch the live board, but it only changed this
  browser. The user then asked to remove the light theme entirely:
  - the live board is always dark, and its light-theme styling was deleted
    from VisualBoard and CandidateBoard;
  - the Settings page has no theme switch, because the sidebar's sun/moon
    switch already sets the admin panel theme.

**New "Live Board" settings.** These are stored in Firestore at
`settings/board` (`src/lib/boardSettings.js`) and followed live by
`/visual`, the dashboard preview and the editor canvas:
- hide the candidate box when nobody is listed;
- hide candidates after their interview date, judged in Manila time. This
  lives in `boardCandidates` in `candidateVisibility.js`, tested by
  `candidateVisibility.test.js`. Added 2026-09-29: an optional "Hide at" time
  (`hidePastTime`, "HH:MM" Manila time) hides the candidate at that time on
  their interview day. There is no midnight option (the user removed it). If
  no time is saved, the default is 23:59. The time is picked with
  `src/components/TimeField.jsx`, which replaces `<input type="time">`
  because the browser's own popup can't be styled.
- The Live Board checkboxes (2026-09-29) are custom-styled
  (`.settings-checkbox`) and sit left of each title. The user picked "move
  it to the left". The restyle was added on top because they'd asked for a
  restyle earlier; confirm they want it, or revert to the browser's own box.
  Before changing this UI, describe the change and wait for the user's go-ahead.

`/visual` no longer reads the theme from localStorage. The switches apply
instantly, with no Save button. The success path (a real admin toggling a setting and the TV following) was
not tested, because the throwaway account's writes are refused. The user
should try it once.

### Candidate card look (2026-09-28, uncommitted)
- The Candidate Board panel in the Visual Board editor has sliders for Card
  width (60–100% of its column), Card height (photo height as a % of card
  width), Name size and Course size, plus "Reset card look". They are stored
  on `layout.candidates` (`src/lib/candidateCard.js`, test
  `candidateCard.test.js`).
- Text sizes are board px drawn in cqh against the whole board, so resizing
  a card, the box or "per row" never changes them. CandidateBoard's root is
  therefore only an `inline-size` container, and the live candidates box is
  no longer a size container. Don't re-add either, or cqh reads against the
  box again.
- The name and course always keep the size that was set and wrap onto
  balanced lines. The course is capped at 2 lines with "...".
  `AutoFitText.jsx` was deleted.
- A drag-to-resize gold name bar with a lock was built, then cancelled by the
  user and removed. The bar has a fixed minimum height, `NAME_BAR_HEIGHT`
  (55 board px).
- A Web Worker fix for the page freezing during photo background removal
  was proposed. The user said to disregard it.

### Records page drag-to-reorder (2026-09-28, uncommitted)
- **What it does:** each candidate row on the Records page has a grip.
  Dragging reorders candidates within one date group, and the new order is
  `sort_order`, which is the board's order.
- **How it saves:** `reorderGroup` in `src/lib/candidateOrder.js` (test
  `candidateOrder.test.js`) reuses the group's own `sort_order` numbers, so
  other dates never change, and it pulls apart ties. Only the changed rows
  are written.
- **Drop rules:** a drop onto another date's row is ignored.
- **List order:** the list now sorts by date, then board order (it used to
  sort by `created_at`).

### Settings ideas saved for later (user asked to keep them)
- **Change password:** a Firebase `sendPasswordResetEmail` button.
- **Board status:** when the board was last published, whether the draft
  has unpublished changes, and buttons to open the live board and the draft
  preview.
- **Backups:**
  - export all candidates as CSV;
  - download and restore the board layout as a file (a simpler cousin of
    Batch 3's version history).
- **Clock time zones:** let the admin choose the two top-bar clocks, which
  are currently fixed to Manila and New York in `src/lib/adminTime.js`.
- **Don't add:** the board title or card speed. The Visual Board editor
  already owns those.

## Session of 2026-11-10: editor layout redesign (built, uncommitted)

The plan `docs/superpowers/plans/2026-11-10-visual-board-editor-layout.md` is
built, with every task checked in the browser.

**What was built:**
- **Slim header:** the app header is 34px on every admin page.
- **One editor bar:** `src/components/BarMenu.jsx` provides the Zoom, View,
  Templates and ⋯ menus. Publish shows a gold dot when the draft has
  unpublished changes.
- **Layer names** come from content (`src/lib/layerNames.js`).
- **Layers is the only list.** The Brand tab and `PANEL_BY_KIND` are gone,
  and each row has a delete button. Row controls show on hover; the eye
  and lock stay visible when set.
- **Folding sections:** `PropertySection.jsx` plus
  `src/lib/propertySections.js`.
- **The nothing-selected "Board" panel** has the hint, links to the two
  boxes, and the shortcuts from `src/lib/editorShortcuts.js`.
- **The floating selection bar:** `FloatingSelectionBar.jsx`, with
  placement in `src/lib/floatingBar.js` and `editor.interacting` from the
  hook.

**Known limits** (the deferred minors were fixed on 2026-11-10):
- The board is limited by width, so the freed height doesn't make it
  bigger. Collapsing the app sidebar or using Focus mode does.
- The editor bar sits outside `.vb-layout`, so it doesn't show in
  Fullscreen, same as the old toolbar.

**Record:** rulings and deferred minors are in
`.superpowers/sdd/2026-11-10-visual-board-editor-layout/progress.md`.
Batch 3 is next.

### Records: drop a photo to upload (2026-11-10, uncommitted)
- **What it does:** the Add candidates form's photo box takes a dropped
  PNG, JPG or WEBP. The first image in the drop is picked by
  `pickImageFile` in `src/lib/imageFiles.js` (test `imageFiles.test.js`).
- **While dragging:** the box highlights.
- **Other files:** a non-photo drop shows "Only PNG, JPG or WEBP".
- **Missed drops:** both Records forms swallow a drop that misses the box,
  so the tab doesn't open the image and lose the form. The Edit form still
  lets its native file input take drops.

### Photo review before saving (BUILT 2026-11-10, uncommitted)
Built from `docs/superpowers/plans/2026-11-10-photo-review.md`. The ledger
is at `.superpowers/sdd/2026-11-10-photo-review/progress.md`.

**Files:**
- `src/lib/photoCleanup.js`: the pixel maths.
- `src/lib/removalQueue.js`: the serial, cancellable queue.
- `src/lib/backgroundRemoval.worker.js` and `src/lib/backgroundRemover.js`:
  one worker and `photoQueue`.
- `src/lib/photoReview.js`: the needs-review rules.
- `src/components/PhotoReviewDialog.jsx`.

**In `AdminHistory.jsx`:**
- `runRemovals` and `reviewProps`;
- `PhotoDropBox`, `LocalPhotoPreview` and `ReviewChip`;
- both forms gate saving on `canSave`.
- The old main-thread `removeBackground` calls are gone.

**Throwaway-account gotcha:** its `idToken` expires after 1 hour. To
delete an older account, sign in again
(`accounts:signInWithPassword`) first.

**Final review:** 4 Important findings, plus 1 Minor re-graded up, all
fixed:
- edge trim at the frame edge;
- a RangeError on noisy cut-outs;
- Done re-marking reviewed photos;
- re-edits keeping the old file;
- a dead worker never replaced.

Deferred minors are in the ledger.

**Needs the user:**
- try one real phone photo, which may be rotated by EXIF;
- one real save, since the throwaway account's saves are refused.

**Full photo editor (BUILT 2026-11-10, uncommitted).** Plan:
`docs/superpowers/plans/2026-11-10-photo-editor.md`. Ledger:
`.superpowers/sdd/2026-11-10-photo-editor/progress.md`.
- **Tabs:** Edit photos has Clean up, Crop (react-easy-crop, square) and
  Adjust (rotate 90° steps, flip, brightness, contrast).
- **Clean up:** zoom and pan (scroll, −/+/Fit, Space-drag or a right-button
  drag), shared by both panes, plus a brush-size ring.
- **Crop:** a card preview opens the editor (on Crop once the photo is
  edited). Saved photos in the Edit form still use `PhotoCropModal`.
- **Keep original** means "skip removal", and adjust and crop still apply.
- **Done saves:**
  - at most 2400 px on the long side (`SAVED_LONG_SIDE`);
  - as a PNG, or a JPEG q0.92 for Keep original;
  - the untouched file for Keep original with no adjustments.
- **The edit pipeline** is in `applyEdits`: clean-up, then colour, then
  rotate/flip. Strokes are mapped back with `toSourcePoint`.

This is its own project, separate from Batch 3, and it comes first.

- **Spec:** `docs/superpowers/specs/2026-11-10-photo-review-design.md`.
  A builder check has been done.
- **Replaced photos:** a photo replaced in the Edit form gets reviewed too
  (the user's choice).
- **Next step:** the user approves the spec, then `writing-plans`.

**The flow:**
- Photos in the Add candidates form no longer have their background
  removed on upload.
- An **Edit photos** button (renamed from "Review photos" on 2026-11-10 at the user's request) runs the removals with a "Photo n of N"
  progress bar and shows each result next to the original.
- **Fix-up tools** in the review:
  - **Clean edges:** a slider. This is the main fix, because the white
    fragments are a pale outline around the person.
  - **Remove specks.**
  - **Erase and restore brush.**
  - **Keep original.**
- **Done** returns the cleaned photos to the form.
- **Add Candidate stays disabled until every photo is reviewed** (the user
  chose this).

**Spike (thrown away):** `@imgly/background-removal` runs in a module Web
Worker under Vite.
- On the main thread, one photo took 10.3 s and the page drew 0 frames.
- In the worker, it took 11.1 s at 75 fps, with the longest gap 14 ms, and
  the output was identical.
- The worker downloads its own copy of the model on its first run.
- Multithreaded WASM would need cross-origin isolation (COOP/COEP), which
  isn't set; don't add it without checking Storage images and Google Fonts.

### Left side of the editor: rework (BUILT 2026-11-10, uncommitted)
Plan: `docs/superpowers/plans/2026-11-10-left-panel-rework.md`. Ledger with
rulings and deferred minors: `.superpowers/sdd/2026-11-10-left-panel-rework/progress.md`.
- **New libs (each tested):** panelFold.js (`vb-panel-folded`), textPresets.js,
  recentPhotos.js (`splitUploads`, `spreadAt`), layerThumbs.js, layerTree.js,
  and `cleanLayerName` / `renamedLayer` in layerNames.js.
- **Recent photos** list `board-images` in Storage (`listRecentPhotos` in
  useBoardLayoutEditor.js), newest 12.
- **Renames** are stored as `name` on texts, dividers, images, videos and
  shapes; leaving the automatic name untouched saves nothing.
- **Known gap:** storage.rules only allow image writes, so video uploads are
  refused for the real admin (pre-existing). Needs a rules change the user deploys.

The agreed design:
The mockup is `.superpowers/brainstorm/2282-1794322625/content/left-panel.html`.
The user approved it and asked for the panel to fold.
- **Width and folding:**
  - the panel is about 240 px wide (was about 150), and the rail is about
    52 px;
  - the panel **folds away** with a « button by its title, or by clicking
    the active rail tab. » or any tab opens it again;
  - the fold state is remembered (localStorage).
- **Every tab gets a title.**
- **Layers:**
  - names start at the left edge;
  - each row has a thumbnail (the photo, the box colour, or "Aa" in the
    text's font and colour);
  - the eye and lock show on hover, or when set;
  - hidden rows are dimmed;
  - double-click a name to rename it (stored on the element);
  - grouped items sit under a folding group row (▾/▸);
  - shift/ctrl-click selects several.
- **Text:** click-to-add presets: Heading (gold), Subheading, Body, Bullet
  list, Script.
- **Uploads:** a drop zone, plus recent photos to reuse without a new
  upload.
- **Elements:** a 3-column grid, with dividers under "Lines".

### Visual Board Batch 3 (BUILT 2026-11-10, uncommitted)
Plan with every decision: `docs/superpowers/plans/2026-11-10-visual-board-batch3.md`.
Ledger: `.superpowers/sdd/2026-11-10-visual-board-batch3/progress.md`.

**What was built:**
- **Drop photos onto the canvas:** at the drop point, through
  `handleAddPhoto(file, at)`. A window guard stops a missed drop opening
  the file in the tab.
- **History:**
  - `boardLayoutHistory` keeps the last 10 publishes
    (`recordPublish` / `boardHistoryPrune.js`).
  - The History button restores a version into the draft.
- **Icons tab:**
  - lucide line icons, tinted, and react-icons/fc stickers;
  - inserted as `data:image/svg+xml` image elements;
  - `isLegacyDataPhoto` keeps the old-photo migration away from them.
- **Rulers and guide lines:** `RulerGuides.jsx` and `guides.js`, stored in
  localStorage `vb-guides`. `snapMove` takes `extra` / `guidesOnly`.
- **Export PNG:**
  - `exportBoard.js` with html-to-image 1.11.11, run inside a hidden
    `/admin/visual-board/preview?export=1` iframe that is handed the
    editor's layout.
  - Videos are frozen to stills.
  - **Needs the user's one-time CORS command:**
    `gsutil cors set cors.json gs://hyacinth-event-announcements.firebasestorage.app`.
    Until then, Storage photos and videos are missing from the export,
    with a warning toast.

**Not verified** (the throwaway account can't write): restoring a real
history entry, and a real dropped-photo upload.

### Batch 3 decisions so far
- **Version history (described to the user, not yet confirmed):**
  - Publish keeps the last 10 published layouts.
  - A History button lists them with a time and a preview.
  - Restore puts the chosen layout into the draft, not live.
- **PNG export, option A:** the user changes the Storage bucket's CORS
  setting once (the user runs the command), then the export draws the board
  in the app as a 1920x1080 PNG named with the date. The export is for
  sharing (group chat, social posts, email), so it shows exactly the live
  board look.

### Earlier: the spec

The user asked for seven layout changes to the editor before Batch 3:
- one slim editor bar (option A);
- a bigger canvas;
- layers named after their content;
- Layers as the only list;
- settings folded into sections;
- board actions grouped;
- a floating action bar.

- **Spec:** `docs/superpowers/specs/2026-11-10-visual-board-editor-layout-design.md`.
- **Mockups:** `.superpowers/brainstorm/2282-1794322625/content/`.
- **Next step:** the user reviews the spec, then `superpowers:writing-plans`.
- **Batch 3 changes:**
  - The user wants all of rulers/guide lines, version history, PNG export,
    drop photo onto canvas, and icons/stickers.
  - They dropped the animation start delay.
  - Smart guides already exist; rulers and draggable guide lines don't.
  - Batch 3 starts after the layout work.

## Deferred minors: worked through on 2026-11-11 (uncommitted)

**Fixed and checked in the browser** (throwaway account, since deleted):
- Layers: the count only counts rows that exist. A folded group's row lights
  up when a member inside it is selected. F2 renames the focused row.
- Uploads: the drop zone no longer flickers (a `relatedTarget` check). Recent
  photos refresh after any photo upload (`refreshRecentPhotos`), and an error
  shows a Retry link. Light-mode hint, count and drop-zone text are darker.
- History:
  - Restore and the previews use the version-checked `historyLayout`
    (`normalizeStoredLayout`), and an older-schema entry says it can't be
    restored.
  - Publish no longer waits for `recordPublish`.
  - Pruning is `pruneBoardHistory(history)`, run from the page on the
    entries the subscription already holds, so nothing downloads again.
  - The subtitle reads right with exactly one entry.
- Snap: `guidesOnly` in `snapMove` also turns grid lines off (tested).
- A canvas drop that mixes a photo with other files says how many were
  skipped.
- Edit photos:
  - Esc closes, and Tab stays inside the dialog.
  - Thumbnails keep one URL per Blob, so they don't flicker.
  - The Add card shows the original's file name.
  - Leaving Records runs `photoQueue.cancelAll()` (tested).
  - A job that hangs for 3 minutes drops the worker (`JOB_TIMEOUT_MS`).
- **Photo editor speed** (900x1200 preview):
  - In `photoCleanup.js`, `rotateFlip` uses integer maths (52 → 3.5 ms) and `trimEdges` uses direct indexing plus a solid-pixel fast path (65 → 23 ms). Both match the old output exactly, and tests pin them to the plain definitions.
  - The dialog caches `stroked` (the finished strokes, untrimmed), so a brush frame stamps only the live stroke (158 → 38 ms), a trim tick takes 147 → 40 ms, and a brightness tick 61 → 13 ms.
- Already fixed by an earlier change: pan pointercancel, the `finish()`
  catch, `canFinish`, the NaN progress bar, the brush ring resizing, and the
  Cropper locked while Done works.
- Checked, no change needed: of the 36 stickers, only FcAlarmClock relies on
  currentColor (its hands), and those render black, as designed.

**Still open:**
- **Needs the user:**
  - `storage.rules` only allow `image/*`, so video uploads are refused for
    the real admin. Fixing it means a rules change that the user deploys.
  - Try one EXIF-rotated phone photo.
- **Design questions:** reordering a group member can look ignored, because
  the group row stays at its frontmost member. Unlocked guides sit above
  elements (normal for design tools).
- **Cosmetic, and Save is blocked anyway:** before Done, the card preview
  draws the unrotated photo with a crop measured on the rotated one.
- **Tests not added:**
  - a rotated-stroke end-to-end test;
  - `boardLayout` normaliser tests (the module imports Firebase).

## Visual Board editor roadmap

Batch 1 is finished (see above). Batches 2 and 3 are queued: pick them up when
the user asks. For Batch 3, check the editor first in case some of it already
exists.

### Batch 2: styling. Reduced scope built on 2026-09-28 (uncommitted)
- **The user cut Batch 2 to three features, all built and reviewed:**
  - element opacity (`element.opacity`, drawn as `filter: opacity()` via
    `src/lib/opacity.js`);
  - border line styles plus photo and video borders (`normalizeStroke`,
    `strokeCss`, and `mediaStrokeCss`, which uses board px in cqh divided by
    scale);
  - text italic, underline and outline.
- **Dropped by the user:** custom shadows, image adjustments, copy/paste
  style. The spec and plan below still describe the full batch.
- **Record:** `.superpowers/sdd/2026-09-28-visual-board-batch2/progress.md`
  holds the ledger and rulings.
- **Tests:** `node src/lib/boardStyle.test.js`.
- **Deferred minor:** no unit test covers the normalisers (boardLayout.js
  imports Firebase). The opacity-while-editing one was fixed on 2026-11-10.

Original design notes:
- **Spec:** `docs/superpowers/specs/2026-09-25-visual-board-batch2-design.md`.
  The design was agreed section by section in chat. The user saw the written
  spec but asked to park it rather than review it, so ask them to review it
  before continuing.
- **Spec approved 2026-09-28.** Plan:
  `docs/superpowers/plans/2026-09-28-visual-board-batch2.md` (9 tasks).
  Next step: the user reviews the plan and picks an execution approach.
- **Decisions the spec records:**
  - custom shadows (colour, blur, X/Y, opacity) for every element, and text
    presets are converted to them;
  - borders on shapes, frames, images and videos, but not the logo;
  - adjustments on every kind of picture;
  - copy/paste style works across element types.
- **Keep testing light:** unit tests, plus one browser smoke check at the end.

### Batch 3: workflow extras
- Rulers and draggable guide lines
- Version history: restore an earlier published board
- Export the board as a PNG
- Drag-and-drop a photo straight onto the canvas
- Icon / sticker library
- Animation start delay

## Session of 2026-11-11: background removal accuracy (done)

- **PNG fix:** a Keep original photo that is already transparent (cut out in
  Canva, Windows Photos, iPhone, Photoshop) is saved as PNG, so it stays
  transparent after adjust/rotate (`outputFormat(edits, transparent)` and
  `hasTransparency` in `photoReview.js`, tested).
- **Models tested** in a throwaway bench (deleted): MODNet is 8x faster but
  clearly worse; BiRefNet can't run in the browser (16 storage-buffer GPU
  limit, WASM out of memory). img.ly/ISNet stays. It is **AGPL-3.0**.
- **Better accuracy** would need a paid API (Photoroom, remove.bg) through a
  Cloud Function. Idea: auto-tick Keep original for already-transparent PNGs.

## Session of 2026-11-30: photo upload link (built, uncommitted)

- **Name/course from the file name:** the Add candidates form fills empty
  Name/Course boxes from a photo named "NAME  COURSE.png" (2+ spaces, tab or
  " - " between). Camera names give nothing. `src/lib/photoFileName.js`
  (test `photoFileName.test.js`). A note under Course says so until edited.
- **Upload page:** spec `docs/superpowers/specs/2026-11-30-photo-upload-page-design.md`,
  plan `docs/superpowers/plans/2026-11-30-photo-upload-page.md`, ledger
  `.superpowers/sdd/2026-11-30-photo-upload-page/progress.md`.
  - Public `/upload/:code` (layout B: date once, photo cards). Over-10 MB
    photos are shrunk to 2400 px JPEG on the phone.
  - Settings > Upload link: on/off, Copy, QR (`qrcode`), Download QR, Make
    a new link. Records > "New uploads" inbox (Share link, Add to form,
    Delete); saving the Add form clears those uploads.
  - **Needs the user:** deploy rules (`firebase deploy --only
    firestore:rules,storage`, accept the one-time cross-service prompt), run
    the `gsutil cors set` command (Add to form downloads the photo), then a
    real end-to-end try with the real admin.
  - Not verified: any real send (no active link can exist before the deploy).
  - Final review (opus): 3 Important fixed (long file names cut to 200,
    exactly-10 MB files shrunk, a refused send re-checks the link before
    saying it's off). Minors fixed 2026-11-30 except the per-link quota (open).
  - The upload page was redesigned at the user's request: logo, Playfair
    heading, a plum "invitation card" with a gold hairline frame, steps 1-2.
  - Deploy note: Storage rules use `firestore.get`, so the Storage service
    agent needs Firestore read access (the deploy prompts for it once). If
    that's declined, every public upload is refused.

## Session of 2026-12-01: Help page (built, uncommitted)
- `/admin/help` (`src/pages/AdminHelp.jsx`), sidebar link under Settings. Text only, for a new admin.
  Spec `docs/superpowers/specs/2026-12-01-help-page-design.md`, plan `docs/superpowers/plans/2026-12-01-help-page.md`.
- Every label in it was checked against the code by a reviewer. **When a button is renamed, update the Help text too.**
  The shortcuts table reads `editorShortcuts.js`, so it stays in sync by itself.

## Session of 2026-12-02: live clock on the board (built, uncommitted)
- **What it is:** a clock is an ordinary text containing `{time}` or `{date}`.
  `TextContent.jsx` fills the tokens in and ticks every second, but only for
  texts that contain a token.
- **Settings:** each text has `clock: { timeZone, seconds }`, kept by
  `normalizeText`. The default is Manila with seconds.
- **Where:**
  - the helpers and tests are `src/lib/clockTokens.js` and
    `clockTokens.test.js`;
  - Text tab → Clock adds one;
  - the Text panel shows Time zone and Show seconds when a token is present.
- **Older browsers:** `Intl.supportedValuesOf` is missing before Safari 15.4,
  so `TIME_ZONES` falls back to a short list. `zoneOptions` keeps a saved
  zone the browser spells differently.
- **Plan:** `docs/superpowers/plans/2026-12-02-board-clock.md`.
- **Since then:** all clocks share one timer aligned to the real second (`subscribeSecond`); the Text tab has 16 clock templates (`CLOCK_PRESETS` in textPresets.js) with live previews.
- **Deferred minors (now fixed):**
  - the tick isn't lined up with the real second (up to 1 s lag);
  - the Clock preset button shows a static sample time.
- **Not verified:** a real save and the clock on `/visual` (the throwaway
  account can't write). The canvas render is the same `TextContent`.

## Session of 2026-12-07: hired interns and the Welcome board (built, uncommitted)
Spec `docs/superpowers/specs/2026-12-07-hired-interns-welcome-board-design.md`, plan
`docs/superpowers/plans/2026-12-07-hired-interns-welcome-board.md`, ledger with every ruling
`.superpowers/sdd/2026-12-07-hired-interns-welcome-board/progress.md`.
- **Records is now "Interviews"** (labels only; routes `/admin/records` and `/admin/history` stay).
- **Hiring:** each Interviews row has Mark as hired / Edit hire (`HireDialog.jsx`, writes itself).
  Fields on the candidate: `status: 'Hired'`, `status_before_hire`, `start_date`, `department`,
  `show_on_welcome`. Undo restores the earlier status. The Edit form shows a Hired pill instead of
  the Status select and `statusOnSave` never un-hires. Helpers: `src/lib/hiring.js` (tested).
- **Hired page** `/admin/hired` (`AdminHired.jsx`): Starting today / All hires, Show on Welcome board switch.
  Dashboard card is now "Starting today".
- **Two boards:** `src/lib/boards.js` (tested). Welcome board docs `settings/welcomeLayoutDraft` and
  `settings/welcomeLayout`; History entries carry `board` (missing = candidates), 10 kept per board.
  Every boardLayout.js function takes `board` last (default 'candidates'). The editor remounts per
  board (`?board=welcome`, `<BoardEditor key={board}>`); first open seeds the welcome draft from the
  candidate board with the heading "Welcome to the team". Switching resets zoom and the clipboard.
- **Welcome box** = the built-in `layout.candidates` box fed by `welcomeInterns` (hired, start date =
  today in Manila, `show_on_welcome !== false`, ignores `show_in_visual`, by name); cards show department.
- **TV:** Settings > Live Board > "Showing on the TV" (`liveBoard` in `settings/board`); `/visual` follows it live.
- **Needs the user (throwaway account can't write):** mark someone hired for today, publish the Welcome
  board, switch the TV in Settings, check `/visual`; then undo the test hire.
- **Fixed later the same day:** the Hire dialog refocuses itself after a refused save (Esc/Tab work again);
  the editor bar is a size container and below 1240 px Export PNG and History go icon-only
  (`.vb-toolbar-button-compact`), so Publish stays on the row at 1366 px. Both checked in the browser.
- **Department is a dropdown** in the Hire dialog: the fixed list `DEPARTMENTS` in hiring.js (32 names
  the user gave) plus any department already used on a hire (e.g. "LAWG"), A–Z. The list lives in
  `DEPARTMENT_COLORS` (name → [background, text]); add a department there. The Hired page shows each
  department as a coloured tag under the course (`.department-tag`); unlisted ones get a plain grey tag.
- **Open minors:** Mark as hired isn't inside the Edit form (row
  only); two-tab stale status on Interviews; editor shows no sample cards when nobody starts today.

### Editable departments + light-mode pass (2026-12-08, uncommitted)
- Settings > Departments (`DepartmentsPanel.jsx`) edits the list stored at `settings/departments`
  (`{ list: [{ name, bg, fg }] }`, `src/lib/departments.js`). Until first saved, the list is
  `DEPARTMENT_COLORS` plus departments already used on hires (`startingDepartments`). A rename
  also moves every hire in that department (one batch, `saveRename`); removing keeps old hires'
  name as a grey tag. Each row has tag/text colour pickers (`DepartmentColors`, saves 400 ms after the last change); new departments start grey. Pure helpers
  and tests in hiring.js / hiring.test.js. `departmentSuggestions` is gone; use `useDepartments(rows)`.
- `.admin-layout` sets `color-scheme` (dark / light), so native select popups follow the theme.
- Light mode fixes: confirmation popups (Hire dialog, delete confirm) were dark cards; Announcement
  Style selects were #d8d8d8; header clocks were boxed; editor labels/board switch darkened.
- **Vite's watcher here misses some quick successive edits.** If the browser shows old code,
  `touch` the file (check with `curl localhost:5173/src/...`).
- Not verified: a real rename/add/remove save (the throwaway account's writes are refused).

### Leftovers batch (2026-12-08, uncommitted, checked in the browser)
- **Edit form:** Mark as hired / Edit hire sits under the Status select (`.record-edit-status`), opening HireDialog.
- **Welcome editor sample cards:** when nobody starts today the canvas shows `welcomeSamples` (latest 3 hires,
  topped up with "New Intern" placeholders) with a "Sample cards" badge. Editor canvas only.
- **Settings sections** (shared `SettingsSection` wrapper in AdminSettings.jsx):
  - Board status (`BoardStatusPanel.jsx`): last publish per board (history), draft vs live, Preview / Edit / Open the TV board.
  - Header clocks (`HeaderClocksPanel.jsx`, `src/lib/headerClocks.js`, tested): per-browser localStorage
    `admin-header-clocks`; AdminLayout reads `useHeaderClocks()`.
  - Backups (`BackupsPanel.jsx`, `src/lib/backups.js`, tested): candidates CSV (BOM, formula-safe), layout
    download (draft) and restore into the draft (`restoreDraftLayout`, version-checked, awaited).
  - Account: "Send reset email" (`sendPasswordReset` in auth.js).
- **Layouts compare with `layoutKey`** (boards.js): Firestore doesn't keep object key order, so
  `JSON.stringify` comparisons said "unpublished" for identical layouts. The editor's Publish dot uses it too.
- **storage.rules** also allows `video/quicktime` (the fill picker accepts .mov). The video rule needs the deploy.
- Not verified: a real restore and a real reset email to the admin (throwaway account).

### Carousel photo popup (2026-12-07, uncommitted)
- Clicking a carousel thumbnail in the frame panel opens **Edit photo** (`src/components/CarouselPhotoDialog.jsx`):
  a preview in the frame's own shape (aspect from width/height on the 16:9 board), drag to move, Zoom slider,
  "Show whole photo (no cropping)", Reset / Cancel / Save (one undo step). It replaced the inline sliders.
- Each carousel photo can store its own `fit` ('cover' | 'contain'), kept by `normalizePhoto` in shapeStyle.js
  (tested in boardStyle.test.js); PhotoCarousel uses `photo.fit ?? frame fit`.
- **Gotcha:** don't portal popups to `document.body`. The admin CSS variables (`--z-overlay` etc.) live on
  `.admin-layout`, so outside it `.confirmation-overlay` gets z-index auto and the editor draws over it. This
  popup is a native `<dialog>` with `showModal()` (top layer), rendered in place.
- **What the preview shows is what the carousel shows:** while the popup is open, that frame's canvas carousel
  stops on the photo (`holdIndex` on PhotoCarousel, editor only) and mirrors the unsaved values live
  (`onDraftChange` → `photoDraft`). Save keeps them and the carousel carries on from that photo; Cancel restores.
  Checked in the browser: identical translate/scale/fit values in the preview and on the canvas.

## Session of 2026-12-09: Welcome board card slots (built, uncommitted)
- **Carousel is a switch:** `layout.candidates.scroll` ("Scroll cards (carousel)" in the box/card panel's Cards
  section). Unset = board default via `scrollsCards(box, board)` in candidateCard.js: Welcome off, Candidate on.
- **Card slots** = new list kind `card` (`layout.cards`, LIST_BY_KIND `cards`): `{ id, x, y, width, rotation, opacity,
  visible, locked, groupId?, name? }`, width % of the board, height follows. A layout without `cards` gets 3 from
  `defaultCardSlots(box)`. Slot n (among visible slots) shows the nth person (`fillSlots` in CandidateBoard.jsx);
  empty slots are faded on the canvas, left off the TV; with nobody today the first slot shows the empty message.
- Box and slots take turns: `layerInfo`/canvas return null for whichever mode is off; `selectableElements` only
  returns elements drawn on the canvas. Cards reuse the box panel (`boxDrawn` hides box-only sections).
- Since unset = off on Welcome, the live Welcome TV switched to slots without a publish.
- Not verified: a real save/publish (throwaway account).
- **Slot extras (same day):** `src/lib/cardSlots.js` (test `cardSlots.test.js`): `assignSlots` (order
  'default'|'department', per-slot `pin` = candidate id, `showMore` "+N more" on the last unpinned slot, `recentre`
  TV-only), `arrangedSlots` (row / grid / centre, editor "Arrange slots"), `normalizeSlotLook` / `slotLook` (per-slot
  `look`: card sizes + `frameColor`), `entranceStyle` (`card-enter-*` keyframes in globals.css). Box options on
  `layout.candidates`: `cardOrder`, `showMore`, `recentre`, `departmentColors` (bar uses the Settings department
  colours, both modes, Welcome only in the UI), `entrance`. Not verified on the TV: entrance and recentre (needs a real save).

## Session of 2026-12-14: upgrades Batch A, Interviews page (built, uncommitted)
The user picked a list of upgrades, to be done batch by batch: A Interviews (done), B admin-wide polish
(dashboard numbers, Ctrl+K palette, loading/empty states, consistency pass), C board/editor (reconnecting
dot, copy elements to the other board, preview a date), D auto Keep original for transparent PNGs.
Skipped by the user: scheduled TV board switching, Wake Lock/auto-reload. Already existed: rotating and
scheduled announcements, saved templates.
- **Bulk actions:** row checkboxes (`.row-check`, shares the Settings checkbox look) plus a per-date
  select-all; a fixed `.bulk-bar` (sibling of `.candidates-page`, whose animation would trap `fixed`):
  Set status (hired rows skipped, `statusTargets` in `src/lib/bulkActions.js`), Move to date, Show/Hide
  on board, Delete. `updateCandidates(ids, values)` is the one write path.
- **Undo:** delete has no confirm popup; the toast has Undo (`action` option on `showToast`) which calls
  `restoreRows` in firebaseBackend.js (setDoc under the original ids, so card-slot pins survive).
- **Calendar:** `InterviewCalendar.jsx` (List/Calendar switch, Manila "today" via `nowKey`); reuses
  DateField's exported `buildCalendarGrid`. Clicking a day filters the list to it.
- **Phone (≤620px):** two-line rows, no drag grip, bar spans the bottom.
- Not verified: any real write (delete/undo/status/move); the auto-mode classifier also blocks clicking Delete
  on real rows in the browser. The Playwright window here runs at 80% zoom (dpr 0.8); use device-scale screenshots.

## Session of 2026-12-14 (later): upgrades Batches B, C, D + bulk Mark as hired (built, uncommitted)
- **Bulk Mark as hired** (user's request): the Interviews bar opens HireDialog with `candidates` (array; skips
  people already hired). HireDialog writes one `hirePatch` per person and calls `onSaved(Map id -> patch)`.
  The bar was wrapping because `left: 50%` caps a fixed element at half the window; it's centred with
  `left: 0; right: 0; width: max-content; margin: auto` now.
- **D, cut-out PNGs:** `runRemovals` checks PNG/WEBP first (`looksCutOut` in AdminHistory, `isCutOut` /
  `markCutOut` in photoReview.js, 5% clear pixels); a cut-out skips removal and opens with Keep original
  ticked, status 'ready'. A retry after a failure skips the check.
- **B:**
  - Dashboard: `HiringCard.jsx` (hires per start month, last 6; top 6 departments; bar lists, one hue,
    counts as text) and "N interviews this week (Mon-Sun)" on the Total card. Helpers + test:
    `src/lib/dashboardStats.js`.
  - Ctrl+K: `CommandPalette.jsx` (native <dialog> in AdminLayout; pages, actions, candidate names fetched on
    open). Header "Search" button fires `open-command-palette`. Interviews reads `?q=` and `?add=1`.
  - `SkeletonRows.jsx` on Interviews, Hired, Dashboard; empty states offer a next step.
  - Consistency: `src/lib/useEscape.js` on the crop popup, announcement delete confirm, editor template and
    History popups (left off forms with typed work on purpose); dialog roles on several forms.
- **C:**
  - Copy across boards: the editor clipboard lives in `AdminVisualBoard` (parent of `<BoardEditor key>`), so
    Ctrl+C, switch board, Ctrl+V works; 'card' slots don't paste onto the Candidate board.
  - View > Preview a date (Today / Tomorrow / Next interview day or start date): `previewDate` feeds the
    canvas's candidate filters as "<date> 00:00"; gold `.vb-preview-badge` on the canvas. `addDays` in
    candidateVisibility.js. BarMenu check items take `disabled`.
  - /visual: offline dot (navigator.onLine), not in the preview embed or export.
- Not verified: any real write (bulk hire, delete/undo, paste into a draft).

### Settings page redesign: card grid (built 2026-12-14, uncommitted)
Spec `docs/superpowers/specs/2026-12-14-settings-ui-design.md`; the user picked mockup C (card grid) from
`.superpowers/brainstorm/settings-mockups/index.html`. `.settings-grid` (2 columns, `wide` cards span both):
TV board (BoardStatusPanel is now one card per board, "Show on TV" replaces the radio buttons, `onShow`) |
Upload link + Header clocks | Departments (3 columns, the name box wears the tag colours, filter over 12;
`DepartmentRow` replaced `DepartmentColors`) | Backups + Account. Help text updated. Checked in the browser
(dark + light); not verified: a real "Show on TV" click (throwaway account can't write).

### Announcements page redesign (built 2026-12-14, uncommitted)
The user picked "A+C" from `.superpowers/brainstorm/announcements-mockups/index.html`. Top row: New announcement
(Post now | Schedule switch, count / 240) + Preview (the real banner on a TV backdrop, shows what you type).
"Banner style" opens `AnnouncementStyleDrawer.jsx` (native <dialog> pinned right, rendered in place; <details>
groups Text / Colours / Icon & timing; "more colours" opens FillEditor inline, no portal). The list is grouped
On the TV now / Scheduled / Off (`statusOf`) with filter chips; the old toolbar CSS is gone (`.ann-*` now).
Help text updated. Not verified: a real post/toggle/style save (throwaway account can't write).

### Dashboard redesign, layout A "today first" (built 2026-12-14, uncommitted)
Mockups `.superpowers/brainstorm/dashboard-mockups/index.html` (user picked A). Greeting + quick actions (Add
candidate, Post announcement, Open the TV); 4 KPI tiles (`Kpi`); left column Today's interviews (list rows, drag to
reorder, status pill, show/hide switch), Interview schedule chart (softer red #c4413c), Hiring (`HiringCard` now
renders only its body); right column On the TV (iframe preview, Edit/Open, "Switch the TV to ..." saves
`settings/board.liveBoard`) and Announcements (Now / Coming up). Shared `DashCard` wrapper; `.dash-*` CSS. The old
`.metric-*`, `.upcoming-announcement*`, `.visual-preview-card/...`, `.live-dot` CSS was deleted (no longer used).
Not verified: the TV switch save and a list with real rows today (throwaway account; nobody booked today).
- Fills the window (user: "leave no empty"): `.dash-page` flex column, both columns stretch; `DashCard grow` cards
  (Interview schedule, Announcements) take the spare height. The chart measures its box (svg absolute inside
  `.interview-chart-figure`, min 158 px) so it grows and shrinks without feeding back into its own height.

## Session of 2026-12-18: Bulletin board (built, committed as ab29ff6)
Spec `docs/superpowers/specs/2026-12-18-bulletin-board-design.md`, plan `docs/superpowers/plans/2026-12-18-bulletin-board.md`,
ledger with every ruling `.superpowers/sdd/2026-12-18-bulletin-board/progress.md`.
- **Third board** `'bulletin'` (`settings/bulletinLayout` + `bulletinLayoutDraft`). First open seeds it from the
  candidate layout via `bulletinSeed` (boards.js): only the logo and heading ("Bulletin board"), plus 3 boxes (a big
  news + photos box, Birthdays and New hires on the right). No people box on this board.
- **Bulletin box** = list kind `bulletin` (`layout.bulletins`, `normalizeBulletins` in `src/lib/bulletin.js`): `shows`
  {birthdays, hires, news, photos}, `seconds` 3–60, fill, border. Allowed on any board. Drawn by
  `src/components/BulletinBox.jsx`; it cycles items and remembers each box's place across remounts (module Map).
  Items come from `bulletinItems(shows, data, now)`: birthdays (Fri adds Sat/Sun, 29 Feb on 28 Feb in other years),
  hires (7 days), news (6 max), albums (8 photos each). The editor shows sample items when a box has nothing.
- **Staff** `/admin/staff` (`AdminStaff.jsx`, `StaffImportDialog.jsx`, `src/lib/staff.js`): collection `staff`
  `{ name, department, birthday: 'MM-DD'|null, photo_url, photo_crop, active, candidate_id?, auto? }`. CSV import
  matches by name and never wipes a filled cell. Marking someone hired adds or updates their staff row
  (`syncStaff` in HireDialog); undoing a hire deletes it only if it was auto-made and has no birthday.
- **News:** announcements have `show_in` ('strip' | 'bulletin' | 'both'; missing = strip), plus an optional
  `headline` (60) and `photo_url`/`photo_crop` (`NewsFields.jsx`). The strip filters with `showsInStrip`.
- **Event photos:** Announcements page tab "Event photos" (`AlbumsPanel.jsx`), collection `albums`
  `{ title, photos: [{ url }], show_until, active, created_at }`. Photos over 2400 px are shrunk with `shrinkImage`
  (firebase/uploads.js, shared with the upload page) and stored in `albums/`.
- **Take turns:** `settings/board.rotation` `{ enabled, steps: [{ board, seconds 10–600 }] }` (`normalizeRotation`).
  `/visual` follows every step's published layout, skips a board with nothing to show (`boardHasContent`,
  `nextRotationBoard`) and fades 600 ms out and in. Never in `?preview=1` or the export. Settings > TV board
  (`RotationPanel.jsx`), Dashboard "On the TV" text, Help updated.
- `NativeDialog.jsx`: the shared `<dialog>` for Staff, import and album forms. Esc closes it only when nothing in it
  has changed (`escCloses`) and no popup inside it (the crop) was open. Toasts raised while one is open draw under
  its backdrop (dimmed but readable).
- `uploadImage` shrinks every image it uploads (over 2400 px or 10 MB becomes a 2400 px JPEG).
- Final review (opus): every Important finding and every deferred minor was fixed on 2026-12-18; the list is in the ledger.
- **Needs the user (the throwaway account can't write):**
  - a real staff import (CSV with name, department, birthday);
  - one real hire, checking that it makes a Staff entry (and that Undo removes it);
  - publishing the Bulletin board;
  - turning on Take turns and watching `/visual`;
  - one album upload, and one news post with a photo set to Bulletin or Both.
- No rules deploy is needed: the generic rules already cover `staff`, `albums` and the `staff/`, `news/` and
  `albums/` Storage folders.

## Session of 2026-12-21: all birthdays on one slide (built, uncommitted)
Spec `docs/superpowers/specs/2026-12-21-bulletin-birthday-group-design.md`, plan `docs/superpowers/plans/2026-12-21-bulletin-birthday-group.md`.
- Bulletin box option `groupBirthdays` ("Show all birthdays together" under Shows > Birthdays). Missing = on when the box is
  40%+ of the board wide (`groupsBirthdays(box)`), so the big box groups and side boxes cycle. Grouped, `bulletinItems(..., group)`
  emits one `{ type: 'birthdays', id: 'birthdays', people }` item; `BirthdayGroup` in BulletinBox.jsx draws a grid from
  `birthdayGrid(count, w, h)`; 1 person uses the old single slide. Each celebrant shows the date (`birthdayDate('12-19')` → "Dec 19",
  "Dec 19, Saturday" on Fridays), also on the single slide. Editor samples get the previewed day's date.
- Final review (sonnet): no Critical/Important. Its 3 minors were fixed the same day: `birthdayCellLook(side)` (tested) gives text floors (all text shrinks together only below ~90 px cells),
  drops the department tag in cells under 140 board px and sizes the photo to the room left; slide padding is in board px
  (vertical % padding follows the width). Checked with 12 people in the big and a small box: no cell overflows.
- Not verified: a real publish and `/visual` on a day with real birthdays (throwaway account can't write).

## Session of 2026-12-21: templates per board (built, uncommitted)
- Templates (`boardTemplates`) now carry `board`. `saveTemplate(name, layout, board)`, `updateTemplate(id, layout, board)`,
  `patchTemplate(id, fields)` (rename / move). `templatesForBoard(templates, board)` in boards.js (tested) splits them into
  `own` and `older` (no or unknown board). Older ones can't be sorted by content (candidate templates contain card slots too),
  so they show on every board under "Older templates" with "Keep here" until the user moves each one.
- Apply popup: this board's list, Rename (pencil or double-click; Esc cancels without closing), "Copy to…" another board,
  Update on own templates. Apply's toast has Undo (`editor.undo`). The save popup says which board it saves to. Help updated.
- Not verified: a real save/rename/keep/copy (throwaway account can't write). The user's 4 templates are all "older".

- 2026-12-21: the Staff page is labelled **Birthdays** everywhere in the UI (sidebar, header, page heading, Help, hire toast); the route `/admin/staff`, collection `staff` and code names stay.
- 2026-12-21: Bulletin box birthday title and date are fully styleable: `birthdayTitle` (60 chars, empty = none), `birthdayTitleStyle` / `birthdayDateStyle` (`normalizeLabelStyle` / `labelCss` in bulletin.js: font, weight, size 50-200 %, color, italic, underline, textCase, letterSpacing, shadow; missing key = default), `birthdayDateFormat` (`DATE_FORMATS`: short/long/dayFirst/numeric/none). Editor sections "Birthday title" / "Birthday date" with `LabelStyleFields.jsx`. Checked in the browser (editor canvas); not a real save.
- 2026-12-21: Settings > "Header & sidebar" (was Header clocks) has "Auto-collapse the sidebar" (`src/lib/sidebarAuto.js`, localStorage `interview-sidebar-auto`, per browser). On: the rail stays 74px and opens on hover (150 ms delay) or keyboard focus, pushing the page aside (user asked; `.sidebar-auto` / `.sidebar-peek` in admin-shell.css); the Collapse button is hidden. Half-width Settings cards no longer stack checkbox rows. Checked in the browser.
- 2026-12-21: Settings > Account has Change email / Change password (`AccountChangeForm.jsx`; `changeEmail` / `changePassword` in firebase/auth.js re-authenticate with the current password first; email uses `verifyBeforeUpdateEmail`, so it changes only after the link in the new inbox is clicked; rules use the UID, so admin rights are unaffected). Password change checked for real with a throwaway account; the email change was not sent for real. Sidebar rail: icons keep one padding in both states, labels fade (opacity), sidebar `overflow-x: hidden`, 0.26s ease-out.

## Session of 2026-12-28: speed pass (committed)
- **Writes no longer read first:** `.update()` / `.delete()` in firebaseBackend.js go straight to the ids in `.eq('id')` / `.in('id')`
  (no id filter = refused). An update returns only `{ id, ...values }`, so merge it over the row you hold. Insert reads one row
  for the highest `sort_order`. The unused `.or()` and count options were removed.
- **Dashboard** uses one live candidates subscription. Its drag uses `reorderGroup` on today's list, same as Interviews.
- **Loading:** `RequireAuth` is lazy, so `/visual` and `/upload` skip Firebase Auth; the local fonts are WOFF2; the header clocks
  tick in their own component.
- **firebase.json** caches `/assets` for a year, `/visual/*.*` for a day, pages never. Needs `npm run build` and
  `firebase deploy --only hosting`. The hosting emulator on Windows mismatches header patterns (it flips the slashes), so don't trust it for these.
- Measured, left alone: an editor drag costs about 4.5 ms per move (full 75 fps).
- Not verified: a real admin save, delete and Dashboard drag (the throwaway account can't write).

## Session of 2026-12-29: upgrade list, part 1 (built, uncommitted)
The user approved items 1-8 of a list. Item 9 (splitting up AdminVisualBoard.jsx) is to be discussed later.
- **Done, checked in the browser:** `ErrorBoundary.jsx` around the whole app (admin gets a Reload button; `/visual` probes
  the site every 30 s and reloads itself); React pinned to ^19.2.8; `npm test` runs every `src/lib/*.test.js`; the Add
  candidates form warns about a name already on the list (`src/lib/duplicateNames.js`, a warning only, never blocks).

### Part 2: items 1, 6, 7, 8 (built, uncommitted; checked end to end on the Firebase emulators)
Spec `docs/superpowers/specs/2026-12-29-private-data-and-people-extras-design.md`. Other people use the `/visual` link, so it stays open.
- **Public copy:** `/visual` reads people only from `publicBoard/data`. `usePublicBoardSync` (AdminLayout) rewrites it whenever candidates,
  staff or board settings change, using server-confirmed snapshots only. `publicBoard.js` is the field whitelist: **a new field the TV needs must be
  added there**, and anything not listed is private. It covers 30 days ahead, so an admin page must be opened at least monthly.
- **Rules:** everything is admin-only unless opened (a new public collection or settings doc needs its own rule). Storage: public `get`, admin `list`.
  Throwaway accounts can therefore no longer read candidates: test with the emulators (below).
- **Go live in this order (needs the user):** `npm run build` + `firebase deploy --only hosting`; open admin once; refresh the TV; then
  `firebase deploy --only firestore:rules,storage`. Rules first would empty the board. No notes or ratings before the rules are live.
- **Interview time:** `interview_time` ("HH:MM"), `interviewTime.js`, `InterviewTimeField.jsx`, "Sort by time"; a timed person leaves 60 min after it
  (`isPastInterview`); `layout.candidates.showTime` (Candidate board, off by default).
- **Notes and rating:** `notes`, `rating` on the candidate (Edit form, details popup, CSV backup).
- **Work anniversaries:** staff `start_date` (form, CSV, hire; `withStartDates` falls back to the linked hire), Bulletin kind `anniversaries` (off until ticked).
- **Testing as a real admin, without live data:** `firebase emulators:start --project demo-board` (firestore, auth, storage) from a scratch folder with
  copies of the rules, plus a scratch Vite config whose plugin appends `connect*Emulator` to `src/lib/firebase/{firestore,auth,storage}.js`, with
  `envDir` pointing at demo values. Create the admin UID through the auth emulator's REST API.
