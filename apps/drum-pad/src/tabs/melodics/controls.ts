import {
  euclid,
  type LineId,
  LONGEST_CYCLE,
  type Melody,
  mod,
  MOST_LINES,
  MOST_EACH,
  MOST_HITS_A_LOOP,
  MOST_PITCHES,
  type Part,
  PATHS,
  type PitchSource,
  rangeKnob,
  resizeMelody,
  shiftMelody,
  sourceOf,
  type SourceSettings,
  STEPS,
  stepKnob,
  type SurfaceKnob,
  withHits,
  withPitches,
  type WovenLine,
} from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { fullName } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import { registerSurface } from "../../surface.ts";
import {
  change,
  chosenLines,
  LINE_NAMES,
  placeSound,
  setTools,
  shownBar,
  tapSound,
  throwDice,
  togglePin,
  tools,
} from "./actions.ts";
import { edit, melodics, melodicsPlayer, melodicsTake, past, soundsIn, trying, undo } from "./melodics.ts";
import { isAllChosen } from "./pools.ts";

const CORE_CHANNELS = [2, 3];
const NOTE_CHANNELS = [7, 8];
const LENGTH_CHANNELS = [9, 10];
const NOTE_KNOBS = 16;
const MIDDLE = 0.5;
const OCTAVE = 12;
/** How many draws one turn of the dial shows. */
const DRAWS = 100;
const START_SPREAD = 0.4;
const LOWS = [24, 36, 48, 60, 72];
/** How many bars show whether a line repeats. */
const REPEAT_BARS = 16;

const LISTEN: { value: Melody["listen"]; label: string; hint: string }[] = [
  { value: "free", label: "no", hint: "its own rhythm" },
  { value: "lines", label: "gap", hint: "between lines" },
];
const HARMONY: { value: Melody["harmony"]; label: string; hint: string }[] = [
  { value: "stay", label: "stay", hint: "never move" },
  { value: "fit", label: "fit", hint: "soften clashes" },
  { value: "chord", label: "tone", hint: "chord notes" },
  { value: "follow", label: "flw", hint: "go with them" },
];
const CHANGES: { value: Melody["changes"]; label: string; hint: string }[] = [
  { value: "notes", label: "note", hint: "only notes" },
  { value: "rhythm", label: "hits", hint: "only the rhythm" },
  { value: "both", label: "all", hint: "notes and rhythm" },
];

const PATH_WORDS: Record<PitchSource["path"], { label: string; hint: string }> = {
  rise: { label: "up", hint: "low to high" },
  fall: { label: "down", hint: "high to low" },
  turn: { label: "turn", hint: "up and down" },
  jumps: { label: "jump", hint: "low, high, low" },
  walk: { label: "walk", hint: "step by step" },
  dice: { label: "dice", hint: "anywhere" },
};

const now = () => melodics.state.get().lines[chosenLines()[0]].melody;
const aroundMiddle = (value: number, less: string, more: string) =>
  value === MIDDLE ? "as it is" : value < MIDDLE ? less : more;

type RangeId = "even" | "leash";
const range = (id: RangeId, short: string, label: string, start: number, hint: string): SurfaceKnob =>
  rangeKnob({
    short,
    label,
    start,
    hint,
    get: () => now()[id],
    set: (value) => change(id, (melody) => ({ ...melody, [id]: value })),
  });
/** Whether the open line plays what was drawn for it, and nothing else since. */
const isDrawn = ({ source }: Melody) => !!source && !source.isWritten;
const isOwn = () => !isDrawn(now());
/** Draws the pitches of every chosen line again. */
const draw = (kind: string, make: (melody: Melody) => Partial<SourceSettings>) =>
  change(kind, (melody) => withPitches(melody, make(melody), harmony.chordAt(0)));
type SourceKnob = Omit<Parameters<typeof stepKnob>[0], "set"> & { make: (value: number) => Partial<SourceSettings> };
const sourceKnob = ({ make, ...knob }: SourceKnob) =>
  stepKnob({ ...knob, isSilent: isOwn(), set: (value) => draw(knob.label, () => make(value)) });
const lengths = (steps: number) =>
  steps % STEPS ? `${steps} steps` : `${steps / STEPS} ${steps === STEPS ? "bar" : "bars"}`;
