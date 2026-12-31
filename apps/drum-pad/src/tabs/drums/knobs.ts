import { differenceCount, loopOf } from "@connorjohnlind/midi";
import { type KnobId, sideNow, valueOf } from "./actions.ts";
import { drums } from "./drums.ts";

const MOST_SHIFT = 15;

/** The knobs that shape a line or all of them, in the order a controller has them. */
export const KNOBS: { id: KnobId; label: string }[] = [
  { id: "density", label: "Density" },
  { id: "shift", label: "Shift" },
  { id: "loops", label: "Loops" },
  { id: "drop", label: "Drop" },
  { id: "swing", label: "Swing" },
  { id: "accent", label: "Accent" },
];

/** What a knob shows inside its ring, and under its name. */
export function knobText(id: KnobId): { centerLabel: string; hint?: string } {
  const { forAll, chosen, beats, all } = drums.get();
  const value = valueOf(id);
  const percent = String(Math.round(value * 100));
  if (id === "morph") {
    const count = differenceCount(beats, all);
    return {
      centerLabel: value === 0 ? "A" : value === 1 ? "B" : percent,
      hint: count ? `${count} ${count === 1 ? "step" : "steps"} apart` : "both the same",
    };
  }
  if (id === "swing") return { centerLabel: percent, hint: "all lines" };
  if (forAll) return { centerLabel: percent, hint: "all lines" };
  const steps = loopOf(beats[sideNow()][chosen]);
  switch (id) {
    case "density":
      return { centerLabel: String(Math.round(value * steps)), hint: "hits" };
    case "shift":
      return { centerLabel: String(Math.round(value * MOST_SHIFT)), hint: "steps later" };
    case "loops":
      return { centerLabel: String(steps), hint: "steps" };
    case "drop":
      return { centerLabel: percent, hint: "by chance" };
    default:
      return { centerLabel: percent, hint: "strong beats" };
  }
}
