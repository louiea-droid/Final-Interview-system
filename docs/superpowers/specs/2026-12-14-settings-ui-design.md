# Settings page UI upgrade: design (short)

## Why
Settings is one long scroll of seven full-width boxes. It has no way to jump to a section, it wastes
width (the clocks' label sits far left and its inputs far right), and the two boards appear twice
("Showing on the TV" and "Board status"). The Departments list scrolls inside its box, and hints are
small and faint. The goal is a page that is quick to scan, with no setting moved somewhere new or
behaving differently.

## Approaches
Mockups of all three: `.superpowers/brainstorm/settings-mockups/index.html` (#side, #tabs, #grid).
- **Card grid (picked by the user after seeing the mockups).** A dashboard of cards: most settings
  are visible at once, with less scrolling.
- Side menu + one page: a sticky menu jumps between sections. It was the first pick, but it's a
  longer page.
- Tabs: shortest view, but they hide settings behind clicks.

## Design (matches mockup C)
- **Grid:** two columns, content at most ~960 px wide. Order:
  1. TV board (full width)
  2. Upload link | Header clocks
  3. Departments (full width)
  4. Backups | Account
  Paired cards in a row stretch to the same height. Below ~900 px everything is one column.
- **TV board** (merges "Live Board" and "Board status"):
  - two board cards side by side, Candidate board and Welcome board, with no thumbnails;
  - each card shows its name and the last publish. It also shows whether the draft has unpublished
    changes, and has Preview draft and Edit buttons;
  - the live board's card says "On the TV" and has a green outline. The other card has a "Show on
    TV" button, which replaces the radio buttons;
  - the two Hide options sit below the cards. The custom checkbox stays left of the title (the user's
    earlier choice). The "Leaves the board at" time stays where it is;
  - an "Open the TV board" link.
- **Upload link:** the current panel's content, unchanged, inside a half-width card.
- **Header clocks:** each clock on one compact row: label, time zone, then name.
- **Departments:**
  - a 3-column grid (2 below ~1100 px), with no inner scroll;
  - the name box itself wears the tag's colours, so it is the preview and the separate "Aa" chip goes;
  - the two colour boxes get "Tag colour" and "Text colour" tooltips;
  - when there are more than 12 departments, a filter box narrows the list;
  - Add stays at the bottom.
- **Backups:** the buttons in a single wrapping row.
- **Account:** the email, then Send reset email and Sign Out side by side.
- **Everywhere:**
  - each card has an icon and title, plus a 12 px hint in a lighter grey that's easier to read;
  - the same row style in every card;
  - light mode is covered.

## Non-goals
- No setting's behaviour or storage changes.
- No new settings.
- The sidebar's sun/moon theme switch stays where it is.

## Left to the builder
The exact spacing and colours, as long as they use the existing variables.
