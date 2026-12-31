import {
  ALL_START,
  buttonKnob,
  differenceCount,
  type DrumKnobId,
  rangeKnob,
  stepKnob,
  type SurfaceKnob,
} from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { swing } from "../../services.ts";
import { registerSurface } from "../../surface.ts";
import {
  barCount,
  canUndo,
  choose,
  clearHits,
  copyBeat,
  firstWritten,
  flip,
  type KnobId,
  LEVELS,
  levelAt,
  newHits,
  setLevel,
  setMuted,
  setPad,
  shapeAll,
  sideNow,
  startOf,
  tapStep,
  turn,
  turnAll,
  undo,
  valueOf,
  writeBar,
} from "./actions.ts";
import { drums, drumsPlayer, drumsTake, labelOf, linesNow, lineUp, padOf } from "./drums.ts";
import { KNOBS, knobText } from "./knobs.ts";

const ALL_CHANNEL = 1;
const WRITE_CHANNEL = 11;
const STEP_KNOBS = 16;
const CLICKS_PER_LEVEL = 6;
const PADS = 16;
const TOP = LEVELS.length - 1;

// The scene on channel 1 always turns the knobs for all lines, whichever line is open.
setControllerPage(
  ALL_CHANNEL,
  KNOBS.map(({ id }) => {
    const knob = id as DrumKnobId | "swing";
    return {
      get: () => (knob === "swing" ? swing.get() : drums.get().all[knob]),
      set: (value) => turnAll(knob, value),
      press: () => turnAll(knob, knob === "swing" ? 0 : ALL_START[knob]),
    };
  }),
  [drums, swing],
);

/** One step of the bar being written: turn for its level, press to write or silence it. */
function levelKnob(knob: number) {
  // Between two levels the knob remembers where it is, so small steps add up.
  let raw = 0;
  const stepNow = () => firstWritten() + knob;
  return {
    get() {
      const step = stepNow();
      const level = LEVELS.indexOf(levelAt(step));
      return Math.round(raw * TOP) === level ? raw : level / TOP;
    },
    set(value: number) {
      const step = stepNow();
      const before = LEVELS.indexOf(levelAt(step));
      raw = value;
      const next = Math.round(value * TOP);
      if (next !== before) setLevel(step, LEVELS[next], `step ${step} of ${drums.get().chosen}`);
    },
    press: () => tapStep(stepNow()),
  };
}
const levelKnobs = Array.from({ length: STEP_KNOBS }, (_, step) => levelKnob(step));
setControllerPage(WRITE_CHANNEL, levelKnobs, [drums, writeBar]);

const nameOf = (index: number) => labelOf(drums.get().parts[index], index);
const shapedNow = () => (drums.get().forAll ? "All lines" : nameOf(drums.get().chosen));

/** Chooses a line, or all of them when it is chosen already. */
const chooseKnob = (index: number) => () => {
  const { parts, chosen, forAll } = drums.get();
  if (index >= parts.length) return `No line ${index + 1}`;
  if (index === chosen && !forAll) shapeAll(true);
  else choose(index);
  return shapedNow();
};
function muteChosen() {
  const { parts, chosen } = drums.get();
  const muted = !parts[chosen].muted;
  setMuted(chosen, muted);
  return `${nameOf(chosen)} ${muted ? "muted" : "on"}`;
}

const SHORT: Partial<Record<KnobId, string>> = {
  density: "Dens",
  shift: "Shft",
  loops: "Loop",
  drop: "Drop",
  swing: "Swng",
  accent: "Accn",
  morph: "Mrph",
};
const dial = (id: KnobId, tap?: SurfaceKnob["tap"]) =>
  rangeKnob({
    short: SHORT[id]!,
    label: KNOBS.find((knob) => knob.id === id)?.label ?? "Morph",
    get: () => valueOf(id),
    set: (value) => turn(id, value),
    start: startOf(id),
    text: () => knobText(id).centerLabel,
    hint: knobText(id).hint,
    tap,
  });
registerSurface("drums", {
  core() {
    const { parts, chosen, forAll, beats, all } = drums.get();
    return [
      dial("density", muteChosen),
      dial("shift", () => turn("shift", 0)),
      dial("loops", () => {
        lineUp();
        return "Loops lined up";
      }),
      dial("drop"),
      dial("swing", chooseKnob(0)),
      dial("accent", chooseKnob(1)),
      stepKnob({
        short: "Pad",
        label: "Pad",
        hint: "for this line",
        min: 1,
        max: PADS,
        start: Math.min(PADS, chosen + 1),
        get: () => padOf(parts[chosen]) + 1,
        set: (pad) => setPad(chosen, pad - 1),
        tap: chooseKnob(2),
      }),
      // Reaches the lines that have no knob of their own, with all of them at the left end.
      stepKnob({
        short: "Line",
        label: "Line",
        min: 0,
        max: parts.length,
        get: () => (forAll ? 0 : chosen + 1),
        set: (line) => (line ? choose(line - 1) : shapeAll(true)),
        text: shapedNow,
        start: 0,
        tap: chooseKnob(3),
      }),
      buttonKnob({
        short: "New",
        label: "New hits",
        press() {
          newHits();
          return `New ${shapedNow()}`;
        },
      }),
      buttonKnob({
        short: "Undo",
        label: "Undo",
        press: () => (undo() ? "Undone" : "No more undo"),
        isOff: !canUndo.get(),
      }),
      buttonKnob({
        short: "Clr",
        label: "Clear",
        press() {
          clearHits();
          return `Clear ${shapedNow()}`;
        },
      }),
      // Lines longer than the 16 knobs are written one bar at a time.
      barCount() > 1
        ? stepKnob({
            short: "Bar",
            label: "Write bar",
            min: 1,
            max: barCount(),
            get: () => firstWritten() / STEP_KNOBS + 1,
            set: (bar) => writeBar.set(bar - 1),
            start: 1,
            tap: () => writeBar.set((firstWritten() / STEP_KNOBS + 1) % barCount()),
          })
        : null,
      null,
      buttonKnob({
        short: "Copy",
        label: sideNow() ? "Copy B to A" : "Copy A to B",
        press() {
          copyBeat();
          return sideNow() ? "B copied to A" : "A copied to B";
        },
        isOff: !differenceCount(beats, all),
      }),
      dial("morph", () => {
        flip();
        return sideNow() ? "Beat B" : "Beat A";
      }),
    ];
  },
  write: () =>
    levelKnobs.map(({ get, set, press }, knob) => {
      const step = firstWritten() + knob;
      return step < linesNow()[drums.get().chosen].cells.length
        ? rangeKnob({
            short: String(step + 1),
            label: `Step ${step + 1}`,
            get,
            set,
            clicks: CLICKS_PER_LEVEL * TOP,
            text: () => levelAt(step),
            tap: press,
          })
        : null;
    }),
  parts: () =>
    drums.get().parts.map(({ name, muted }, i) => ({
      short: name ?? `Ln ${i + 1}`,
      label: nameOf(i),
      muted,
      setMuted: (next) => setMuted(i, next),
    })),
  player: drumsPlayer,
  take: drumsTake,
  sources: [drums, swing, writeBar, canUndo],
});
