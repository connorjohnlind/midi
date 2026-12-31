import {
  distanceOf,
  changedHits,
  type Listening,
  livingBar,
  LIVING_LINES,
  type RuleId,
  STEPS,
  WAYS,
} from "@connorjohnlind/midi";
import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import type { ReactNode } from "react";
import { dragOn, Slider } from "../pages/shared.tsx";
import {
  LINE_CHOICES,
  living,
  newWeb,
  ROUND,
  setListening,
  setMix,
  setRule,
  setShape,
  type ShapeId,
  SHAPES,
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
  const { beat, shape, round, shown } = useValue(living);
  const away = distanceOf(beat.home, changedHits(beat, round * ROUND + shown));
  return (
    <Page>
      <WayPad />
      <h2>
        Over 8 bars. Now {away} {away === 1 ? "step is" : "steps are"} away from the start
      </h2>
      <Toggle
        options={Object.entries(SHAPES).map(([value, { label }]) => ({ value, label }))}
        value={shape}
        onValueChange={(next) => setShape(next as ShapeId)}
        ariaLabel="Shape of the 8 bars"
        size="compact"
        uniformWidth
        fullWidth
      />
      <Rule id="leash" label="Leash" ends={["Stays home", "Goes far"]} />
      <Rule id="change" label="Change" ends={["Holds a figure", "New every bar"]} />
      <Rule id="anchor" label="Anchor" ends={["Pulse can move", "Pulse is fixed"]} />
      <Rule id="crowd" label="Hits" ends={["Loses some", "Gains more"]} />
    </Page>
  );
};

const HOWS: { value: Listening["how"]; label: string }[] = [
  { value: "free", label: "on its own" },
  { value: "answer", label: "answers" },
  { value: "avoid", label: "avoids" },
  { value: "double", label: "doubles" },
];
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
      <Button type="button" variant="ghost" onClick={newWeb}>
        New reactions
      </Button>
      <Rule id="grip" label="React" ends={["Lines ignore it", "Every time"]} />
      <Rule id="breathe" label="Turns" ends={["All stay", "Fade in and out"]} />
      <Rule id="echo" label="Echo" ends={["Dry", "Long echoes"]} />
      <Rule id="hop" label="Hop" ends={["Same line", "Echo changes line"]} />
      <Rule id="slip" label="Slip" ends={["In place", "Lines drift apart"]} />
    </Page>
  );
};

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
      <Rule id="late" label="Lazy" ends={["On time", "Snare and hats late"]} />
    </Page>
  );
};
