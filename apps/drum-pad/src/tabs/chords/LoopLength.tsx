import { Select, useValue } from "@connorjohnlind/ui";
import { barsText } from "../../text.ts";
import { chords, LOOP_BARS, setBars } from "./chords.ts";

const LENGTHS = LOOP_BARS.map((bars) => ({ value: bars, label: bars ? barsText(bars) : "Fit chords" }));

/** How long the chords go before they start over. */
export const LoopLength = () => (
  <Select hideLabel label="Loop length" options={LENGTHS} value={useValue(chords).bars} onValueChange={setBars} />
);
