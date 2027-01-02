/** The drums as knobs, for the page and for a controller. */
import {
  amountOf,
  buttonKnob,
  cellOf,
  CELLS,
  type Chain,
  homeAt,
  LINE_START,
  lineRepeats,
  LIVING_KNOBS,
  type LineValues,
  type LivingKnob,
  LONGEST_LINE,
  muteKnob,
  PHRASES,
  phraseOf,
  rangeKnob,
  REACTIONS,
  type Part,
  stepKnob,
  type SurfaceKnob,
  type WovenLine,
  WRITE_START,
  type WriteKnob,
} from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { swing } from "../../services.ts";
import { registerSurface } from "../../surface.ts";
import { drums, drumsPlayer, drumsTake, labelOf, setMuted } from "./drums.ts";
import {
  canUndo,
  chainsNow,
  choose,
  COUNTS,
  inOrder,
  interlock,
  keepHeard,
  kit,
  levelNow,
  newBeat,
  newHits,
  resetShared,
  PADS,
  ROUND_BARS,
  setChain,
  setKnob,
  setLevel,
  setShared,
  setValues,
  sharedNow,
  type SharedValue,
  undo,
} from "./state.ts";
import { chaosOf, orderNow, resetWriter, setAnchor, setChaos, setWriter, wayOf, writeOther } from "./writer.ts";

const percent = (value: number) => String(Math.round(value * 100));

// The open line

