import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Eye, PencilLine } from 'lucide-react';

import { subscribeBoardHistory, subscribeBoardLayout, subscribeDraftLayout } from '../lib/boardLayout';
import { BOARDS, BOARD_LABELS, historyForBoard, layoutKey } from '../lib/boards';

const when = (iso) =>
  new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Manila',
  }).format(new Date(iso));

/* Settings > Board status: per board, when it last went live and whether the
   draft holds changes that aren't live yet, with links to open each. */
export default function BoardStatusPanel({ liveBoard }) {
  const [history, setHistory] = useState([]);
  useEffect(() => subscribeBoardHistory(setHistory), []);

  return (
    <>
      {BOARDS.map((board) => (
        <BoardRow
          key={board}
          board={board}
          lastPublish={historyForBoard(history, board)[0]?.publishedAt}
          onTv={liveBoard === board}
        />
      ))}
      <a className="secondary-button board-status-tv" href="/visual" target="_blank" rel="noreferrer">
        <ExternalLink size={13} />
        Open the TV board
      </a>
    </>
  );
}

function BoardRow({ board, lastPublish, onTv }) {
  const [draft, setDraft] = useState(null);
  const [published, setPublished] = useState(null);
  useEffect(() => subscribeDraftLayout((l) => setDraft(layoutKey(l)), board), [board]);
  useEffect(() => subscribeBoardLayout((l) => setPublished(layoutKey(l)), board), [board]);
  const loaded = draft !== null && published !== null;
  const changed = loaded && draft !== published;

  return (
    <div className="settings-option board-status-row">
      <span>
        <strong>
          {BOARD_LABELS[board]}
          {onTv && <span className="board-status-pill">On the TV</span>}
        </strong>
        <small>
          {lastPublish ? `Last published ${when(lastPublish)} (Philippine time).` : 'No publish on record.'}{' '}
          {loaded && (changed ? 'The draft has changes that are not live yet.' : 'The draft matches the live board.')}
        </small>
      </span>
      <span className="board-status-actions">
        {changed && <span className="board-status-dot" title="Unpublished changes" />}
        <a className="secondary-button" href={`/admin/visual-board/preview?board=${board}`} target="_blank" rel="noreferrer">
          <Eye size={13} />
          Preview draft
        </a>
        <Link className="secondary-button" to={`/admin/visual-board?board=${board}`}>
          <PencilLine size={13} />
          Edit
        </Link>
      </span>
    </div>
  );
}
