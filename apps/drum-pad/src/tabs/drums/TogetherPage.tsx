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
import { knobsChanged, partsOf } from "../../surface.ts";
import { barsText } from "../../text.ts";

/** How many steps are drawn. */
const SHOWN = 4 * STEPS;

/** The lines that are shaped together, by name. With none picked, it is all of them. */
const picked = createValue<string[]>([]);

type Shaped = ReturnType<typeof parts>[number] & { line: WovenLine };
const parts = () => partsOf("drums");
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

/** Shapes several lines with one gesture: how long they loop against each other, and where their hits fall. */
export const TogetherPage = () => {
  useValue(knobsChanged);
  const all = parts();
  const isHere = all.map(({ id }) => id);
  const chosen = useValue(picked).filter((id) => isHere.includes(id));
  const lines = shaped().map(({ line }) => line);
  const meets = meetsAfter(lines.map(({ cycle }) => cycle));
  const isAlone = lines.length < 2;
  return (
    <div className="page">
      <div className="chips free" role="group" aria-label="Lines to shape">
        {all.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={chosen.includes(id)}
            onClick={() => picked.set(chosen.includes(id) ? chosen.filter((each) => each !== id) : [...chosen, id])}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="page-note">
        {chosen.length ? `These ${lines.length} change together.` : "Every line that plays changes together."}
        {!isAlone && ` They meet again after ${meets % STEPS ? `${meets} steps` : barsText(meets / STEPS)}.`}
      </p>
      <div className="length-sets" role="group" aria-label="Lengths against each other">
        {CYCLE_SETS.map(({ name, cycles }) => (
          <button
            key={name}
            type="button"
            aria-pressed={lines.every(({ cycle }, i) => cycle === cycles[i % cycles.length])}
            onClick={() => shape((line, i) => line.setCycle(cycles[i % cycles.length]))}
          >
            <strong>{name}</strong>
            <small>{cycles.join(", ")} steps</small>
            <Loops cycles={cycles} />
          </button>
        ))}
      </div>
      <div className="page-row" role="group" aria-label="Where the hits fall">
        <Button type="button" variant="ghost" disabled={isAlone} onClick={() => fit("apart")}>
          In each other’s gaps
        </Button>
        <Button type="button" variant="ghost" disabled={isAlone} onClick={() => fit("together")}>
          On each other
        </Button>
      </div>
      <div className="page-row">
        <Stepper label="Length" onStep={(by) => shape((line) => line.setCycle(within(line.cycle + by)))} />
        <Stepper label="Later" onStep={(by) => shape((line) => shiftTo(line, line.shift + by))} />
      </div>
      <div className="page-row">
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

const DRAWN_LINES = 4;
/** Where each of a few lines starts over, across four bars. */
const Loops = ({ cycles }: { cycles: number[] }) => (
  <svg viewBox={`0 0 ${SHOWN} ${DRAWN_LINES * 4}`} preserveAspectRatio="none" aria-hidden="true">
    {Array.from({ length: DRAWN_LINES }, (_, y) => {
      const cycle = cycles[y % cycles.length];
      return Array.from({ length: Math.ceil(SHOWN / cycle) }, (_, i) => (
        <rect
          key={`${y} ${i}`}
          x={i * cycle + 0.4}
          y={y * 4 + 0.6}
          width={Math.min(cycle, SHOWN - i * cycle) - 0.8}
          height={2.8}
        />
      ));
    })}
  </svg>
);