type PlainValue = "even" | "drop" | "accent" | "late" | "roll" | "ghosts" | "chaos";
const valueKnob = (id: PlainValue, short: string, label: string): SurfaceKnob => {
  const line = kit.get().chosen;
  return rangeKnob({
    short,
    label,
    get: () => kit.get().beat.values[line][id],
    set: (value) => setValues(line, { [id]: value } as Partial<LineValues>, `${line} ${id}`),
    start: LINE_START[id],
    text: percent,
  });
};
/** What shapes the open line: its steps, its touch, its life, and what it is. */
export function lineKnobs(): SurfaceKnob[] {
  const { chosen: line, beat, parts } = kit.get();
  const length = beat.lengths[line];
  const hits = () => Math.round(amountOf(kit.get().beat, line) * kit.get().beat.lengths[line]);
  const set = (values: Partial<LineValues>, what: string) => setValues(line, values, `${line} ${what}`);
  return [
    {
      ...stepKnob({
        short: "Hits",
        label: "Hits",
        min: 0,
        max: length,
        get: hits,
        set: (count) => set({ amount: count / length }, "amount"),
      }),
      reset: () => set({ amount: null }, "amount"),
      hasStart: true,
    },
    valueKnob("even", "Even", "Even"),
    {
      ...stepKnob({
        short: "Lgth",
        label: "Length",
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
      min: 0,
      max: Math.max(1, length - 1),
      get: () => kit.get().beat.values[line].turn,
      set: (turn) => set({ turn }, "turn"),
      start: 0,
    }),
    valueKnob("drop", "Drop", "Drop"),
    valueKnob("accent", "Accn", "Accent"),
    valueKnob("late", "Late", "Late"),
    valueKnob("roll", "Roll", "Rolls"),
    valueKnob("ghosts", "Ghst", "Ghosts"),
    levelKnob(),
    valueKnob("chaos", "Chao", "Chaos"),
    rangeKnob({
      short: "Swng",
      label: "Swing",
      get: swing.get,
      set: swing.set,
      start: 0,
      text: percent,
    }),
    stepKnob({
      short: "Trck",
      label: "Track",
      min: 1,
      max: parts.length,
      get: () => inOrder().indexOf(kit.get().chosen) + 1,
      set: (at) => choose(inOrder()[at - 1]),
      text: () => String(kit.get().parts[kit.get().chosen].pad + 1),
    }),
    { ...muteKnob(partOf(line)), label: "Mute" },
    buttonKnob({ short: "New", label: "New hits", press: () => newHits() }),
    undoKnob(),
  ];
}
/** How loud the step is that was tapped last. */
function levelKnob(): SurfaceKnob {
  const level = levelNow();
  return rangeKnob({
    short: "Step",
    label: "Step",
    isSilent: level === null,
    get: () => (levelNow() ?? 0) / LOUDEST,
    set: (value) => setLevel(Math.round(value * LOUDEST)),
    text: (value) => (levelNow() === null ? "–" : String(Math.round(value * LOUDEST))),
  });
}
const LOUDEST = 127;

// Every line at once

const KNOB_NAMES: Record<LivingKnob, { short: string; label: string }> = {
  change: { short: "Chng", label: "Change" },
  loose: { short: "Loos", label: "Loose" },
  cut: { short: "Cut", label: "Cut" },
  rolls: { short: "Roll", label: "Rolls" },
  lengths: { short: "Lgth", label: "Lengths" },
  react: { short: "Rct", label: "React" },
  echo: { short: "Echo", label: "Echo" },
  time: { short: "Time", label: "Time" },
};
const valueOf = (name: LivingKnob) => {
  const { knobs, isPlain } = kit.get();
  return isPlain ? 0 : knobs[name];
};
const livingKnob = (name: LivingKnob) =>
  rangeKnob({
    ...KNOB_NAMES[name],
    get: () => valueOf(name),
    set: (value) => setKnob(name, value),
    start: 0,
    text: (value) => (value ? percent(value) : "off"),
  });
const sharedKnob = (id: SharedValue, short: string, label: string): SurfaceKnob =>
  rangeKnob({
    short,
    label,
    get: () => sharedNow(id),
    set: (value) => setShared(id, value),
    reset: () => resetShared(id),
    hasStart: true,
    text: percent,
  });
/** What moves every line: how the pattern comes apart, and below it what each line has of its own, all together. */
export const chaosKnobs = (): SurfaceKnob[] => [
  ...LIVING_KNOBS.map(livingKnob),
  sharedKnob("amount", "Hits", "Hits"),
  sharedKnob("even", "Even", "Even"),
  sharedKnob("drop", "Drop", "Drop"),
  sharedKnob("accent", "Accn", "Accent"),
  sharedKnob("ghosts", "Ghst", "Ghosts"),
  buttonKnob({ short: "Gaps", label: "Gaps", press: interlock }),
  buttonKnob({ short: "New", label: "New beat", press: newBeat }),
  buttonKnob({ short: "Keep", label: "Keep bar", press: keepHeard }),
];

// Whole beats, written onto the lines

const writeKnob = (id: WriteKnob, short: string, label: string): SurfaceKnob =>
  rangeKnob({
    short,
    label,
    get: () => kit.get().writer.knobs[id],
    set: (value) => setWriter({ [id]: value }),
    start: WRITE_START[id],
    text: percent,
  });
/** A knob that goes through a few choices. Its value is the middle of the one it is on. */
const choiceKnob = (
  id: WriteKnob,
  own: { short: string; label: string },
  count: number,
  at: () => number,
  text: (at: number) => string,
): SurfaceKnob => ({
  ...stepKnob({
    ...own,
    min: 0,
    max: count - 1,
    get: at,
    set: (next) => setWriter({ [id]: (next + 0.5) / count }),
    text,
  }),
  reset: () => resetWriter(id),
  hasStart: true,
});
/** What a beat is written from: where its hits are, how it goes on, and how it moves while it plays. */
export const writeKnobs = (): SurfaceKnob[] => [
  writeKnob("busy", "Busy", "Busy"),
  writeKnob("broken", "Brkn", "Broken"),
  writeKnob("apart", "Aprt", "Apart"),
  writeKnob("gather", "Gthr", "Gather"),
  writeKnob("soft", "Soft", "Soft"),
  writeKnob("weight", "Wght", "Weight"),
  writeKnob("one", "One", "One"),
  writeKnob("space", "Spce", "Space"),
  choiceKnob(
    "bars",
    { short: "Bars", label: "Bars" },
    PHRASES.length,
    () => PHRASES.indexOf(phraseOf(kit.get().writer.knobs)),
    (at) => String(PHRASES[at]),
  ),
  writeKnob("vary", "Vary", "Vary"),
  writeKnob("fill", "Fill", "Fill"),
  choiceKnob(
    "cell",
    { short: "Cell", label: "Cell" },
    CELLS.length,
    () => CELLS.indexOf(cellOf(kit.get().writer.knobs)),
    (at) => (at ? String(CELLS[at]) : "off"),
  ),
  livingKnob("change"),
  livingKnob("rolls"),
  livingKnob("time"),
  buttonKnob({ short: "New", label: "New beat", press: writeOther }),
];

/** One knob for each track: how far it goes. Pressing it makes the others fit around it. */
export function anchorKnobs(): (SurfaceKnob | null)[] {
  const { parts } = kit.get();
  const order = orderNow();
  return Array.from({ length: PADS }, (_, pad) => {
    const line = parts.findIndex((part) => part.pad === pad);
    if (line < 0) return null;
    const isKept = wayOf(parts[line], line) === "keep";
    return {
      ...rangeKnob({
        short: `Tr${pad + 1}`,
        label: `Track ${pad + 1}`,
        hint: line === order[0] ? "anchor" : "",
        isSilent: isKept,
        get: () => chaosOf(kit.get().parts[line], line),
        set: (value) => setChaos(line, value),
        text: (value) => (isKept ? "stays" : percent(value)),
      }),
      tap: () => setAnchor(line),
    };
  });
}

// Reactions

const THEN_WORDS: Record<Chain["then"], string> = {
  ...{ hit: "hits", roll: "rolls", skip: "rests", jump: "reset", join: "joins", echo: "echo", threes: "3s" },
  ...{ stop: "stops", loud: "loud", soft: "soft", flip: "flips", back: "back", stick: "stick" },
};
/** One reaction to a row, read from left to right. */
export const reactKnobs = (): SurfaceKnob[] =>
  chainsNow().flatMap((chain, i) => {
    const now = () => chainsNow()[i];
    const isOff = !chain.every;
    const line = (id: "line" | "target", short: string, label: string): SurfaceKnob =>
      stepKnob({
        short,
        label,
        isSilent: isOff,
        min: 0,
        max: kit.get().parts.length - 1,
        get: () => inOrder().indexOf(now()[id]),
        set: (at) => setChain(i, { [id]: inOrder()[at] }),
        text: (at) => String(kit.get().parts[inOrder()[at]].pad + 1),
      });
    return [
      line("line", `Whn${i + 1}`, "When"),
      stepKnob({
        short: `Hit${i + 1}`,
        label: "Hits",
        min: 0,
        max: COUNTS.length - 1,
        start: 0,
        get: () => Math.max(0, COUNTS.indexOf(now().every)),
        set: (at) => setChain(i, { every: COUNTS[at] }),
        text: (at) => (at ? String(COUNTS[at]) : "off"),
      }),
      line("target", `The${i + 1}`, "Then"),
      stepKnob({
        short: `Doe${i + 1}`,
        label: "Does",
        isSilent: isOff,
        min: 0,
        max: REACTIONS.length - 1,
        get: () => REACTIONS.indexOf(now().then),
        set: (at) => setChain(i, { then: REACTIONS[at] }),
        text: (at) => THEN_WORDS[REACTIONS[at]],
      }),
    ];
  });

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

const undoKnob = () => buttonKnob({ short: "Undo", label: "Undo", isOff: !canUndo.get(), press: undo });

const partOf = (i: number): Part => {
  const part = kit.get().parts[i];
  return {
    short: `Tr${part.pad + 1}`,
    label: labelOf(part),
    muted: part.muted,
    setMuted: (next) => setMuted(i, next),
    line: wovenLine(i),
  };
};

registerSurface("drums", {
  core: lineKnobs,
  write: chaosKnobs,
  parts: () => inOrder().map(partOf),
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
