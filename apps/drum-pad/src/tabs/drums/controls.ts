import { setControllerPage } from "../../controller.ts";
import { swing } from "../../services.ts";
import { ALL_START, type DrumKnobId } from "@connorjohnlind/midi";
import { LEVELS, levelAt, setLevel, tapStep, turnAll } from "./actions.ts";
import { drums } from "./drums.ts";

const ALL_CHANNEL = 1;
const WRITE_CHANNEL = 11;
const STEP_KNOBS = 16;
const TOP = LEVELS.length - 1;

/** The knobs for all lines, in the order a controller has them. */
const ALL_KNOBS: (DrumKnobId | "swing")[] = ["density", "shift", "loops", "drop", "swing", "accent"];

setControllerPage(
  ALL_CHANNEL,
  ALL_KNOBS.map((id) => ({
    get: () => (id === "swing" ? swing.get() : drums.get().all[id]),
    set: (value) => turnAll(id, value),
    press: () => turnAll(id, id === "swing" ? 0 : ALL_START[id]),
  })),
  [drums, swing],
);

/** A step of the chosen line: turn for its level, press to write or silence it. */
const stepKnob = (step: number) => {
  // Between two levels the knob remembers where it is, so small steps add up.
  let raw = 0;
  const get = () => {
    const level = LEVELS.indexOf(levelAt(step));
    return Math.round(raw * TOP) === level ? raw : level / TOP;
  };
  return {
    get,
    set(value: number) {
      const before = LEVELS.indexOf(levelAt(step));
      raw = value;
      const next = Math.round(value * TOP);
      if (next !== before) setLevel(step, LEVELS[next], `step ${step}`);
    },
    press: () => tapStep(step),
  };
};
setControllerPage(
  WRITE_CHANNEL,
  Array.from({ length: STEP_KNOBS }, (_, step) => stepKnob(step)),
  [drums],
);
