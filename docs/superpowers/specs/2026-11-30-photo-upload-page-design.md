# Photo upload page (shareable link / QR): design

Date: 2026-11-30. Status: draft for the user's review.

## Intent

Collecting candidate photos is manual today: someone sends the admin files,
and the admin types each name and course into the Records "Add candidates"
form. The admin wants one link (shared as a URL or QR code) that candidates
and staff open on a phone to send photos straight into the system. The name
and course come from the file name ("GELEN A. REVILLA     BS SECONDARY
EDUCATION .png"), which the Add form already reads (`infoFromFileName` in
`src/lib/photoFileName.js`, built 2026-11-30).

**Who uploads:** candidates (one photo, their own) and staff (a batch).

## Goals

- A public, phone-first page that anyone with the link can use without an
  account.
- One link for everything; the uploader picks the interview date on the page.
- Name and course pre-filled from each file name, editable before sending.
- Uploads land in an admin inbox on Records, not on the board. The admin
  opens them in the existing Add form (already filled in), runs Edit photos,
  and adds them as usual.
- The admin can switch the link off (and on again, or replace it) in
  Settings.

## Non-goals

- Google Drive sync (considered and rejected, see Approaches).
- Uploaders seeing, editing or deleting anything after sending.
- Background removal or photo editing on the upload page; that stays in the
  admin's Edit photos.
- Per-day links (the user chose one link with the date on the page).

## Anti-goals (failure even if it works)

- A leaked link lets strangers read candidates' submitted photos/names, or
  delete or overwrite anything.
- Anything uploaded appears on the live board without the admin adding it.
- Uploaders need a Google/Firebase account.

## Approaches considered

1. **Google Drive folder watched by the system** - rejected. With no server,
   it only imports while the admin page is open; unattended import needs a
   Cloud Function (Blaze plan, service account). Uploaders need Google
   accounts, and an anyone-can-edit folder lets anyone delete others'
   photos. Drive's restricted scope needs Google verification or weekly
   re-consent.
2. **Upload page whose uploads go straight into `candidates` (hidden)** -
   rejected: junk lands in the real records.
3. **Upload page + inbox the admin approves** - **chosen**.

## Upload page (layout B, picked from mockups)

Mockup: `.superpowers/brainstorm/703-1796050881/content/upload-page.html`.

- Dark plum background, gold accents (the board's look), centred, phone
  width first; works on desktop too.
- Header: brand, "Send candidate photos", tip: name files "NAME  COURSE" to
  skip typing.
- **Interview date** (required, applies to every photo in this send), using
  the app's `DateField`.
- **Choose photos**: one or many, PNG/JPG/WEBP (same types as the Add form,
  `PHOTO_TYPES`), also drag-and-drop on desktop. Each becomes a card:
  thumbnail, Name (required), Course (optional, like the Add form), remove ✕.
  Name/course pre-filled by `infoFromFileName`; a card with no name is
  flagged and blocks sending.
- **Send n photos**: uploads with a progress indicator, then a thank-you
  screen with "Send more".
- If the link is off or wrong: a plain "This upload link isn't active.
  Ask the organiser for a new one." screen.
- Public route outside `/admin`, e.g. `/upload/:code` (builder's call on the
  exact path).

## Admin side

- **Records page**: a "New uploads (n)" button/badge. It opens a list of
  pending submissions (thumbnail, name, course, date, sent time), with
  select-several, **Add to form** and **Delete**.
- **Add to form** opens the existing Add candidates modal with one row per
  submission: name, course, date and the photo file filled in, exactly as if
  the admin had dropped the photo there. Edit photos and the "every photo
  reviewed" gate work unchanged. When those candidates are saved, their
  submissions are removed (doc and stored file). Cancelling the modal leaves
  them in the inbox.
- **Settings**: an "Upload link" section with on/off, the link, a QR code,
  Copy link, and "Make a new link" (old code stops working).

## Data and security

- **Link code**: a random, unguessable code (≥ 16 chars). Stored so that
  knowing the code is the only way to use it, e.g. a doc
  `uploadLinks/{code}` with `active: true`; anyone may `get` a doc by id,
  only the admin may `list`. Turning the link off flips `active`; a new
  link creates a new code and deactivates the old one.
- **Submissions**: Firestore `submissions/{id}` with `name`, `course`,
  `interview_date`, `photo_path`, `code`, `created_at`. Storage:
  `submissions/{code}/{id}.{ext}`.
- **Rules** (both files; the user deploys):
  - Create a submission only when `uploadLinks/{code}` exists and is active
    (Storage uses a cross-service `firestore.get`), with field types and
    lengths validated (name ≤ 120, course ≤ 160, date `YYYY-MM-DD`).
  - Storage upload under `submissions/` only for an image under 10 MB with
    an active code; no overwrite of an existing file.
  - Read, update, delete of submissions (Firestore and Storage): admin only.
  - **The current Firestore and Storage rules have a catch-all
    `allow read: if true`. Rules are OR'd, so a narrower deny can't
    override it.** The catch-all must be split so `submissions` and
    `uploadLinks` listing aren't world-readable, while everything the public
    board reads stays readable.
- **Photo bytes into the Add form**: the admin's browser must download the
  stored file as a Blob to hand it to Edit photos. The Storage bucket has no
  CORS yet, so this needs the user's one-time
  `gsutil cors set cors.json gs://hyacinth-event-announcements.firebasestorage.app`
  (the same command already pending for PNG export). `cors.json` must also
  list the dev origin in use.
- Abuse limits: max 30 photos per send, 10 MB each. App Check / reCAPTCHA
  not in this version; turning the link off is the kill switch.
- **Facts the rules/plan must handle** (from the builder check):
  - The current Storage write rule refuses deletes (a delete has no
    `request.resource`), so the admin's delete under `submissions/` needs its
    own `allow delete: if isAdmin()`.
  - The submission rule requires `photo_path` to start with
    `submissions/{code}/`, so a forged doc can't point "Add to form" at
    another file in the bucket.
  - The current link code is never stored in the public `settings`
    collection; Settings finds it by listing `uploadLinks` (admin only).
  - The first deploy of a Storage rule that reads Firestore asks the user to
    grant that permission once. The deploy also ships the pending
    `board-videos` rule already in `storage.rules`.
  - Until CORS is set, "Add to form" shows a clear error naming the command.

## Calls made by Claude (check these)

- **Over-10 MB phone photos:** the upload page shrinks only files over the
  limit to 2400 px on the long side (the Edit photos save limit) as a JPEG
  before sending; everything else is sent untouched. Shrinking isn't
  "editing" in the non-goal sense.
- **Inbox cleanup after saving:** the candidate save comes first. If
  deleting the submission then fails, it is retried once; if it still fails
  the submission stays in the inbox marked "already added", and the admin
  can delete it by hand.

## Left to the builder

- Exact route, component and file names; how the inbox is laid out
  (modal vs panel) as long as it matches the existing Records styling.
- QR generation: a small, already-common library or an inline generator.
- Whether the upload page uploads files in parallel or one at a time.
- Unit-test the pure parts (code generation, submission validation,
  submission → Add form row mapping), plus one browser check. Saves need the
  real admin; the throwaway-account method from CLAUDE.md covers the public
  upload path only after rules are deployed.
