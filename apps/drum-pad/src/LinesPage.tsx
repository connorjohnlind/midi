import {
  createValue,
  CYCLE_SETS,
  type WovenLine,
  LONGEST_CYCLE,
  meetsAfter,
  mod,
  type Part,
  STEPS,
  weave,
} from "@connorjohnlind/midi";
import { Button, useValue } from "@connorjohnlind/ui";
import { Icon, SPEAKER_OFF, SPEAKER_ON } from "./components.tsx";
import { useSongStep } from "./hooks.ts";
import "./linesPage.css";
import { knobsChanged, partsByTab } from "./surface.ts";
import { barsText } from "./text.ts";

/** How many steps of each line are drawn. */
const SHOWN = 4 * STEPS;

/** The lines that are shaped together, by name. With none picked, it is all of them. */
const picked = createValue<string[]>([]);

type Row = Part & { id: string };
type Shaped = Row & { line: WovenLine };
/** Read again for every change, because a change can replace the lines. */
const every = (): Row[] =>
  partsByTab().flatMap(({ name, parts }) => parts.map((part, i) => ({ ...part, id: `${name} ${i}` })));
const shaped = (): Shaped[] => {
  const lines = every().filter((part): part is Shaped => part.line !== undefined);
  const chosen = lines.filter(({ id }) => picked.get().includes(id));
  return chosen.length ? chosen : lines.filter(({ muted }) => !muted);
};
/** Changes each of the shaped lines, one after another. */
const shape = (change: (line: WovenLine, i: number) => void) =>
  shaped().forEach(({ id }, i) => change(every().find((part) => part.id === id)!.line!, i));

const shiftTo = (line: WovenLine, steps: number) => line.setShift(mod(steps, line.cycle));

/** Puts the lines in each other's gaps, or on top of each other. */
function fit(how: "apart" | "together") {
  const lines = shaped().map(({ line }) => Array.from({ length: line.cycle }, (_, step) => line.velocityAt(step) > 0));
  const shifts = weave(lines, how);
  shape((line, i) => shiftTo(line, line.shift + shifts[i]));
}

/** Every line of every part, to shape as many as you pick with one gesture. It is the same page on each tab. */
export const LinesPage = () => {
  useValue(knobsChanged);
  const chosen = useValue(picked);
  const step = useSongStep(true);
  const parts = every();
  const lines = shaped().map(({ line }) => line);
  const cycles = lines.map(({ cycle }) => cycle);
  const meets = meetsAfter(cycles);
  return (
    <div className="lines">
      <div className="lines-list">
        {parts.map(({ id, label, muted, setMuted, line }) => (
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
            {line ? <Strip line={line} step={step} /> : <span />}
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
};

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

/** The next bars of a line, with a mark where it starts over. */
const Strip = ({ line, step }: { line: WovenLine; step: number | null }) => {
  const from = step === null ? 0 : Math.floor(step / SHOWN) * SHOWN;
  const steps = Array.from({ length: SHOWN }, (_, i) => from + i);
  return (
    <svg className="strip" viewBox={`0 0 ${SHOWN} 10`} preserveAspectRatio="none" aria-hidden="true">
      {steps.map((at) => {
        const velocity = line.velocityAt(at);
        const x = at - from;
        return (
          <g key={x}>
            {at % line.cycle === 0 && <rect className="start" x={x} width={0.2} height={10} />}
            {velocity > 0 && <rect x={x + 0.1} y={2} width={0.8} height={6} opacity={0.35 + (0.65 * velocity) / 127} />}
          </g>
        );
      })}
      {step !== null && <rect className="now" x={step - from} width={0.3} height={10} />}
    </svg>
  );
};
