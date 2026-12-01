# Help page: design

**Why:** a new admin taking over needs to run an interview day alone, without asking.

**Goals:** one page at `/admin/help`, linked in the admin sidebar under Settings.
Text only, short and direct: numbered steps, no essays.

**Sections:**
1. Signing in
2. Adding candidates (by hand, from the upload link inbox, Edit photos)
3. Records: edit, reorder, delete
4. Announcements
5. Visual Board: editing, Publish, key shortcuts (short table)
6. Settings: Live Board options, upload link
7. Common questions (candidate missing from TV, Save button greyed out, upload link not working, changes not on TV)

**Non-goals:** screenshots, "?" links on other pages, first-login tour, search.

**Approaches:** A, one static page (picked: one file, easy to update).
B, page plus "?" links on every page (more files; add later if needed).
C, guided tour (new dependency, fragile).

**Builder's calls:** wording is checked against the real UI labels in the code;
styled with the existing admin page classes; contents list at the top links to each section.
