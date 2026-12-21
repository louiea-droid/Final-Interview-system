# Bulletin box: all birthdays on one slide (short design)

## Intent
On the Bulletin board's big box, everyone with a birthday today should appear together on one slide,
with the layout adapting to how many there are, instead of one person every few seconds.

## Approaches
- A. Every box groups birthdays automatically; small boxes page through ~4 at a time.
- **B. A per-box switch "Show all birthdays together" (picked by the user).**
- C. Group only in boxes above a fixed size; the rule is invisible to the admin.

B gives the admin control per box at the cost of one checkbox.

## Design
- **Setting:** a Bulletin box gets `groupBirthdays` (boolean, kept by `normalizeBulletins`). When it's missing,
  the box counts as on if it is wide (the same `wide` test BulletinBox already uses) and off otherwise, so the big
  box groups and the narrow side boxes keep cycling with no migration. Once ticked or unticked, the stored value wins.
- **Editor:** under "Shows" in the Bulletin box panel, a checkbox "Show all birthdays together", only while
  Birthdays is ticked.
- **Items:** `bulletinItems` takes the option. When on and there is at least one birthday, the birthdays become
  one item `{ type: 'birthdays', id: 'birthdays', people: [{ person, label }] }` in the birthdays' place in the
  cycle. Everything else is unchanged. It is shown for the box's usual seconds (or stays if it is the only item).
- **Layout:** a heading "🎂 Happy birthday!" above a grid of people (photo or initial, name, department tag,
  and the Saturday/Sunday label on a Friday). Columns and rows are chosen from the count and the box's
  shape to keep the cells as large as possible; photo and text sizes scale with the cell size, using the same
  board-px sizing as today. One person looks like today's single slide.
- **Sample:** in the editor, a box with grouping on and no birthdays shows three sample celebrants.
- **TV rotation timing** (RotationPanel's count of items) counts the group as one item; it already counts
  `bulletinItems`, so this follows for free.

## Non-goals
- New hires stay one at a time (not asked for).
- No paging: with grouping on, everyone shows at once, however many there are.

## Left to the builder
- The exact grid sizing maths, kept in a pure helper with a node test.
