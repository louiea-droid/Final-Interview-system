# Photo Upload Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A public `/upload/:code` page where candidates and staff send photos (name/course from the file name, one interview date per send) into an admin-only inbox on Records, which opens them in the existing Add candidates form.

**Architecture:** No server. The uploader writes the photo to Storage `submissions/{code}/{id}.{ext}`, then a Firestore `submissions/{id}` doc; both are allowed by rules only while `uploadLinks/{code}` is active. The admin subscribes to `submissions`, downloads the photo as a Blob (needs bucket CORS), and feeds it through the existing `attachPhoto` path. Link management lives in Settings, with a QR shortcut in the inbox.

**Tech Stack:** React 19 + React Router, Firebase JS SDK (Firestore, Storage), plain JSX, hand-written CSS in `src/styles/globals.css`, `qrcode` npm package (new dependency) for the QR image. Tests are plain `node:assert` scripts run with `node`.

**Spec:** `docs/superpowers/specs/2026-11-30-photo-upload-page-design.md`

## Global Constraints

- Photo types: `PHOTO_TYPES` from `src/lib/imageFiles.js` (PNG, JPG, WEBP).
- Max 10 MB per stored photo; max 30 photos per send.
- Files over 10 MB are shrunk on the phone to `SAVED_LONG_SIDE` (2400 px, `src/lib/photoReview.js`) as JPEG q0.9; others sent untouched.
- Name required, ≤ 120 chars; course optional, ≤ 160 chars; interview date required, `YYYY-MM-DD`.
- Link code: 20 chars from `abcdefghjkmnpqrstuvwxyz23456789` via `crypto.getRandomValues`.
- Never store the code in `settings/*` (public). Never let anything uploaded reach `candidates` without the admin saving the Add form.
- The user deploys rules (`firebase deploy --only firestore:rules,storage`) and runs `gsutil cors set cors.json gs://hyacinth-event-announcements.firebasestorage.app`. Don't run either. Don't commit; the user commits.
- Copy: page title "Send candidate photos"; tip "Name files “NAME  COURSE” to skip typing"; inactive link: "This upload link isn't active. Ask the organiser for a new one."; CORS failure: "Can't load uploaded photos yet. Run the gsutil cors command from the setup notes once."

## Review Focus

1. Link switched off while someone has the page open: their Send must fail with the inactive-link message, not a raw Firebase error. (Task 4 handles `permission-denied`.)
2. A send that fails halfway (photo 7 of 12): cards already sent must not be re-sent on retry, and the unsent ones stay on screen. (Task 4 test `remainingAfterFailure`.)
3. A HEIC/PDF or over-30 selection: rejected with a message, not silently dropped. (Task 1 `checkSelection` test.)
4. Same submission added twice (inbox clicked twice, or modal opened again before save): the second open must not duplicate rows. (Task 6 `pendingRows` test.)
5. The admin cancels the Add modal: submissions stay in the inbox, untouched. (Task 6 browser check.)

---

### Task 1: Pure upload helpers

**Files:**
- Create: `src/lib/uploadSubmissions.js`
- Test: `src/lib/uploadSubmissions.test.js`

**Interfaces:**
- Produces:
  - `LINK_CODE_LENGTH = 20`, `MAX_PHOTOS = 30`, `MAX_BYTES = 10 * 1024 * 1024`
  - `makeLinkCode(random = crypto.getRandomValues.bind(crypto)) -> string`
  - `isLinkCode(code) -> boolean` (charset + length)
  - `checkSelection(files) -> { accepted: File[], rejected: { name, reason: 'type' | 'limit' }[] }`, reusing `pickImageFiles`
  - `cardFromFile(file) -> { localId, file, name, course }` (name/course via `infoFromFileName`, empty strings when null)
  - `cardProblem(card) -> null | 'name-missing' | 'name-long' | 'course-long'`
  - `canSend(cards, date) -> boolean` (≥1 card, valid date, no problems)
  - `submissionPath(code, id, file) -> 'submissions/{code}/{id}.{ext}'` (ext from type: png/jpg/webp)
  - `submissionDoc(card, { code, date, path }) -> { name, course, interview_date, photo_path, file_name, code }` (trimmed; `created_at` added by the writer)
  - `fitLongSide(width, height, max) -> { width, height }` (unchanged if already within)
  - `remainingAfterFailure(cards, sentIds) -> cards` (those not in `sentIds`)

