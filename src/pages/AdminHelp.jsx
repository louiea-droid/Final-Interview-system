import { EDITOR_SHORTCUTS } from '../lib/editorShortcuts';

/* A plain guide for a new admin. Button names here must match the real UI. */
const SECTIONS = [
  {
    id: 'sign-in',
    title: 'Signing in',
    steps: [
      'Go to /admin/login and sign in with your admin email and password.',
      'Only admin accounts listed in the security rules can make changes. Anyone else can view, not edit.',
      'Sign Out is in Settings, under Account.',
      'Press Ctrl+K (or click Search at the top) to jump to any page, run an action such as Add candidate, or find a candidate by name.',
    ],
  },
  {
    id: 'add',
    title: 'Adding candidates',
    steps: [
      'Open Interviews and click Add Candidate.',
      'For each person, fill in the name, course, interview date and photo. "Add a time" is optional. If the name is already on the list, a note says so; you can still add them. You can drop a photo onto the photo box. Click Add another candidate for more.',
      'A photo named like "JUAN DELA CRUZ - BS NURSING.png" fills the Name and Course boxes for you.',
      'Click Edit photos. Each photo gets its background removed; check it, fix it with Clean edges, Remove specks or the Brush, or tick Keep original. Click Done. A PNG that already has a see-through background (cut out in Canva, Photos and the like) skips the removal and comes with Keep original ticked.',
      'Click Add Candidate (or Add N Candidates) to save. It stays greyed out until every photo has been edited.',
    ],
  },
  {
    id: 'uploads',
    title: 'Photos from the upload link',
    steps: [
      'In Settings > Upload link, click Create upload link, then Copy the link or Download QR and send it out.',
      'People open it on their phone and send their photo, name and course.',
      'Their photos wait in Interviews > New uploads. Tick the ones you want and click Add to form, then finish as in "Adding candidates".',
      'Switch off "Accept photos through this link" to stop uploads. Make a new link stops the old link and QR for good.',
    ],
  },
  {
    id: 'records',
    title: 'Editing candidates',
    steps: [
      'Interviews lists candidates by interview date.',
      'Edit (on a date) changes that group: names, courses, photos, interview times, and private notes with a 1 to 5 rating (only admins see those). Click Save Changes.',
      'Drag a row by its grip to change the order on the board.',
      '"Sort by time" (on a date where someone has an interview time) puts that day in time order; people without a time go last.',
      'The Shown/Hidden switch on a date hides that whole group from the board.',
      'The bin icon deletes one candidate. Click Undo on the message that pops up if it was a mistake.',
      'Tick the boxes beside names (or the box on a date to tick the whole group). A bar appears at the bottom: Set status, Move to date, Show on board, Hide from board, Mark as hired (one start date and department for everyone ticked) or Delete. Set status leaves hired people as Hired.',
      'Calendar (next to List) shows each day\'s number of interviews. Click a day to see its candidates.',
    ],
  },
  {
    id: 'announcements',
    title: 'Announcements',
    steps: [
      'Open Announcements and type the message. The Preview beside it shows the TV banner with your text as you type. To post it later, click Schedule and pick a time.',
      'Click Post announcement (or Schedule announcement). It shows in the board\'s announcement strip, taking turns with the others.',
      '"Show in" picks where it appears: Strip (the announcement strip), Bulletin (a big card in Bulletin boxes showing Company news) or Both. With Bulletin or Both you can add a Headline (up to 60 characters) and a Photo (Add photo, Crop, Remove); the Preview shows the Bulletin card too. Each announcement in the list is tagged Strip, Bulletin or Strip + Bulletin. Announcements made before the Bulletin board stay in the strip only.',
      'The "Event photos" tab (top of the Announcements page) holds photo albums. New album: give it a title, an optional "Show until" date, and drop in photos (or click to choose). Use the arrows under a photo to change the order and × to remove it, then Save. Each album plays in Bulletin boxes that show Event photos (up to 8 photos per album). The switch takes an album off the board without deleting it; albums past their date move under "Ended".',
      '"Banner style" on the Preview opens the banner\'s look: font, size, colours, icon and seconds per message. Changes save as you make them.',
      'All announcements groups them into On the TV now, Scheduled and Off. Use the switch to take one off the TV without deleting it, the pencil to edit it, or the bin to remove it.',
    ],
  },
  {
    id: 'board',
    title: 'Visual Board',
    steps: [
      'Open Visual Board. Click to select, drag to move, drag a handle to resize or rotate, double-click text to edit it.',
      'The left tabs add things: Elements, Text (including live clocks under Clocks), Uploads (photos and videos), Icons. Layers lists everything on the board.',
      'Changes save to your draft as you go. Nothing reaches the TV until you click Publish (a gold dot means unpublished changes).',
      'Preview shows the draft as the TV will. History restores an earlier published version into the draft.',
      'Export PNG saves the board as a picture for sharing.',
      'Templates > Save as template keeps the current layout for later. Each board has its own templates: "Apply a template" lists only the board you are on (Apply has an Undo in its message). Double-click a name (or the pencil) to rename it, and "Copy to…" puts a copy on another board. Templates saved before boards had their own lists show under "Older templates" on every board; "Keep here" moves one to the board you are on.',
      'To copy something to the other board, select it, press Ctrl+C, switch boards, and press Ctrl+V. (Card slots stay on the Welcome board.)',
      'On the Candidate board, "Show interview times on the cards" (Cards section) adds each person\'s time under their course.',
      'View > Preview a date shows the canvas as it will look tomorrow or on the next interview day (or start date). A gold badge says which day; click Back to today. The TV is not affected.',
      'If the TV loses its internet connection it keeps showing the board, with a small gold dot in the bottom-right corner until it reconnects.',
    ],
  },
  {
    id: 'hiring',
    title: 'Hiring and the Welcome board',
    steps: [
      'In Interviews, click "Mark as hired" on a candidate. Pick the "Start date" and the "Department" (both are needed), then click Save. Hired candidates show "Edit hire" instead. The same button is next to Status in the Edit form.',
      'To change the department list, go to Settings > Departments. Click a name to rename it (everyone hired in it moves to the new name), use the two colour boxes to set its tag colour and text colour (the name box shows the result), use the bin to remove one, or type a name and click Add.',
      'The Hired page (sidebar) lists everyone you hired. "Starting today" shows those whose start date is today; "All hires" shows the rest. Use "Edit hire" or "Undo hire" on a row to change it.',
      'Untick "Show on Welcome & Bulletin boards" on the Hired page to keep a hire off the TV (both the Welcome board and the New hires on the Bulletin board).',
      'A starter appears on the Welcome board only on their start date (Philippine time), from midnight to midnight. The dashboard card "Starting today" counts them.',
      'In Visual Board, use the "Candidate board | Welcome board" switch to edit either one. The board marked "Live" is the one on the TV. Each board has its own Publish and History. On the Welcome board each starter\'s card is its own card slot (Card 1, Card 2 and so on in Layers): drag and resize each one anywhere. Slot 1 shows the first starter, slot 2 the second; add more with "Add card slot". In the Cards section, "Arrange slots" lays them out as a Row or Grid or centres them; "Who goes where" sorts by name or department; you can turn on a "+N more" last card, centring on the TV when some slots are empty, an Entrance animation, and name bars coloured by department. Select one card to pin a person to it ("Shows") or give it its own look (frame colour, sizes). To have the cards scroll inside a box instead, tick "Scroll cards (carousel)" in the Cards section. When nobody starts today, the editor shows sample cards so you can still design; the TV shows the empty message instead.',
      'The first time you open the Welcome board it starts as a copy of the candidate board\'s look, with the heading "Welcome to the team".',
      'The TV shows one board at a time. Choose it in Settings > TV board: click "Show on TV" on the board you want.',
      'Or let the TV take turns: tick "Take turns" in Settings > TV board, tick the boards to include and set the seconds for each (10 to 600). A board with nothing to show (nobody listed, no birthdays or news today) is skipped. If a board\'s turn is shorter than one full round of a Bulletin box, Settings says roughly how many items each turn shows; the boxes carry on where they stopped next turn. While taking turns, the "Show on TV" buttons are replaced by a note.',
    ],
  },
  {
    id: 'bulletin',
    title: 'Bulletin board',
    steps: [
      'The Bulletin board is a third board for the TV, for staff walking past: birthdays, new hires, company news and event photos. Open it in Visual Board with the "Candidate board | Welcome board | Bulletin board" switch.',
      'The first time you open it, it starts with a big box on the left (company news and event photos) and two boxes on the right (Birthdays and New hires). Move and resize them like anything else.',
      'Each box is a "Bulletin box" (Elements tab). Select one and use "Shows" to tick what it cycles through: Birthdays, Work anniversaries (off until you tick it), New hires, Company news, Event photos. "Seconds per item" sets how long each one stays. With Birthdays ticked, "Show all birthdays together" puts everyone celebrating on one slide, sized to fit (on by default for big boxes, off for small ones). The "Birthday title" section changes the "🎂 Happy birthday!" heading for that box (leave the text empty for no heading) and its font, weight, size, colour, italic/underline, case, shadow and letter spacing. "Birthday date" picks how the date reads (Dec 19, December 19, 19 Dec, 12/19, or hidden) and gives it its own look the same way. "Reset look" goes back to the default. To swap the big box and a side box, change what each one shows, or drag them.',
      'You can also add a Bulletin box to the Candidate or Welcome board, for example a small birthday box next to the candidates.',
      'Birthdays come from the Birthdays page and show all day on the birthday (Philippine time). On Fridays, Saturday and Sunday birthdays show too, marked with the day. Work anniversaries follow the same rule and start one year after the start date. New hires show for their first 7 days, from the Hired page.',
      'A box with nothing to show stays off the TV. In the editor it shows sample items with a "Sample" badge so you can still design it. View > Preview a date shows another day\'s birthdays and new hires.',
    ],
  },
  {
    id: 'staff',
    title: 'Birthdays page',
    steps: [
      'The Birthdays page (sidebar) lists everyone in the company. Their birthdays show on the Bulletin board on the day. Only the month and day are kept, so no ages are shown.',
      'Click "Add person" to add someone: Name, Department, Birthday (month and day), Start date (optional, for work anniversaries), and a Photo you can Crop.',
      'Click "Import spreadsheet" to add many people at once. Save your spreadsheet as CSV with the columns name, department, birthday and start date. People already listed are matched by name and updated; empty cells never erase anything. Birthdays like 3/5, Mar 5 or Excel\'s 5-Mar all work. Anything to check (a line with no name, a birthday that can\'t be read) is listed before you click Import; a person whose birthday can\'t be read is still added, without one.',
      'When you mark someone as hired, they are added to the Birthdays page automatically (or linked to the entry with the same name, if you imported them already); add their birthday afterwards. "Edit hire" only changes their department there, never the name or photo you set on the Birthdays page. "Undo hire" removes their Birthdays entry only if nobody has changed it since. "Add hired people" adds people you hired before this list existed.',
      'Use "No birthday yet" to find people still missing a birthday. Tick "Archived" on someone who has left to keep them off the board without deleting them.',
    ],
  },
  {
    id: 'settings',
    title: 'Settings',
    steps: [
      'TV board has a card for each board. The one on the TV says "On the TV"; click "Show on TV" on the other card to switch (or tick "Take turns" to cycle through the boards).',
      'TV board switches apply to every screen straight away; there is no Save.',
      '"Hide the candidate box when nobody is listed" hides the empty box.',
      '"Hide candidates after their interview date" hides them at the end of their interview day (Philippine time), or at the time you set. Someone with an interview time leaves 60 minutes after it instead.',
      'The sun/moon switch in the sidebar changes this admin panel\'s theme only. The TV board is always dark.',
      'Each board card shows when it was last published and "Unpublished changes" when its draft has changes that are not live yet. "Preview draft" opens the draft; "Open the TV board" opens what the TV shows.',
      'Header & sidebar picks the two time zones in the top bar and their labels. "Auto-collapse the sidebar" keeps the sidebar as a slim row of icons that opens while your mouse is on it, moving the page aside (the Collapse button is hidden while it is on). Both are saved in this browser only.',
      'Backups: "Export CSV" downloads every candidate as a spreadsheet. The board buttons download a board\'s draft as a file; "Restore from file" puts one back into that board\'s draft (not the TV), then you Publish.',
      'Account > "Change password" sets a new password (it asks for the current one first). "Change email" emails a confirmation link to the new address; your sign-in email changes once you click it, and your admin rights stay the same. "Send reset email" emails you a link to choose a new password, for when you have forgotten it.',
    ],
  },
];

