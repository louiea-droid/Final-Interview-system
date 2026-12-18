import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, MonitorPlay, PencilLine } from 'lucide-react';

import { subscribeBoardHistory, subscribeBoardLayout, subscribeDraftLayout } from '../lib/boardLayout';
import { BOARDS, BOARD_LABELS, historyForBoard, layoutKey } from '../lib/boards';

const when = (iso) =>
  new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Manila',
  }).format(new Date(iso));

/* Settings > TV board: one card per board - whether it's on the TV (or a
   button to put it there), when it last went live, and whether the draft
   holds changes that aren't live yet. */
export default function BoardStatusPanel({ liveBoard, rotating = false, onShow }) {
  const [history, setHistory] = useState([]);
  useEffect(() => subscribeBoardHistory(setHistory), []);

  return (
    <div className="board-cards">
      {BOARDS.map((board) => (
        <BoardCard
          key={board}
          board={board}
          lastPublish={historyForBoard(history, board)[0]?.publishedAt}
          onTv={!rotating && liveBoard === board}
          rotating={rotating}
          onShow={() => onShow(board)}
        />
      ))}
    </div>
  );
}

function BoardCard({ board, lastPublish, onTv, rotating, onShow }) {
  const [draft, setDraft] = useState(null);
  const [published, setPublished] = useState(null);
  useEffect(() => subscribeDraftLayout((l) => setDraft(layoutKey(l)), board), [board]);
  useEffect(() => subscribeBoardLayout((l) => setPublished(layoutKey(l)), board), [board]);
  const loaded = draft !== null && published !== null;
  const changed = loaded && draft !== published;

  return (
    <div className={`board-card${onTv ? ' is-live' : ''}`}>
      <div className="board-card-head">
        <strong>{BOARD_LABELS[board]}</strong>
        {rotating ? (
          <small className="board-card-hint">Taking turns. Turn off to pick one board.</small>
        ) : onTv ? (
          <span className="board-status-pill">On the TV</span>
        ) : (
          <button type="button" className="secondary-button" onClick={onShow}>
            <MonitorPlay size={13} />
            Show on TV
          </button>
        )}
      </div>
      <small>
        {lastPublish ? `Last published ${when(lastPublish)} (Philippine time)` : 'No publish on record'}
        {loaded && !changed && ' · draft matches live'}
        {changed && <span className="board-status-changes">Unpublished changes</span>}
      </small>
      <span className="settings-actions">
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
