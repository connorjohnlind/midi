import { Button, useValue } from "@connorjohnlind/ui";
import { BarsSelect } from "../../components.tsx";
import { TAKE_BARS } from "../../takeBars.ts";
import { canScale, chords, scaleLoop, setBars } from "./chords.ts";

/** At 0 the loop is as long as its chords, which gives every length between these. */
const LENGTHS = [0, ...TAKE_BARS, 16];
const SCALES = [
  { by: 0.5, label: "Half as long" },
  { by: 2, label: "Twice as long" },
];

/** How long the chords go before they start over. */
export const LoopBars = () => {
  const { bars } = useValue(chords);
  const options = LENGTHS.includes(bars) ? LENGTHS : [...LENGTHS, bars].sort((a, b) => a - b);
  return <BarsSelect label="Loop length" options={options} value={bars} onValueChange={setBars} />;
};

/** All the chords faster or slower. */
export const LoopSpeed = () => {
  useValue(chords);
  return (
    <div className="loop-speed">
      {SCALES.map(({ by, label }) => (
        <Button key={label} type="button" variant="ghost" disabled={!canScale(by)} onClick={() => scaleLoop(by)}>
          {label}
        </Button>
      ))}
    </div>
  );
};