/** A knob that turns through a list of choices. */
function choice<Id extends "listen" | "harmony" | "changes">(
  id: Id,
  short: string,
  label: string,
  options: { value: Melody[Id]; label: string; hint: string }[],
): SurfaceKnob {
  const at = () => options.findIndex(({ value }) => value === now()[id]);
  return stepKnob({
    short,
    label,
    min: 0,
    max: options.length - 1,
    get: at,
    set: (next) => change(id, (melody) => ({ ...melody, [id]: options[next].value })),
    text: (i) => options[i].label,
    hint: options[at()].hint,
  });
}

const knobs = {
  /** The pitches, as few or as many as wanted. */
  notes: () =>
    sourceKnob({
      short: "Note",
      label: "Notes",
      min: 1,
      max: MOST_PITCHES,
      get: () => sourceOf(now()).count,
      make: (count) => ({ count }),
      hint: "then again",
    }),
  spread: () =>
    rangeKnob({
      short: "Sprd",
      label: "Spread",
      get: () => sourceOf(now()).spread,
      set: (spread) => draw("spread", () => ({ spread })),
      start: START_SPREAD,
      hint: sourceOf(now()).spread ? "how far apart" : "one note",
      isSilent: isOwn() || isAllChosen(now()),
    }),
  path: () =>
    sourceKnob({
      short: "Path",
      label: "Path",
      min: 0,
      max: PATHS.length - 1,
      get: () => PATHS.indexOf(sourceOf(now()).path),
      make: (at) => ({ path: PATHS[at] }),
      text: (at) => PATH_WORDS[PATHS[at]].label,
      hint: PATH_WORDS[sourceOf(now()).path].hint,
    }),
  each: () =>
    sourceKnob({
      short: "Each",
      label: "Each",
      min: 1,
      max: MOST_EACH,
      get: () => sourceOf(now()).each,
      make: (each) => ({ each }),
      hint: sourceOf(now()).each === 1 ? "plays once" : "times in a row",
    }),
  hits: () => {
    const { steps } = now();
    return stepKnob({
      short: "Hits",
      label: "Hits",
      min: 0,
      max: Math.min(MOST_HITS_A_LOOP, steps),
      get: () => now().notes.filter(({ at }) => at < steps).length,
      set: (count) => change("hits", (melody) => ({ ...withHits(melody, count), density: MIDDLE })),
      hint: `in ${lengths(steps)}`,
    });
  },
  color: () =>
    rangeKnob({
      short: "Colr",
      label: "Color",
      start: MIDDLE,
      get: () => now().color,
      set: (color) =>
        change("color", (melody) => {
          const next = { ...melody, color };
          return isDrawn(melody) ? withPitches(next, {}, harmony.chordAt(0)) : next;
        }),
      hint: now().color === MIDDLE ? "the scale" : now().color < MIDDLE ? "chord notes" : "open notes",
      isSilent: isAllChosen(now()),
    }),
  leash: () => range("leash", "Chng", "Change", MIDDLE, now().leash ? "every round" : "repeats"),
  even: () => range("even", "Even", "Even", 0, now().even ? "spread out" : "as they fell"),
  /** Draws it all again with the same settings. Turning back finds what was there before. */
  dice: (): SurfaceKnob => ({
    short: "Dice",
    label: "Dice",
    hint: "draw again",
    read: () => {
      const at = sourceOf(now()).seed % DRAWS;
      return { text: String(at + 1), fill: at / DRAWS };
    },
    turn: throwDice,
    tap: () => throwDice(),
  }),
  octave: () =>
    stepKnob({
      short: "Oct",
      label: "Octave",
      min: 0,
      max: LOWS.length - 1,
      get: () => Math.max(0, LOWS.indexOf(now().low)),
      set: (next) =>
        change("octave", (melody) => {
          const by = LOWS[next] - melody.low;
          return {
            ...melody,
            low: LOWS[next],
            notes: melody.notes.map((note) => ({ ...note, pitch: note.pitch + by })),
            ...(melody.source && {
              source: { ...melody.source, pitches: melody.source.pitches.map((pitch) => pitch + by) },
            }),
            ...(melody.pools && { pools: melody.pools.map((pool) => pool.map((pitch) => pitch + by)) }),
          };
        }),
      text: (i) => String(i + 1),
      hint: `from ${fullName(now().low)}`,
    }),
  length: () =>
    stepKnob({
      short: "Len",
      label: "Length",
      min: 1,
      max: LONGEST_CYCLE,
      get: () => now().steps,
      set: (next) => change("cycle", (melody) => resizeMelody(melody, next)),
      hint: lengths(now().steps),
    }),
  later: () =>
    stepKnob({
      short: "Late",
      label: "Later",
      min: 0,
      max: now().steps - 1,
      start: 0,
      get: () => mod(now().shift, now().steps),
      set: (next) => change("shift", (melody) => shiftMelody(melody, next - mod(melody.shift, melody.steps))),
      hint: now().shift ? "steps" : "on time",
    }),
  hold: () =>
    rangeKnob({
      short: "Hold",
      label: "Hold",
      start: MIDDLE,
      get: () => now().hold ?? MIDDLE,
      set: (hold) => change("hold", (melody) => ({ ...melody, hold })),
      hint: aroundMiddle(now().hold ?? MIDDLE, "shorter", "longer"),
    }),
  accents: () => {
    const { accents } = now();
    const steps = accents.length || STEPS;
    return stepKnob({
      short: "Accn",
      label: "Accents",
      min: 0,
      max: steps,
      get: () => accents.filter(Boolean).length,
      set: (next) => change("accents", (melody) => ({ ...melody, accents: euclid(next, steps) })),
      hint: accents.length ? `every ${steps} steps` : "as written",
    });
  },
};

