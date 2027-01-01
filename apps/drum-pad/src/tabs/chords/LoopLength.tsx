import { Button, Select, useValue } from "@connorjohnlind/ui";
import { barsText } from "../../text.ts";
import { canScale, chords, LOOP_BARS, scaleLoop, setBars } from "./chords.ts";

const LENGTHS = LOOP_BARS.map((bars) => ({ value: bars, label: bars ? barsText(bars) : "Fit chords" }));
const SCALES = [
  { by: 0.5, label: "Half" },
  { by: 2, label: "Double" },
];

/** How long the chords go before they start over. */
export const LoopBars = () => (
  <Select hideLabel label="Loop length" options={LENGTHS} value={useValue(chords).bars} onValueChange={setBars} />
);

/** The same, and all of them faster or slower. */
export const LoopLength = () => {
  useValue(chords);
  return (
    <div className="loop-length">
      <LoopBars />
      {SCALES.map(({ by, label }) => (
        <Button key={label} type="button" variant="ghost" disabled={!canScale(by)} onClick={() => scaleLoop(by)}>
          {label}
        </Button>
      ))}
    </div>
  );
};