const QUESTIONS = [
  ['A candidate isn\'t on the TV.', 'Check their date group is Shown in Interviews, and that "Hide candidates after their interview date" (Settings) hasn\'t hidden them.'],
  ['New birthdays or hires stopped showing on the TV.', 'Open the admin panel once. The TV is given the next 30 days each time an admin page is open, so it runs out if nobody opens it for a month.'],
  ['My board changes aren\'t on the TV.', 'Click Publish in the Visual Board editor. Edits only change the draft until then.'],
  ['Add Candidate is greyed out.', 'Click Edit photos and finish every photo (press Done).'],
  ['The upload page says "This link is closed".', 'Turn on "Accept photos through this link" in Settings > Upload link. If you made a new link, send the new one.'],
  ['I get "check that you are signed in as an admin".', 'Your account isn\'t an admin in the security rules. Ask whoever manages the Firebase project to add your account.'],
  ['I broke the board layout.', 'Ctrl+Z undoes. To go back further, use History to restore a published version, or ⋯ > Reset board to default.'],
  ['The TV shows an old board.', 'Refresh the TV page (/visual). It follows changes live, but a refresh fixes a dropped connection.'],
];

export default function AdminHelp() {
  return (
    <div className="help-page">
      <header className="dashboard-header">
        <div>
          <p className="greeting-subtitle">How to run the interview board, step by step.</p>
        </div>
      </header>

      <nav className="panel help-contents" aria-label="Help contents">
        {SECTIONS.map(({ id, title }) => <a key={id} href={`#${id}`}>{title}</a>)}
        <a href="#shortcuts">Editor shortcuts</a>
        <a href="#questions">Common questions</a>
      </nav>

      {SECTIONS.map(({ id, title, steps }) => (
        <section key={id} id={id} className="panel help-section">
          <h2 className="panel-title">{title}</h2>
          <ol>{steps.map((step) => <li key={step}>{step}</li>)}</ol>
        </section>
      ))}

      <section id="shortcuts" className="panel help-section">
        <h2 className="panel-title">Editor shortcuts</h2>
        <dl className="help-shortcuts">
          {EDITOR_SHORTCUTS.map(({ keys, action }) => (
            <div key={keys}><dt>{keys}</dt><dd>{action}</dd></div>
          ))}
        </dl>
      </section>

      <section id="questions" className="panel help-section">
        <h2 className="panel-title">Common questions</h2>
        {QUESTIONS.map(([q, a]) => (
          <div key={q} className="help-question"><strong>{q}</strong><p>{a}</p></div>
        ))}
      </section>
    </div>
  );
}