const lineKnob = () =>
  stepKnob({
    short: "Line",
    label: "Line",
    min: 0,
    max: MOST_LINES,
    get: () => (tools.get().forAll ? MOST_LINES : tools.get().line),
    set: chooseLine,
    text: (i) => (i === MOST_LINES ? "All" : LINE_NAMES[i]),
  });
/** Opens a line, or every line that plays with the number after the last one. */
export const chooseLine = (line: number) => setTools(line === MOST_LINES ? { forAll: true } : { line, forAll: false });

/** The knobs beside the keys: how the line goes through the notes that are chosen there, and its rhythm. */
export const keysKnobs = (): SurfaceKnob[] => [
  ...[knobs.notes(), knobs.path(), knobs.each(), { ...knobs.dice(), reset: undo }],
  ...[knobs.hits(), knobs.even(), knobs.hold(), knobs.leash()],
];

/**
 * The 16 knobs of a line, a row each: its pitches, where they lie, its rhythm, and its touch. An E16 has the same, with
 * the line to open and what changes under a held knob.
 */
export const shapeKnobs = (): SurfaceKnob[] => [
  ...[knobs.notes(), knobs.spread(), knobs.path(), knobs.each()],
  ...[
    knobs.octave(),
    knobs.color(),
    { ...choice("harmony", "Chrd", "Chords", HARMONY), isSilent: isAllChosen(now()) },
    { ...knobs.dice(), reset: undo },
  ],
  ...[knobs.hits(), knobs.even(), knobs.length(), knobs.later()],
  ...[
    knobs.hold(),
    knobs.accents(),
    { ...knobs.leash(), second: choice("changes", "What", "What changes", CHANGES) },
    { ...choice("listen", "Lstn", "Listens", LISTEN), second: lineKnob() },
  ],
];

