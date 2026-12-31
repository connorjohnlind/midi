import { STEPS } from "@connorjohnlind/midi";
import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import { useRef } from "react";
import {
  canMove,
  clearHits,
  LEVELS,
  levelAt,
  levelOfCell,
  moveHits,
  setLength,
  setLevel,
  setPad,
  solo,
  shapeAll,
} from "../actions.ts";
import { drums, linesNow, lineUp, padOf } from "../drums.ts";
import { dragOn, Stepper, useChosenName, useLoopStep } from "./shared.tsx";

const BARS = [1, 2, 3, 4].map((bars) => ({ value: String(bars * STEPS), label: bars === 1 ? "1 bar" : String(bars) }));
const PADS = Array.from({ length: 16 }, (_, pad) => ({ value: pad, label: `Pad ${pad + 1}` }));
const TOP = LEVELS.length - 1;

/** Put hits where you want them, as loud as you want them. */
export const WritePage = () => {
  const { parts, chosen } = useValue(drums);
  const isAlone = parts.length > 1 && parts.every(({ muted }, i) => muted === (i !== chosen));
  const name = useChosenName();
  const lines = linesNow();
  const { cells } = lines[chosen];
  const step = useLoopStep(cells.length);
  const strokes = useRef(0);
  const areEven = lines.every((line) => line.cells.length === cells.length);
  const rows = Array.from({ length: Math.ceil(cells.length / STEPS) }, (_, row) => row * STEPS);
  return (
    <div className="page">
      <div className="line-row">
        <strong>{name}</strong>
        <Button type="button" variant="ghost" aria-pressed={isAlone} onClick={() => solo(chosen)}>
          Solo
        </Button>
        <Select
          hideLabel
          label="Pad"
          options={PADS}
          value={padOf(parts[chosen])}
          onValueChange={(pad) => setPad(chosen, pad)}
        />
      </div>
      <h2>Drag up for louder, and down to silence</h2>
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
              const change = (by: number) =>
                setLevel(at, LEVELS[Math.max(0, Math.min(TOP, LEVELS.indexOf(level) + by))]);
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
      <div className="page-row two">
        <Stepper
          label="length"
          text={`${cells.length} steps`}
          less={{
            label: "One step shorter",
            sign: "−",
            isOff: cells.length < 2,
            onClick: () => setLength(cells.length - 1),
          }}
          more={{
            label: "One step longer",
            sign: "+",
            isOff: cells.length > 63,
            onClick: () => setLength(cells.length + 1),
          }}
        />
        <Toggle
          options={BARS}
          value={String(cells.length)}
          onValueChange={(next) => setLength(Number(next))}
          ariaLabel="Length in bars"
          uniformWidth
          fullWidth
        />
      </div>
      <div className="page-row four">
        <Button
          type="button"
          variant="ghost"
          aria-label="Move hits earlier"
          disabled={!canMove(-1)}
          onClick={() => moveHits(-1)}
        >
          ← Move
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-label="Move hits later"
          disabled={!canMove(1)}
          onClick={() => moveHits(1)}
        >
          Move →
        </Button>
        <Button type="button" variant="ghost" disabled={areEven} onClick={lineUp}>
          Line up
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            shapeAll(false);
            clearHits();
          }}
        >
          Clear
        </Button>
      </div>
    </div>
  );
};
