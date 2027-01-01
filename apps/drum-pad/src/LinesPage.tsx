import {
  createValue,
  CYCLE_SETS,
  type WovenLine,
  LONGEST_CYCLE,
  meetsAfter,
  mod,
  STEPS,
  weave,
} from "@connorjohnlind/midi";
import { Button, useValue } from "@connorjohnlind/ui";
import { memo } from "react";
import { Icon, SPEAKER_OFF, SPEAKER_ON } from "./components.tsx";
import { useSongStep } from "./hooks.ts";
import "./linesPage.css";
import { knobsChanged, partsOf } from "./surface.ts";
import { tab } from "./tab.ts";
import { barsText } from "./text.ts";

/** How many steps of each line are drawn. */
const SHOWN = 4 * STEPS;

/** The lines that are shaped together, by name. With none picked, it is all of them. */
const picked = createValue<string[]>([]);

type Shaped = ReturnType<typeof parts>[number] & { line: WovenLine };
const parts = () => partsOf(tab.get());
const shaped = (): Shaped[] => {
  const lines = parts().filter((part): part is Shaped => part.line !== undefined);
  const chosen = lines.filter(({ id }) => picked.get().includes(id));
  return chosen.length ? chosen : lines.filter(({ muted }) => !muted);
};
/** Changes each of the shaped lines, one after another. */
const shape = (change: (line: WovenLine, i: number) => void) =>
  shaped().forEach(({ id }, i) => change(parts().find((part) => part.id === id)!.line!, i));

const shiftTo = (line: WovenLine, steps: number) => line.setShift(mod(steps, line.cycle));

/** Puts the lines in each other's gaps, or on top of each other. */
function fit(how: "apart" | "together") {
  const lines = shaped().map(({ line }) => Array.from({ length: line.cycle }, (_, step) => line.velocityAt(step) > 0));
  const shifts = weave(lines, how);
  shape((line, i) => shiftTo(line, line.shift + shifts[i]));
}

/** Every line of the open tab, to shape as many as you pick with one gesture. */
export const LinesPage = memo(() => {
  useValue(knobsChanged);
  const from = useSongStep(true, SHOWN) ?? 0;
  const all = parts();
  const isHere = all.map(({ id }) => id);
  const chosen = useValue(picked).filter((id) => isHere.includes(id));
  const lines = shaped().map(({ line }) => line);
  const cycles = lines.map(({ cycle }) => cycle);
  const meets = meetsAfter(cycles);
  return (
    <div className="lines">
      <div className="lines-list">
        {all.map(({ id, label, muted, setMuted, line }) => (
          <div key={id} className={muted ? "line muted" : "line"}>
            <button
              type="button"
              className="line-name"
              disabled={!line}
              aria-pressed={chosen.includes(id)}
              onClick={() => picked.set(chosen.includes(id) ? chosen.filter((each) => each !== id) : [...chosen, id])}
            >
              {label}
            </button>
            {line ? <Strip line={line} from={from} /> : <span />}
            <span className="line-cycle">{line?.cycle}</span>
            <button
              type="button"
              className="line-mute"
              aria-label={`Mute ${label}`}
              aria-pressed={muted}
              onClick={() => setMuted(!muted)}
            >
              <Icon path={muted ? SPEAKER_OFF : SPEAKER_ON} />
            </button>
          </div>
        ))}
      </div>
      <p className="lines-text">
        <strong>{chosen.length ? `${lines.length} picked` : "Every line that plays"}</strong>
        {lines.length > 1 && ` · together again after ${meets % STEPS ? `${meets} steps` : barsText(meets / STEPS)}`}
      </p>
      <div className="lines-row" role="group" aria-label="Lengths against each other">
        {CYCLE_SETS.map(({ name, cycles: set }) => (
          <Button
            key={name}
            type="button"
            variant="ghost"
            onClick={() => shape((line, i) => line.setCycle(set[i % set.length]))}
          >
            {name}
          </Button>
        ))}
      </div>
      <div className="lines-row" role="group" aria-label="How the lines fall">
        <Button type="button" variant="ghost" onClick={() => fit("apart")}>
          In the gaps
        </Button>
        <Button type="button" variant="ghost" onClick={() => fit("together")}>
          On each other
        </Button>
      </div>
      <div className="lines-row">
        <Stepper label="Length" onStep={(by) => shape((line) => line.setCycle(within(line.cycle + by)))} />
        <Stepper label="Later" onStep={(by) => shape((line) => shiftTo(line, line.shift + by))} />
      </div>
      <div className="lines-row">
        <Fader label="How much" value={(line) => line.amount} onChange={(line, to) => line.setAmount(to)} />
        <Fader label="How even" value={(line) => line.even} onChange={(line, to) => line.setEven(to)} />
      </div>
    </div>
  );
});

const within = (steps: number) => Math.max(1, Math.min(LONGEST_CYCLE, steps));

type FaderProps = {
  label: string;
  value: (line: WovenLine) => number;
  onChange: (line: WovenLine, to: number) => void;
};
/** Moves every shaped line by as much, from the middle of where they are. */
const Fader = ({ label, value, onChange }: FaderProps) => {
  const values = shaped().map(({ line }) => value(line));
  const middle = values.reduce((sum, each) => sum + each, 0) / Math.max(1, values.length);
  return (
    <label className="lines-fader">
      {label}
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={middle}
        onChange={(event) => {
          const by = Number(event.target.value) - middle;
          shape((line) => onChange(line, Math.max(0, Math.min(1, value(line) + by))));
        }}
      />
    </label>
  );
};

const Stepper = ({ label, onStep }: { label: string; onStep: (by: 1 | -1) => void }) => (
  <div className="lines-stepper" role="group" aria-label={label}>
    <Button type="button" variant="ghost" aria-label={`${label}, less`} onClick={() => onStep(-1)}>
      −
    </Button>
    <span>{label}</span>
    <Button type="button" variant="ghost" aria-label={`${label}, more`} onClick={() => onStep(1)}>
      +
    </Button>
  </div>
);

/** Some bars of a line, with a mark where it starts over. */
const Strip = ({ line, from }: { line: WovenLine; from: number }) => (
  <svg className="strip" viewBox={`0 0 ${SHOWN} 10`} preserveAspectRatio="none" aria-hidden="true">
    {Array.from({ length: SHOWN }, (_, x) => {
      const velocity = line.velocityAt(from + x);
      return (
        <g key={x}>
          {(from + x) % line.cycle === 0 && <rect className="start" x={x} width={0.2} height={10} />}
          {velocity > 0 && <rect x={x + 0.1} y={2} width={0.8} height={6} opacity={0.35 + (0.65 * velocity) / 127} />}
        </g>
      );
    })}
    <Now />
  </svg>
);

/** Where the song is. It is the only part of a strip that is drawn again at every step. */
const Now = () => {
  const step = useSongStep(true);
  return step === null ? null : <rect className="now" x={step % SHOWN} width={0.3} height={10} />;
};