const soundsShown = (id: LineId) => soundsIn(id, shownBar(melodicsPlayer.on ? 0 : null));
const plain = (note: number) => fullName(note).replace("♭", "b");
/** A knob for one note of the bar that is shown. */
function noteKnob(id: LineId, i: number): SurfaceKnob | null {
  const sound = soundsShown(id)[i];
  if (!sound) return null;
  const { note, length, step } = sound;
  const { low, notes } = melodics.state.get().lines[id].melody;
  const { scale } = harmony.chordAt(step);
  return {
    short: plain(note),
    label: `Step ${mod(step, STEPS) + 1}`,
    hint: length === 1 ? "1 step" : `${length} steps`,
    isPinned: !sound.isAdded && notes[sound.index].pinned,
    read: () => ({ text: plain(note), fill: (note - low) / (2 * OCTAVE) }),
    turn(steps) {
      let next = note;
      for (let left = Math.abs(steps); left > 0;) {
        next += Math.sign(steps);
        if (scale.includes(mod(next, OCTAVE))) left--;
      }
      if (next >= low && next <= low + 2 * OCTAVE) placeSound(id, `note ${step}`, sound, { note: next });
    },
    tap: () => tapSound(id, sound),
    reset: () => togglePin(id, sound),
    second: {
      short: `Ln${i + 1}`,
      label: "Length",
      read: () => ({ text: String(length), fill: length / STEPS }),
      turn: (steps) =>
        placeSound(id, `length ${step}`, sound, { length: Math.max(1, Math.min(STEPS, length + steps)) }),
    },
  };
}

/** How long a line's track has to be on a box, or null while the line keeps changing. */
function repeatsOf(id: LineId): number | null {
  const { steps } = melodics.state.get().lines[id].melody;
  const sounds = Array.from({ length: REPEAT_BARS }, (_, bar) => soundsIn(id, bar)).flat();
  const heard = new Map(sounds.map(({ step, note, velocity }) => [step, `${note} ${velocity}`]));
  const last = REPEAT_BARS * STEPS - steps;
  for (let step = 0; step < last; step++) if (heard.get(step) !== heard.get(step + steps)) return null;
  return steps;
}

/** A line as the page of all lines shapes it, together with the others. */
function wovenOf(id: LineId): WovenLine {
  const { steps, density, shift, even } = melodics.state.get().lines[id].melody;
  const shape = (kind: string, make: (melody: Melody) => Melody) => edit(`every ${kind}`, [id], make);
  return {
    velocityAt: (step) => melodics.ownVelocityAt(id, step),
    cycle: steps,
    setCycle: (next) => shape("cycle", (melody) => resizeMelody(melody, next)),
    amount: density,
    setAmount: (next) => shape("amount", (melody) => ({ ...melody, density: next })),
    even,
    setEven: (next) => shape("even", (melody) => ({ ...melody, even: next })),
    repeats: () => repeatsOf(id),
    shift,
    setShift: (next) => shape("shift", (melody) => shiftMelody(melody, next - melody.shift)),
  };
}
const partOf = (id: LineId): Part => ({
  short: LINE_NAMES[id].replace("ine", "n"),
  label: LINE_NAMES[id],
  muted: melodics.state.get().lines[id].muted,
  setMuted: (muted) => melodics.change(id, { muted }),
  line: wovenOf(id),
});

registerSurface("melodics", {
  core: shapeKnobs,
  write: () => Array.from({ length: NOTE_KNOBS }, (_, i) => noteKnob(tools.get().line, i)),
  parts: () => LINE_NAMES.map((_, id) => partOf(id)),
  player: melodicsPlayer,
  take: melodicsTake,
  sources: [melodics.state, tools, trying, past, harmony.key],
});

/** Runs with a line open, for a plain controller whose channels each have a line. */
function withLine<T>(line: LineId, run: () => T): T {
  if (tools.get().line !== line || tools.get().forAll) setTools({ line, forAll: false });
  return run();
}
for (const [line, channel] of CORE_CHANNELS.entries()) {
  setControllerPage(
    channel,
    Array.from({ length: NOTE_KNOBS }, (_, i) => ({
      turn: (steps) => withLine(line, () => shapeKnobs()[i].turn(steps)),
      press: () => withLine(line, () => void (shapeKnobs()[i].tap ?? shapeKnobs()[i].reset)?.()),
    })),
    [],
  );
}
for (const [line, channel] of NOTE_CHANNELS.entries()) {
  setControllerPage(
    channel,
    Array.from({ length: NOTE_KNOBS }, (_, i) => ({
      turn: (steps) => noteKnob(line, i)?.turn(steps),
      press: () => void noteKnob(line, i)?.tap?.(),
    })),
    [],
  );
  setControllerPage(
    LENGTH_CHANNELS[line],
    Array.from({ length: NOTE_KNOBS }, (_, i) => ({ turn: (steps) => noteKnob(line, i)?.second?.turn(steps) })),
    [],
  );
}