- [ ] **Step 1: Write the failing tests** (`src/lib/uploadSubmissions.test.js`, `node:assert/strict`, file style as `imageFiles.test.js`):
  - `makeLinkCode(() => fill with 0..255)` returns 20 chars, all in the charset; `isLinkCode` true for it, false for `'abc'`, for 20 chars containing `0`/`O`/`/`.
  - `checkSelection` of 31 PNGs → 30 accepted, 1 rejected `'limit'`; a `{type:'image/heic'}` → rejected `'type'`.
  - `cardFromFile({name:'GELEN A. REVILLA     BS SECONDARY EDUCATION .png', type:'image/png'})` → name `'GELEN A. REVILLA'`, course `'BS SECONDARY EDUCATION'`; `IMG_2041.jpg` → both `''`.
  - `cardProblem({name:'  '})` → `'name-missing'`; 121-char name → `'name-long'`; 161-char course → `'course-long'`; normal → `null`.
  - `canSend([okCard], '2026-12-03')` true; `''` date false; `[]` false; one missing name false.
  - `submissionPath('abc…', 'id1', {type:'image/jpeg'})` → `'submissions/abc…/id1.jpg'`.
  - `submissionDoc` trims name/course and copies `file.name` to `file_name`.
  - `fitLongSide(4000, 3000, 2400)` → `{2400, 1800}`; `fitLongSide(800, 600, 2400)` unchanged.
  - `remainingAfterFailure([a,b,c], new Set([a.localId]))` → `[b,c]`.
- [ ] **Step 2:** `node src/lib/uploadSubmissions.test.js` → fails (module missing).
- [ ] **Step 3:** Implement `src/lib/uploadSubmissions.js` (no Firebase imports, so it stays node-testable).
- [ ] **Step 4:** `node src/lib/uploadSubmissions.test.js` → `uploadSubmissions tests passed`.

### Task 2: Security rules

**Files:**
- Modify: `firestore.rules`, `storage.rules`

- [ ] **Step 1: Firestore.** Replace the catch-all with `match /{coll}/{rest=**} { allow read: if coll != 'submissions' && coll != 'uploadLinks'; allow write: if isAdmin(); }` (both reads stay public for every other collection). Add:
  - `match /uploadLinks/{code}`: `allow get: if true; allow list, write: if isAdmin();`
  - `match /submissions/{id}`: `allow read, update, delete: if isAdmin();` and `allow create` when: link doc for `request.resource.data.code` exists with `active == true`; `keys().hasOnly(['name','course','interview_date','photo_path','file_name','code','created_at'])`; name string size 1–120; course string ≤ 160; `interview_date.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$')`; `photo_path.matches('^submissions/' + code + '/[^/]+$')`; file_name string ≤ 200; `created_at == request.time`.
- [ ] **Step 2: Storage.** Change the catch-all to `match /{folder}/{path=**}` with `allow read: if folder != 'submissions';` and the existing write rule (unchanged condition). Add `match /submissions/{code}/{file}`: `allow create:` `firestore.get(/databases/(default)/documents/uploadLinks/$(code)).data.active == true`, size < 10 MB, contentType `image/(png|jpeg|webp)`; `allow read, delete: if isAdmin();` (no update). Keep the pending `board-videos` block.
- [ ] **Step 3:** Ask the user to deploy (`firebase deploy --only firestore:rules,storage`, accepting the one-time cross-service prompt). After deploy, check with REST: an unauthenticated Firestore `list` of `submissions` → 403; `GET uploadLinks/<random>` → 404 (allowed, not found), not 403; a submission `create` with an unknown code → 403.

### Task 3: Firebase data layer

**Files:**
- Create: `src/lib/firebase/uploads.js`
- Modify: `src/lib/firebase/collections.js` (add `uploadLinksCollection`, `submissionsCollection`)

