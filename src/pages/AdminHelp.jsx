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
      'For each person, fill in the name, course, interview date and photo. You can drop a photo onto the photo box. Click Add another candidate for more.',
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
      'Edit (on a date) changes that group: names, courses, photos. Click Save Changes.',
      'Drag a row by its grip to change the order on the board.',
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
      'To copy something to the other board, select it, press Ctrl+C, switch boards, and press Ctrl+V. (Card slots stay on the Welcome board.)',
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
      'Untick "Show on Welcome board" on the Hired page to keep a hire off the TV.',
      'A starter appears on the Welcome board only on their start date (Philippine time), from midnight to midnight. The dashboard card "Starting today" counts them.',
      'In Visual Board, use the "Candidate board | Welcome board" switch to edit either one. The board marked "Live" is the one on the TV. Each board has its own Publish and History. On the Welcome board each starter\'s card is its own card slot (Card 1, Card 2 and so on in Layers): drag and resize each one anywhere. Slot 1 shows the first starter, slot 2 the second; add more with "Add card slot". In the Cards section, "Arrange slots" lays them out as a Row or Grid or centres them; "Who goes where" sorts by name or department; you can turn on a "+N more" last card, centring on the TV when some slots are empty, an Entrance animation, and name bars coloured by department. Select one card to pin a person to it ("Shows") or give it its own look (frame colour, sizes). To have the cards scroll inside a box instead, tick "Scroll cards (carousel)" in the Cards section. When nobody starts today, the editor shows sample cards so you can still design; the TV shows the empty message instead.',
      'The first time you open the Welcome board it starts as a copy of the candidate board\'s look, with the heading "Welcome to the team".',
      'The TV shows one board at a time. Choose it in Settings > TV board: click "Show on TV" on the board you want.',
    ],
  },
  {
    id: 'settings',
    title: 'Settings',
    steps: [
      'TV board has a card for each board. The one on the TV says "On the TV"; click "Show on TV" on the other card to switch.',
      'TV board switches apply to every screen straight away; there is no Save.',
      '"Hide the candidate box when nobody is listed" hides the empty box.',
      '"Hide candidates after their interview date" hides them at the end of their interview day (Philippine time), or at the time you set.',
      'The sun/moon switch in the sidebar changes this admin panel\'s theme only. The TV board is always dark.',
      'Each board card shows when it was last published and "Unpublished changes" when its draft has changes that are not live yet. "Preview draft" opens the draft; "Open the TV board" opens what the TV shows.',
      'Header clocks picks the two time zones in the top bar and their labels. This is saved in this browser only.',
      'Backups: "Export CSV" downloads every candidate as a spreadsheet. The board buttons download a board\'s draft as a file; "Restore from file" puts one back into that board\'s draft (not the TV), then you Publish.',
      'Account > "Send reset email" emails you a link to choose a new password.',
    ],
  },
];

const QUESTIONS = [
  ['A candidate isn\'t on the TV.', 'Check their date group is Shown in Interviews, and that "Hide candidates after their interview date" (Settings) hasn\'t hidden them.'],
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
