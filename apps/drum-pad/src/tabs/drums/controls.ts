/** The drums as knobs, for the page and for a controller. */
import {
  amountOf,
  buttonKnob,
  homeAt,
  LINE_START,
  lineRepeats,
  LIVING_KNOBS,
  type LineValues,
  type LivingKnob,
  LONGEST_LINE,
  rangeKnob,
  stepKnob,
  type SurfaceKnob,
  WAYS,
  type WovenLine,
} from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { swing } from "../../services.ts";
import { registerSurface } from "../../surface.ts";
import { drums, drumsPlayer, drumsTake, labelOf, setMuted, setPad } from "./drums.ts";
import {
  addLine,
  canUndo,
  choose,
  keepHeard,
  kit,
  newBeat,
  newHits,
  PADS,
  ROUND_BARS,
  setKnob,
  setValues,
  setWay,
  toggleKnobs,
  toggleLoop,
  undo,
} from "./state.ts";

const percent = (value: number) => String(Math.round(value * 100));

// The open line

type PlainValue = "even" | "drop" | "accent" | "late" | "roll" | "chaos";
const valueKnob = (id: PlainValue, short: string, label: string, hint: string): SurfaceKnob => {
  const line = kit.get().chosen;
  return rangeKnob({
    short,
    label,
    hint,
    get: () => kit.get().beat.values[line][id],
    set: (value) => setValues(line, { [id]: value } as Partial<LineValues>, `${line} ${id}`),
    start: LINE_START[id],
    text: percent,
  });
};
/** What shapes the open line. */
export function lineKnobs(): SurfaceKnob[] {
  const { chosen: line, beat } = kit.get();
  const length = beat.lengths[line];
  const hits = () => Math.round(amountOf(kit.get().beat, line) * kit.get().beat.lengths[line]);
  const set = (values: Partial<LineValues>, what: string) => setValues(line, values, `${line} ${what}`);
  return [
    {
      ...stepKnob({
        short: "Hits",
        label: "Hits",
        hint: "how many",
        min: 0,
        max: length,
        get: hits,
        set: (count) => set({ amount: count / length }, "amount"),
      }),
      reset: () => set({ amount: null }, "amount"),
      hasStart: true,
    },
    valueKnob("even", "Even", "Even", "spread out"),
    {
      ...stepKnob({
        short: "Lgth",
        label: "Length",
        hint: "steps",
        min: 1,
        max: LONGEST_LINE,
        get: () => kit.get().beat.lengths[line],
        set: (steps) => set({ length: steps }, "length"),
      }),
      reset: () => set({ length: null }, "length"),
      hasStart: true,
    },
    stepKnob({
      short: "Shft",
      label: "Shift",
      hint: "steps later",
      min: 0,
      max: Math.max(1, length - 1),
      get: () => kit.get().beat.values[line].turn,
      set: (turn) => set({ turn }, "turn"),
      start: 0,
    }),
    rangeKnob({
      short: "Swng",
      label: "Swing",
      hint: "all lines",
      get: swing.get,
      set: swing.set,
      start: 0,
      text: percent,
    }),
    valueKnob("drop", "Drop", "Drop", "leaves out"),
    valueKnob("accent", "Accn", "Accent", "loud and soft"),
    valueKnob("late", "Late", "Late", "behind"),
    valueKnob("roll", "Roll", "Rolls", "repeats"),
    valueKnob("chaos", "Chao", "Chaos", "can move it"),
  ];
}

// Every line at once