**Interfaces:**
- Consumes: Task 1 (`makeLinkCode`, `submissionPath`, `submissionDoc`)
- Produces:
  - `isLinkActive(code) -> Promise<boolean>` (getDoc; missing → false)
  - `sendSubmission(code, card, date, onProgress?) -> Promise<void>` (shrinks via `prepareFile`, `uploadBytes` to the path, then `setDoc(submissions/{id}, {...submissionDoc, created_at: serverTimestamp()})`; id from `crypto.randomUUID()`)
  - `prepareFile(file) -> Promise<File>` (≤ `MAX_BYTES` returned as-is; else canvas-resize with `fitLongSide(…, SAVED_LONG_SIDE)` to `image/jpeg` 0.9, renamed `.jpg`)
  - `subscribeActiveLink(listener) -> unsubscribe` (admin: `onSnapshot(query(uploadLinks, where('active','==',true)))`, listener gets `code | null`)
  - `setLinkActive(code, active) -> Promise<void>`
  - `makeNewLink(oldCode | null) -> Promise<string>` (writeBatch: old `active:false`, new `{active:true, created_at}`)
  - `subscribeSubmissions(listener) -> unsubscribe` (ordered `created_at` desc; rows `{id, ...data}`)
  - `downloadSubmissionFile(sub) -> Promise<File>` (`getBlob(ref(storage, sub.photo_path))` → `new File([blob], sub.file_name, {type: blob.type})`)
  - `removeSubmission(sub) -> Promise<void>` (deleteObject then deleteDoc; a Storage `object-not-found` counts as done)
  - `markSubmissionAdded(id) -> Promise<void>` (updateDoc `{added: true}`)
  - `uploadLinkUrl(code) -> string` (`${location.origin}/upload/${code}`)

- [ ] **Step 1:** Implement. No unit test (imports Firebase); exercised in Tasks 4–7.
- [ ] **Step 2:** `npx vite build` passes.

### Task 4: Public upload page

**Files:**
- Create: `src/pages/UploadPhotos.jsx`
- Modify: `src/main.jsx` (add `<Route path="/upload/:code" element={<UploadPhotos />} />` above the `*` route), `src/styles/globals.css` (`.upload-page*` block)

**Interfaces:**
- Consumes: Task 1 helpers, Task 3 `isLinkActive`, `sendSubmission`; `DateField` (`id, value, onChange`).

- [ ] **Step 1:** Build the page to the layout-B mockup (`.superpowers/brainstorm/703-1796050881/content/upload-page.html`): dark plum radial background, gold `#d8b25c` accents, centred column max 480px, 16px side gutters, 44px touch targets. States: `checking` → `inactive` (copy from Global Constraints, also shown when `!isLinkCode(code)`) → `form` → `sending` (`Sending 3 of 12…`, progress bar) → `done` ("Thanks, received.", button "Send more" resets cards, keeps date).
- [ ] **Step 2:** Form: `DateField` (required), a file input `multiple accept=PHOTO_TYPES` styled as the drop zone (also accepts drag-and-drop), `checkSelection` messages for rejected files, one card per file (thumbnail via `URL.createObjectURL`, revoked on remove/unmount; Name input, Course input, ✕), a card with `cardProblem` gets a red border and its message. Send button "Send n photo(s)", disabled unless `canSend`.
- [ ] **Step 3:** Send one at a time; collect sent `localId`s. On failure keep `remainingAfterFailure` cards on screen with "n sent, m not sent. Try again." A `permission-denied` error switches to the `inactive` state.
- [ ] **Step 4:** Browser check after the rules deploy: phone viewport 390×844 and desktop; send 2 photos with a throwaway active link created by the real admin (or ask the user to create one), confirm both docs exist; switch the link off mid-page and confirm Send shows the inactive message.

### Task 5: Settings "Upload link" section

**Files:**
- Create: `src/components/UploadLinkPanel.jsx` (used by Settings and the inbox)
- Modify: `src/pages/AdminSettings.jsx` (new `<section className="panel form-panel">` between Live Board and Account), `package.json` (`npm install qrcode`), `src/styles/globals.css`

