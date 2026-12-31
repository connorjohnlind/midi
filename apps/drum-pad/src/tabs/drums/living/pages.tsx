import {
  type Chain,
  changedHits,
  distanceOf,
  type Feel,
  type Listening,
  livingBar,
  LIVING_LINES,
  meetAfter,
  placeInLoop,
  repeatsAfter,
  type RuleId,
  SHORTEST,
  STEPS,
  WAYS,
} from "@connorjohnlind/midi";
import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import type { ReactNode } from "react";
import { dragOn, Slider } from "./shared.tsx";
import {
  LINE_CHOICES,
  living,
  newWeb,
  placeLines,
  ROUND,
  setChain,
  setFeel,
  setListening,
  setMix,
  setRing,
  setRule,
  startOfRule,
} from "./state.ts";

const percent = (value: number) => `${Math.round(value * 100)}%`;

const Rule = ({ id, label, ends }: { id: RuleId; label: string; ends: [string, string] }) => {
  const { beat } = useValue(living);
  return (
    <Slider
      label={label}
      text={percent(beat.rules[id])}
      ends={ends}
      value={beat.rules[id]}
      start={startOfRule(id)}
      onChange={(value) => setRule(id, value)}
    />
  );
};
const Page = ({ children }: { children: ReactNode }) => <div className="page living-page">{children}</div>;

// The corners of the triangle, and the point between them for each share.
const CORNERS = [
  [100, 8],
  [14, 104],
  [186, 104],
];
const WIDTH = 200;
const TALL = 124;
const SNAP = 0.1;
function sharesAt(x: number, y: number): number[] {
  const [[ax, ay], [bx, by], [cx, cy]] = CORNERS;
  const size = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
  const a = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / size;
  const b = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / size;
  const inside = [a, b, 1 - a - b].map((share) => (share < SNAP ? 0 : share));
  const sum = inside.reduce((all, share) => all + share, 0);
  return inside.map((share) => share / sum);
}

/** One dot between three ways of playing. */
const WayPad = () => {
  const { beat } = useValue(living);
  const at = (axis: number) => beat.mix.reduce((sum, share, i) => sum + share * CORNERS[i][axis], 0);
  return (
    <div className="way-pad">
      <div
        role="img"
        aria-label={WAYS.map(({ name }, i) => `${name} ${percent(beat.mix[i])}`).join(", ")}
        {...dragOn(({ x, y }) => setMix(sharesAt(x * WIDTH, (1 - y) * TALL)))}
      >
        <svg viewBox={`0 0 ${WIDTH} ${TALL}`}>
          <polygon points={CORNERS.map((corner) => corner.join()).join(" ")} />
          {CORNERS.map(([x, y], i) => (
            <line key={i} x1={at(0)} y1={at(1)} x2={x} y2={y} opacity={0.15 + beat.mix[i] * 0.85} />
          ))}
          <circle cx={at(0)} cy={at(1)} r="8" />
        </svg>
      </div>
      {WAYS.map(({ name }, i) => (
        <button
          key={name}
          type="button"
          aria-pressed={beat.mix[i] === 1}
          onClick={() =>
            setMix(
              WAYS.map((_, way) => (way === i ? 1 : 0)),
              "",
            )
          }
        >
          {name}
        </button>
      ))}
    </div>
  );
};

/** How the beat behaves, how far it goes and what stays. */
export const EvolvePage = () => {
  const { beat, round, shown } = useValue(living);
  const away = distanceOf(beat.home, changedHits(beat, round * ROUND + shown));
  return (
    <Page>
      <WayPad />
      <h2>
        This bar has {away} {away === 1 ? "step" : "steps"} that the start doesn’t
      </h2>
      <Rule id="leash" label="Leash" ends={["Stays home", "Goes far"]} />
      <Rule id="change" label="Change" ends={["Holds a figure", "New every bar"]} />
      <Rule id="anchor" label="Anchor" ends={["Pulse can move", "Pulse is fixed"]} />
      <Rule id="crowd" label="Hits" ends={["Loses some", "Gains more"]} />
    </Page>
  );
};

