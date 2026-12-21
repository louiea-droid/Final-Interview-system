import { useEffect, useMemo, useState } from 'react';

import { subscribeBoardLayout } from '../lib/boardLayout';
import { BOARDS, BOARD_LABELS } from '../lib/boards';
import { bulletinItems, groupsBirthdays } from '../lib/bulletin';
import { nowKey } from '../lib/candidateVisibility';
import { subscribeAlbums, subscribeAnnouncements, subscribeCandidates, subscribeStaff } from '../lib/firebaseBackend';
import NumberField from './NumberField';

/*
 * Settings > TV board > "Take turns": which boards the TV cycles through and
 * for how long each. Saves on every change, like the other board switches.
 */
export default function RotationPanel({ rotation, onChange }) {
  const steps = rotation.steps;
  const seconds = (board) => steps.find((step) => step.board === board)?.seconds;

  function setStep(board, on, value) {
    const next = BOARDS.flatMap((name) => {
      if (name === board) return on ? [{ board, seconds: value ?? seconds(board) ?? 30 }] : [];
      const step = steps.find((s) => s.board === name);
      return step ? [step] : [];
    });
    onChange({ ...rotation, steps: next });
  }

  return (
    <label className="settings-option settings-option-check" htmlFor="board-setting-rotation">
      <input
        id="board-setting-rotation"
        type="checkbox"
        className="settings-checkbox"
        checked={rotation.enabled}
        onChange={(event) => onChange({ ...rotation, enabled: event.target.checked })}
      />
      <span>
        <strong>Take turns</strong>
        <small>The TV switches between boards, skipping a board with nothing to show.</small>
        {rotation.enabled && (
          /* only the inputs here react to clicks: the rest of the rows mustn't flip "Take turns" */
          <span className="rotation-steps" onClick={(event) => event.target.tagName !== 'INPUT' && event.preventDefault()}>
            {BOARDS.map((board) => {
              const on = seconds(board) !== undefined;
              return (
                <span key={board} className="rotation-step">
                  <input
                    type="checkbox"
                    className="settings-checkbox"
                    aria-label={`Include the ${BOARD_LABELS[board]}`}
                    checked={on}
                    disabled={on && steps.length === 1}
                    onChange={(event) => setStep(board, event.target.checked)}
                  />
                  <span>{BOARD_LABELS[board]}</span>
                  {on && (
                    <>
                      <NumberField
                        className="form-input rotation-seconds"
                        aria-label={`Seconds for the ${BOARD_LABELS[board]}`}
                        value={seconds(board)}
                        decimals={0}
                        min={10}
                        max={600}
                        onCommit={(value) => setStep(board, true, Math.round(Math.min(600, Math.max(10, value))))}
                      />
                      <span>s</span>
                    </>
                  )}
                </span>
              );
            })}
            <CycleNotes steps={steps} />
          </span>
        )}
      </span>
    </label>
  );
}

/* "Bulletin board: 30 s shows about 3 of 9 items per turn" when a board's
   turn is shorter than its longest box cycle (items × seconds per item). */
function CycleNotes({ steps }) {
  const [layouts, setLayouts] = useState({});
  const [staff, setStaff] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [albums, setAlbums] = useState([]);
  const boards = steps.map((step) => step.board).join(',');
  useEffect(() => {
    const stops = boards.split(',').map((board) => subscribeBoardLayout((layout) => setLayouts((all) => ({ ...all, [board]: layout })), board));
    return () => stops.forEach((stop) => stop());
  }, [boards]);
  useEffect(() => subscribeStaff(setStaff), []);
  useEffect(() => subscribeCandidates(setCandidates), []);
  useEffect(() => subscribeAnnouncements(setAnnouncements), []);
  useEffect(() => subscribeAlbums(setAlbums), []);

  const notes = useMemo(() => {
    const data = { staff, candidates, announcements, albums };
    const now = nowKey();
    return steps.flatMap(({ board, seconds }) => {
      const boxes = (layouts[board]?.bulletins ?? [])
        .filter((box) => box.visible !== false)
        .map((box) => ({ count: bulletinItems(box.shows, data, now, groupsBirthdays(box)).length, each: box.seconds }))
        .filter((box) => box.count * box.each > seconds);
      if (!boxes.length) return [];
      const longest = boxes.reduce((a, b) => (b.count * b.each > a.count * a.each ? b : a));
      const shown = Math.max(1, Math.floor(seconds / longest.each));
      return [`${BOARD_LABELS[board]}: ${seconds} s shows about ${shown} of ${longest.count} items per turn. Boxes continue where they left off.`];
    });
  }, [steps, layouts, staff, candidates, announcements, albums]);

  return notes.map((note) => (
    <small key={note} className="rotation-note">{note}</small>
  ));
}