**Interfaces:**
- Consumes: Task 3 `subscribeActiveLink`, `setLinkActive`, `makeNewLink`, `uploadLinkUrl`
- Produces: `<UploadLinkPanel compact={false} />` (compact = QR + link + Copy only, for the inbox popover)

- [ ] **Step 1:** Panel shows: on/off checkbox (`.settings-checkbox` style, left of the title), the URL in a read-only input + Copy (toast "Link copied"), QR (`QRCode.toDataURL(url, { margin: 1, width: 240 })`) with "Download QR" (`upload-qr.png`), and "Make a new link" behind a confirm ("The old link and QR will stop working."). With no link yet: a "Create upload link" button. Off: the QR is dimmed with "Link is off".
- [ ] **Step 2:** Browser check as admin: create, copy, toggle, make new; the old `/upload/<old>` shows the inactive screen.

### Task 6: Records inbox → Add form

**Files:**
- Create: `src/components/UploadsInbox.jsx`
- Modify: `src/pages/AdminHistory.jsx`, `src/lib/uploadSubmissions.js` + test (add `pendingRows`), `src/styles/globals.css`

**Interfaces:**
- Consumes: Task 3 `subscribeSubmissions`, `downloadSubmissionFile`, `removeSubmission`, `markSubmissionAdded`; Task 5 `UploadLinkPanel compact`; existing `createEmptyAddForm`, `attachPhoto`.
- Produces: `pendingRows(addForms, submissionIds) -> submissionIds` not already present as `form.submission_id` (in `uploadSubmissions.js`, tested: `pendingRows([{submission_id:'a'}], ['a','b'])` → `['b']`).

- [ ] **Step 1:** Add the `pendingRows` test, see it fail, implement, see it pass.
- [ ] **Step 2:** Records header: a "New uploads" button with a count badge (hidden count when 0), opening `UploadsInbox` (modal using the existing `confirmation-overlay` / `candidate-edit-popup` styling). Rows: checkbox, thumbnail (the Storage download URL in an `<img>`; doesn't need CORS), name, course, date, sent time, an "Already added" tag when `added`. Header actions: "Share link" (popover with `UploadLinkPanel compact`), select all, "Add to form", "Delete" (confirm).
- [ ] **Step 3:** "Add to form": download each selected (via `downloadSubmissionFile`, in parallel), then open the Add modal with one row per submission: `{...attachPhoto(createEmptyAddForm(), file), name, course, interview_date, submission_id, submission_path}` — skipping `pendingRows` duplicates if the modal is already open (append instead of replace). A download failure shows the CORS copy from Global Constraints and opens nothing.
- [ ] **Step 4:** In `addCandidates`, after the insert succeeds: for each form with `submission_id`, `removeSubmission` with one retry; if still failing, `markSubmissionAdded` and toast "Added, but n upload(s) couldn't be cleared from the inbox." Ensure `submission_id`/`submission_path` aren't written to `candidates` (the insert already lists fields explicitly; keep it that way). `closeAddModal` touches no submission.
- [ ] **Step 5:** Browser check (needs CORS run + rules deployed, real admin by the user): inbox lists a sent photo; Add to form fills name/course/date and Edit photos opens; Cancel leaves it in the inbox; Save removes it.

### Task 7: Records docs and wrap-up

**Files:**
- Modify: `AGENTS.md` (Things worth knowing: the upload page, `uploadLinks`/`submissions`, the rules split), `CLAUDE.md` (session note: built, uncommitted, what needs the user)

- [ ] **Step 1:** Run all unit checks: `node src/lib/uploadSubmissions.test.js && node src/lib/photoFileName.test.js && node src/lib/imageFiles.test.js && node src/lib/photoReview.test.js`; `npx vite build`.
- [ ] **Step 2:** Final whole-branch review on the most capable model; fix Important findings.
- [ ] **Step 3:** Tell the user what to run: the rules deploy, the CORS command, then a real end-to-end try (send from a phone, add from the inbox).