const barsText = (steps: number) => {
  const bars = steps / STEPS;
  return `${Number.isInteger(bars) ? bars : bars.toFixed(1)} ${bars === 1 ? "bar" : "bars"}`;
};
const LENGTH_CHOICES = Array.from({ length: STEPS - SHORTEST + 1 }, (_, i) => ({
  value: STEPS - i,
  label: `${STEPS - i} steps`,
}));
const OWN_HITS = 0;
const hitChoices = (length: number) => [
  { value: OWN_HITS, label: "as drawn" },
  ...Array.from({ length }, (_, i) => ({ value: i + 1, label: `${i + 1} even` })),
];
const turnChoices = (length: number) =>
  Array.from({ length }, (_, value) => ({ value, label: value ? `${value} later` : "on 1" }));

/** Loops of several lengths against each other, and hits spread evenly, over all the lines at once. */
export const CyclesPage = () => {
  const { beat, round } = useValue(living);
  const from = round * ROUND;
  const bars = Array.from({ length: ROUND }, (_, bar) => bar);
  const together = meetAfter(beat.lengths);
  return (
    <Page>
      <h2>
        {together > STEPS ? `All the lines start together every ${barsText(together)}` : "Every line lasts one bar"}
      </h2>
      <svg className="cycles" viewBox={`0 0 ${ROUND * STEPS} 6`} preserveAspectRatio="none" aria-hidden="true">
        {beat.lengths.map((length, line) =>
          bars.flatMap((bar) =>
            Array.from({ length: STEPS }, (_, step) => {
              const place = placeInLoop(beat, line, from + bar, step);
              const x = bar * STEPS + step;
              const loop = Math.floor((x - place + length * STEPS) / length);
              return (
                <rect
                  key={`${line} ${x}`}
                  x={x}
                  y={line + 0.1}
                  width={1.02}
                  height={0.8}
                  className={beat.home[line][place] ? "on" : loop % 2 ? "odd" : ""}
                />
              );
            }),
          ),
        )}
      </svg>
      <Rule id="cycle" label="Cycles" ends={["All one bar", "Each its own length"]} />
      <Rule id="even" label="Even" ends={["As drawn", "Spread evenly"]} />
      <div className="listening rings">
        {beat.lengths.map((length, i) => {
          const { hits, turn } = beat.rings[i];
          const name = LIVING_LINES[i];
          return (
            <div key={i}>
              <strong>{name}</strong>
              <Select
                hideLabel
                label={`How long ${name} lasts`}
                options={LENGTH_CHOICES}
                value={length}
                onValueChange={(next) => setRing(i, { length: next })}
              />
              <Select
                hideLabel
                label={`How many hits ${name} spreads`}
                options={hitChoices(length)}
                value={typeof hits === "number" ? Math.min(hits, length) : OWN_HITS}
                onValueChange={(next) => setRing(i, { hits: next === OWN_HITS ? "own" : next })}
              />
              <Select
                hideLabel
                label={`Where ${name} starts`}
                options={turnChoices(length)}
                value={(turn ?? 0) % length}
                onValueChange={(next) => setRing(i, { turn: next })}
              />
            </div>
          );
        })}
      </div>
      <div className="page-row two">
        <Button type="button" variant="ghost" onClick={() => placeLines(true)}>
          Fit between
        </Button>
        <Button type="button" variant="ghost" onClick={() => placeLines(false)}>
          Line up
        </Button>
      </div>
      <BoxLengths />
    </Page>
  );
};

/** The track lengths to set on the box after recording, for lines that do repeat. */
const BoxLengths = () => {
  const { beat, round } = useValue(living);
  const loops = LIVING_LINES.map((name, i) => ({ name, steps: repeatsAfter(beat, i, round * ROUND, ROUND) }));
  const repeated = loops.filter(({ steps }) => steps);
  return (
    <p className="page-note">
      {repeated.length
        ? `Track lengths for the box: ${repeated.map(({ name, steps }) => `${name} ${steps}`).join(", ")}. `
        : ""}
      {repeated.length < loops.length &&
        `${repeated.length ? "The others change" : "Every line changes"} all along, so record 8 bars.`}
    </p>
  );
};