const KNOB_NAMES: Record<LivingKnob, { short: string; label: string; hint: string }> = {
  change: { short: "Chng", label: "Change", hint: "every bar" },
  loose: { short: "Loos", label: "Loose", hint: "the pulse" },
  cut: { short: "Cut", label: "Cut", hint: "and stick" },
  rolls: { short: "Roll", label: "Rolls", hint: "repeats" },
  lengths: { short: "Lgth", label: "Lengths", hint: "drift apart" },
  react: { short: "Rct", label: "React", hint: "to each other" },
  echo: { short: "Echo", label: "Echo", hint: "3 steps later" },
  time: { short: "Time", label: "Time", hint: "late, then bent" },
};
const valueOf = (name: LivingKnob) => {
  const { knobs, isPlain } = kit.get();
  return isPlain ? 0 : knobs[name];
};
/** The knobs that take the pattern apart. */
export const chaosKnobs = (): SurfaceKnob[] =>
  LIVING_KNOBS.map((name) =>
    rangeKnob({
      ...KNOB_NAMES[name],
      get: () => valueOf(name),
      set: (value) => setKnob(name, value),
      start: 0,
      text: (value) => (value ? percent(value) : "off"),
    }),
  );

/** A line as All lines shapes it. */
function wovenLine(i: number): WovenLine {
  const { beat, first } = kit.get();
  return {
    velocityAt: (step) => homeAt(beat, i, step),
    cycle: beat.lengths[i],
    setCycle: (length) => setValues(i, { length: Math.min(LONGEST_LINE, length) }),
    amount: amountOf(beat, i),
    setAmount: (amount) => setValues(i, { amount }),
    even: beat.values[i].even,
    setEven: (even) => setValues(i, { even }),
    shift: beat.values[i].turn,
    setShift: (turn) => setValues(i, { turn }),
    repeats: () => lineRepeats(beat, i, first, ROUND_BARS),
  };
}

const openName = () => labelOf(kit.get().parts[kit.get().chosen]);
const undoKnob = () => buttonKnob({ short: "Undo", label: "Undo", isOff: !canUndo.get(), press: undo });

registerSurface("drums", {
  core() {
    const { parts, chosen } = kit.get();
    return [
      ...lineKnobs(),
      stepKnob({
        short: "Line",
        label: "Line",
        min: 1,
        max: parts.length,
        get: () => kit.get().chosen + 1,
        set: (line) => choose(line - 1),
        text: openName,
        tap() {
          const { muted } = kit.get().parts[chosen];
          setMuted(chosen, !muted);
          return `${openName()} ${muted ? "on" : "muted"}`;
        },
      }),
      stepKnob({
        short: "Trck",
        label: "Track",
        min: 1,
        max: PADS,
        get: () => kit.get().parts[chosen].pad + 1,
        set: (track) => setPad(chosen, track - 1),
      }),
      buttonKnob({ short: "New", label: "New hits", press: () => newHits() }),
      buttonKnob({ short: "Add", label: "Add line", press: addLine }),
      buttonKnob({ short: "Keep", label: "Keep bar", press: keepHeard }),
      undoKnob(),
    ];
  },
  write: () => [
    ...chaosKnobs(),
    ...WAYS.map(({ name }, way) => buttonKnob({ short: name.slice(0, 4), label: name, press: () => setWay(way) })),
    buttonKnob({
      short: "Knob",
      label: "Knobs",
      isChosen: !kit.get().isPlain,
      press() {
        toggleKnobs();
        return kit.get().isPlain ? "As written" : "Knobs on";
      },
    }),
    buttonKnob({ short: "Loop", label: "Loop", isChosen: kit.get().isLoop, press: toggleLoop }),
    buttonKnob({ short: "New", label: "New beat", press: newBeat }),
    buttonKnob({ short: "Keep", label: "Keep bar", press: keepHeard }),
    undoKnob(),
  ],
  parts: () =>
    kit.get().parts.map((part, i) => ({
      short: part.name ? part.name.slice(0, 4) : `Tr${part.pad + 1}`,
      label: labelOf(part),
      muted: part.muted,
      setMuted: (next) => setMuted(i, next),
      line: wovenLine(i),
    })),
  player: drumsPlayer,
  take: drumsTake,
  sources: [drums, kit, canUndo, swing],
});

const CONTROLLER_CHANNEL = 1;
setControllerPage(
  CONTROLLER_CHANNEL,
  LIVING_KNOBS.map((name) => ({
    get: () => valueOf(name),
    set: (value: number) => setKnob(name, value),
    press: () => setKnob(name, 0),
  })),
  [kit],
);
