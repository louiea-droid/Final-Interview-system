# Private data, interview time, notes, anniversaries (approved in chat 2026-12-29)

**Why:** anyone could read every candidate, hire and birthday from Firestore. Other people use the `/visual`
link, so the board must keep working with no sign-in.

## Approaches
- **A. The TV signs in with a view-only account.** Smallest, but the public link stops working. Ruled out.
- **B. A public copy (picked).** The board reads one document, `publicBoard/data`; everything else about people is admin-only.
  - Rebuilding the copy inside every save: many places to forget.
  - **Rebuilding it from the admin shell (picked):** `usePublicBoardSync` in AdminLayout watches candidates, staff and
    board settings and writes the copy when it changes. One place.
  - A Cloud Function: would need no open admin page, but adds a server.

## 1. Public copy
- Holds the people the board shows now, plus hires, birthdays and anniversaries of the next 30 days, by a field whitelist.
- Only server-confirmed snapshots count, so an offline start or a refused save can never blank the board.
- Admin-only: candidates, staff, drafts, templates, history. Public: announcements, albums, published layouts, board
  settings, announcement style, departments. Storage: public `get`, admin-only `list`.
- Known limit: with no admin open for 30 days, new birthdays and hires stop appearing.
- Order to go live: deploy hosting, open admin once, deploy rules.

## 6. Interview time
Optional `interview_time` ("HH:MM", Manila) in Add and Edit; "Sort by time" per day; with "hide past candidates" on, a
timed person leaves 60 minutes after it; `layout.candidates.showTime` (off by default, Candidate board only).

## 7. Notes and rating
`notes` (text) and `rating` (1-5) on the candidate, in the Edit form. Never in the public copy. Not to be used before the rules are deployed.

## 8. Work anniversaries
Optional `start_date` on staff: typed, imported by CSV, or taken from the hire. Bulletin kind `anniversaries`, off until
ticked, "2 years with us", weekend ones on Friday.

**Out of scope:** splitting AdminVisualBoard.jsx.