const HOWS: { value: Listening["how"]; label: string }[] = [
  { value: "free", label: "on its own" },
  { value: "answer", label: "answers" },
  { value: "avoid", label: "avoids" },
  { value: "double", label: "doubles" },
];
const THENS: { value: Chain["then"]; label: string }[] = [
  { value: "roll", label: "rolls" },
  { value: "skip", label: "skips" },
  { value: "jump", label: "starts over" },
  { value: "hit", label: "answers once" },
];
const NEVER = 0;
const MOST_COUNTED = 16;
const COUNTS = Array.from({ length: MOST_COUNTED + 1 }, (_, value) => ({
  value,
  label: value === NEVER ? "never" : `${value} hits`,
}));
/** One line counts another's hits, and does something each time it gets to a number. */
const ChainRow = ({ index }: { index: number }) => {
  const { line, every, target, then } = useValue(living).beat.chains[index];
  return (
    <div className="chain" role="group" aria-label={`Count ${index + 1}`}>
      <span>After</span>
      <Select
        hideLabel
        label="How many hits"
        options={COUNTS}
        value={every}
        onValueChange={(next) => setChain(index, { every: next })}
      />
      <span>of</span>
      <Select
        hideLabel
        label="Which line is counted"
        options={LINE_CHOICES.filter(({ value }) => value !== target)}
        value={line}
        onValueChange={(next) => setChain(index, { line: next })}
      />
      <span>the</span>
      <Select
        hideLabel
        label="Which line reacts"
        options={LINE_CHOICES.filter(({ value }) => value !== line)}
        value={target}
        onValueChange={(next) => setChain(index, { target: next })}
      />
      <span />
      <Select
        hideLabel
        label="What it does"
        options={THENS}
        value={then}
        onValueChange={(next) => setChain(index, { then: next })}
      />
    </div>
  );
};

/** What each line does about another one. */
export const LinesPage = () => {
  const { beat } = useValue(living);
  return (
    <Page>
      <div className="listening">
        {beat.web.map(({ how, to }, i) => (
          <div key={i}>
            <strong>{LIVING_LINES[i]}</strong>
            <Select
              hideLabel
              label={`What ${LIVING_LINES[i]} does`}
              options={HOWS}
              value={how}
              onValueChange={(next) => setListening(i, { how: next, to: to === i ? (i ? 0 : 1) : to })}
            />
            {how !== "free" && (
              <Select
                hideLabel
                label={`Who ${LIVING_LINES[i]} listens to`}
                options={LINE_CHOICES.filter(({ value }) => value !== i)}
                value={to}
                onValueChange={(next) => setListening(i, { to: next })}
              />
            )}
          </div>
        ))}
      </div>
      {beat.chains.map((_, i) => (
        <ChainRow key={i} index={i} />
      ))}
      <Button type="button" variant="ghost" onClick={newWeb}>
        New reactions
      </Button>
      <Rule id="grip" label="React" ends={["Lines ignore it", "Every time"]} />
      <Rule id="breathe" label="Turns" ends={["All stay", "Fade in and out"]} />
      <Rule id="echo" label="Echo" ends={["Dry", "Long echoes"]} />
      <Rule id="hop" label="Hop" ends={["Same line", "Echo changes line"]} />
    </Page>
  );
};

const FEELS: { value: Feel; label: string }[] = [
  { value: "rush", label: "Snare early, kick late" },
  { value: "drag", label: "Snare late" },
];
/** What happens to all the lines at once. */
export const TimePage = () => {
  const { beat, round, shown } = useValue(living);
  const bar = livingBar(beat, round * ROUND + shown);
  return (
    <Page>
      <h2>When each hit of this bar plays</h2>
      <svg className="timing" viewBox={`0 0 ${STEPS} 6`} preserveAspectRatio="none" aria-hidden="true">
        {[0, 4, 8, 12].map((x) => (
          <line key={x} x1={x} x2={x} y1={0} y2={6} vectorEffect="non-scaling-stroke" />
        ))}
        {bar.map((line, i) =>
          line.map(
            (hit, step) =>
              hit && (
                <rect
                  key={`${i} ${step}`}
                  className={hit.why}
                  x={step + hit.late}
                  y={i + 0.95 - (hit.velocity / 127) * 0.85}
                  width={0.22}
                  height={(hit.velocity / 127) * 0.85}
                />
              ),
          ),
        )}
      </svg>
      <Rule id="chop" label="Cut" ends={["Whole bars", "Quarters swap"]} />
      <Rule id="stutter" label="Stick" ends={["Runs on", "Repeats a few steps"]} />
      <Rule id="roll" label="Rolls" ends={["None", "Many, uneven"]} />
      <Rule id="bend" label="Bend" ends={["Straight", "Slows and catches up"]} />
      <Rule id="late" label="Lazy" ends={["On time", "Each line its own time"]} />
      <Toggle
        options={FEELS}
        value={beat.feel}
        onValueChange={(next) => setFeel(next as Feel)}
        ariaLabel="Which way the snare pulls"
        uniformWidth
        fullWidth
      />
    </Page>
  );
};
