import { cellFor, pitchCount, pitchOf, type Knobs, type Row } from "@connorjohnlind/midi/engine";
import { type KeyboardEvent, type PointerEvent, useRef } from "react";

const PIXELS_PER_PITCH = 10;
const TAP_PIXELS = 5;

type NotesLaneProps = {
  row: Row;
  knobs: Knobs;
  length: number;
  /** The cell being read, and whether it sounds. */
  current: number | null;
  sounding: boolean;
  /** `isMore` while one drag goes on, so it can be undone as one. */
  onChange: (row: Row, isMore: boolean) => void;
};

/** The row of notes. Drag a cell to change its pitch, or tap it to pin it. */
export const NotesLane = ({ row, knobs, length, current, sounding, onChange }: NotesLaneProps) => {
  const drag = useRef<{ cell: number; y: number; rank: number; moved: boolean; changed: boolean } | null>(null);
  const count = pitchCount(knobs);
  // The row's pitches from low to high, as indexes.
  const ranked = Array.from({ length: count }, (_, i) => i).sort((a, b) => row.pitches[a] - row.pitches[b]);
  const rankOf = (cell: number) => ranked.indexOf(pitchOf(row.cells[cell], count));
  const pins = row.pins ?? [];

  const setRank = (cell: number, rank: number) => {
    const next = ranked[Math.max(0, Math.min(count - 1, rank))];
    if (next === pitchOf(row.cells[cell], count)) return;
    const cells = row.cells.map((value, i) => (i === cell ? cellFor(next, count) : value));
    onChange({ ...row, cells }, drag.current?.changed ?? false);
    if (drag.current) drag.current.changed = true;
  };
  const togglePin = (cell: number) =>
    onChange({ ...row, pins: pins.includes(cell) ? pins.filter((pin) => pin !== cell) : [...pins, cell] }, false);

  const onPointerDown = (event: PointerEvent, cell: number) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { cell, y: event.clientY, rank: rankOf(cell), moved: false, changed: false };
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!drag.current) return;
    const { cell, y, rank } = drag.current;
    const moved = y - event.clientY;
    if (Math.abs(moved) > TAP_PIXELS) drag.current.moved = true;
    if (drag.current.moved) setRank(cell, rank + Math.round(moved / PIXELS_PER_PITCH));
  };
  const onPointerUp = () => {
    if (drag.current && !drag.current.moved) togglePin(drag.current.cell);
    drag.current = null;
  };
  const onKeyDown = (event: KeyboardEvent, cell: number) => {
    const step = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (!step && ![" ", "Enter"].includes(event.key)) return;
    event.preventDefault();
    if (step) setRank(cell, rankOf(cell) + step);
    else togglePin(cell);
  };

  return (
    <div className="notes-lane" role="group" aria-label="Notes">
      {row.cells.slice(0, length).map((_, cell) => {
        const rank = rankOf(cell);
        const pinned = pins.includes(cell);
        const isCurrent = cell === current;
        return (
          <button
            key={cell}
            type="button"
            aria-label={`Note ${cell + 1}, pitch ${rank + 1} of ${count}`}
            aria-pressed={pinned}
            title="Drag to change the pitch, tap to pin"
            className={`${isCurrent ? "now" : ""} ${isCurrent && sounding ? "sounding" : ""} ${pinned ? "pinned" : ""}`}
            onPointerDown={(event) => onPointerDown(event, cell)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => (drag.current = null)}
            onKeyDown={(event) => onKeyDown(event, cell)}
          >
            <i style={{ bottom: `${count === 1 ? 0 : (rank / (count - 1)) * 100}%` }} />
          </button>
        );
      })}
    </div>
  );
};
