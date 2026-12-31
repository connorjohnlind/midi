import { type LineCells, STEPS } from "@connorjohnlind/midi";
import { useRef } from "react";
import { LEVELS, levelAt, levelOfCell, setLevel } from "../actions.ts";
import { dragOn, useLoopStep } from "./shared.tsx";

const TOP = LEVELS.length - 1;

/** The chosen line, to draw how loud each step is. */
export const Loudness = ({ cells }: { cells: LineCells["cells"] }) => {
  const step = useLoopStep(cells.length);
  const strokes = useRef(0);
  const rows = Array.from({ length: Math.ceil(cells.length / STEPS) }, (_, row) => row * STEPS);
  return (
    <div className="loudness">
      {rows.map((from) => (
        <div
          key={from}
          className="loud-row"
          {...dragOn(({ x, y, isFirst }) => {
            if (isFirst) strokes.current++;
            const at = from + Math.min(STEPS - 1, Math.floor(x * STEPS));
            // The lowest part of a column is silence, and the rest is the three levels.
            const level = LEVELS[y < 0.12 ? 0 : Math.min(TOP, 1 + Math.floor(((y - 0.12) / 0.88) * TOP))];
            if (at < cells.length && levelAt(at) !== level) setLevel(at, level, `stroke ${strokes.current}`);
          })}
        >
          {cells.slice(from, from + STEPS).map((cell, i) => {
            const at = from + i;
            const level = levelOfCell(cell);
            const change = (by: number) => setLevel(at, LEVELS[Math.max(0, Math.min(TOP, LEVELS.indexOf(level) + by))]);
            return (
              <div
                key={at}
                className={`loud-step${at === step ? " now" : ""}`}
                role="slider"
                tabIndex={0}
                aria-label={`Step ${at + 1}`}
                aria-valuemin={0}
                aria-valuemax={TOP}
                aria-valuenow={LEVELS.indexOf(level)}
                aria-valuetext={level === "off" ? "silent" : level}
                onKeyDown={(event) => {
                  const by = { ArrowUp: 1, ArrowDown: -1 }[event.key];
                  if (!by) return;
                  event.preventDefault();
                  change(by);
                }}
              >
                <i className={level} />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};
