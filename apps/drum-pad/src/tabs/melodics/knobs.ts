import {
  allowedNotes,
  barsPerTick,
  type Chord,
  cycleBars,
  type KnobId,
  type Knobs,
  lengthsOf,
  type LineSource,
  NOTE_NAMES,
  pitchCount,
  shiftSteps,
  strideOf,
} from "@connorjohnlind/midi";
import { barsText } from "../../text.ts";

/** The 16 knobs in their four rows, in the order a controller has them. */
export const KNOB_ROWS: { title: string; knobs: KnobId[] }[] = [
  { title: "Rhythm", knobs: ["density", "shift", "polymeter", "drop"] },
  { title: "Touch", knobs: ["swing", "accent", "gate", "slide"] },
  { title: "Notes", knobs: ["notes", "range", "order", "register"] },
  { title: "Movement", knobs: ["mutate", "transpose", "pace", "chords"] },
];

/** The knobs that work on your own notes. The others make a row. */
export const PHRASE_KNOBS: KnobId[] = [
  "shift",
  "polymeter",
  "drop",
  "swing",
  "accent",
  "gate",
  "slide",
  "register",
  "mutate",
  "transpose",
  "pace",
];

export const labelOf = (id: KnobId) => id[0].toUpperCase() + id.slice(1);
/** What a knob's setting means, for the ones that move in steps. */
export function hintOf(id: KnobId, knobs: Knobs, chord: Chord, followsA: boolean, source: LineSource): string {
  if (id === "polymeter" && source === "phrase") return `accents in ${lengthsOf(knobs).accent}`;
  switch (id) {
    case "shift":
      return stepsText(shiftSteps(knobs));
    case "polymeter":
      return barsText(cycleBars(knobs));
    case "gate":
      return knobs.gate === 1 ? "held" : "";
    case "notes":
      return pitchCount(knobs) === 1 ? "1 pitch" : `${pitchCount(knobs)} pitches`;
    case "order": {
      const stride = strideOf(knobs);
      if (stride === 1) return "forward";
      return stride === lengthsOf(knobs).notes - 1 ? "backward" : `jumps of ${stride}`;
    }
    case "mutate":
      return followsA ? "follows A" : knobs.mutate ? "" : "locked";
    case "transpose":
      return knobs.transpose < 0.1 ? "off" : "";
    case "pace": {
      const bars = barsPerTick(knobs);
      return bars < 1 ? "half a bar" : bars === 1 ? "every bar" : `every ${bars} bars`;
    }
    case "chords": {
      const left = allowedNotes(chord, knobs.chords);
      return left.length > 4
        ? `${left.length} notes`
        : chord.scale
            .filter((note) => left.includes(note))
            .map((note) => NOTE_NAMES[note])
            .join(" ");
    }
    default:
      return "";
  }
}

export const stepsText = (steps: number) => (steps === 1 ? "1 step" : `${steps} steps`);
