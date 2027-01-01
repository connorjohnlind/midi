import {
  buttonKnob,
  euclid,
  type LineId,
  LONGEST_CYCLE,
  type Melody,
  mod,
  MOST_LINES,
  muteKnob,
  type Part,
  PITCH_ORDERS,
  type PitchOrder,
  rangeKnob,
  resizeMelody,
  shiftMelody,
  STEPS,
  stepKnob,
  type SurfaceKnob,
  type WovenLine,
} from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { fullName } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import { registerSurface } from "../../surface.ts";
import {
  change,
  chosenLines,
  ideasNow,
  LINE_NAMES,
  nextTune,
  placeSound,
  setTools,
  shownBar,
  tapSound,
  togglePin,
  tools,
  tryIdea,
} from "./actions.ts";
import {
  canUndo,
  dropIdea,
  edit,
  keepIdea,
  melodics,
  melodicsPlayer,
  melodicsTake,
  past,
  soundsIn,
  trying,
  undo,
} from "./melodics.ts";

const CORE_CHANNELS = [2, 3];
const NOTE_CHANNELS = [7, 8];
const LENGTH_CHANNELS = [9, 10];
const NOTE_KNOBS = 16;
const MIDDLE = 0.5;
const OCTAVE = 12;
/** How many tunes one turn of the dial shows. */
const TUNES = 100;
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

const ORDERS: Record<PitchOrder, { label: string; hint: string }> = {
  written: { label: "as is", hint: "as written" },
  back: { label: "back", hint: "last one first" },
  turning: { label: "turn", hint: "there and back" },
  jumps: { label: "jump", hint: "every third one" },
  drawn: { label: "dice", hint: "never the same" },
};

const now = () => melodics.state.get().lines[chosenLines()[0]].melody;
const aroundMiddle = (value: number, less: string, more: string) =>
  value === MIDDLE ? "as it is" : value < MIDDLE ? less : more;

type RangeId = "even" | "leaps" | "color" | "density" | "leash";
const range = (id: RangeId, short: string, label: string, start: number, hint: string): SurfaceKnob =>
  rangeKnob({
    short,
    label,
    start,
    hint,
    get: () => now()[id],
    set: (value) => change(id, (melody) => ({ ...melody, [id]: value })),
  });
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
  leaps: () => range("leaps", "Leap", "Leaps", MIDDLE, aroundMiddle(now().leaps, "closer", "wider")),
  color: () => range("color", "Colr", "Color", MIDDLE, aroundMiddle(now().color, "chord notes", "open notes")),
  density: () => range("density", "Dens", "Density", MIDDLE, aroundMiddle(now().density, "fewer", "more")),
  leash: () => range("leash", "Chng", "Change", MIDDLE, now().leash ? "every round" : "repeats"),
  even: () => range("even", "Even", "Even", 0, now().even ? "spread out" : "as written"),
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
  /** Turns through new tunes, one after another. Turning back finds the one before. */
  tune: (): SurfaceKnob => ({
    short: "Tune",
    label: "New tune",
    hint: "turn for another",
    read: () => ({ text: String((now().seed % TUNES) + 1), fill: (now().seed % TUNES) / TUNES }),
    turn: nextTune,
  }),
  loop: () => {
    const all = now().notes.filter(({ at }) => at < now().steps).length;
    return stepKnob({
      short: "Loop",
      label: "Note loop",
      min: Math.min(1, all),
      max: all,
      start: all,
      get: () => Math.min(all, now().pitchLoop ?? all),
      set: (next) => change("loop", (melody) => ({ ...melody, pitchLoop: next >= all ? null : next })),
      hint: now().pitchLoop ? `of ${all} notes` : "all notes",
    });
  },
  hold: () =>
    rangeKnob({
      short: "Hold",
      label: "Hold",
      start: MIDDLE,
      get: () => now().hold ?? MIDDLE,
      set: (hold) => change("hold", (melody) => ({ ...melody, hold })),
      hint: aroundMiddle(now().hold ?? MIDDLE, "shorter", "longer"),
    }),
  order: () => {
    const at = () => PITCH_ORDERS.indexOf(now().order ?? "written");
    return stepKnob({
      short: "Ordr",
      label: "Order",
      min: 0,
      max: PITCH_ORDERS.length - 1,
      start: 0,
      get: at,
      set: (next) => change("order", (melody) => ({ ...melody, order: PITCH_ORDERS[next] })),
      text: (i) => ORDERS[PITCH_ORDERS[i]].label,
      hint: ORDERS[PITCH_ORDERS[at()]].hint,
    });
  },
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

const backKnob = () =>
  buttonKnob({
    short: "Undo",
    label: "Undo",
    isOff: !canUndo(),
    press() {
      undo();
      return "Undo";
    },
  });
/** Turns through the ideas of the open page, and a tap keeps the one that plays. */
const ideaKnob = (): SurfaceKnob => {
  const ideas = ideasNow();
  const at = () => ideas.findIndex(({ id }) => id === trying.get()?.id);
  return {
    short: "Idea",
    label: "Idea",
    hint: at() < 0 ? "turn to try" : "tap to keep",
    read: () => ({ text: ideas[at()]?.name ?? "none", fill: (at() + 1) / Math.max(1, ideas.length) }),
    turn(steps) {
      const next = Math.max(-1, Math.min(ideas.length - 1, at() + steps));
      if (next < 0) dropIdea();
      else if (next !== at()) tryIdea(ideas[next]);
    },
    tap() {
      const name = ideas[at()]?.name;
      keepIdea();
      return name && `Kept ${name}`;
    },
    reset: dropIdea,
  };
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

const coreKnobs = (): SurfaceKnob[] => [
  ideaKnob(),
  knobs.tune(),
  knobs.leaps(),
  { ...knobs.color(), second: choice("harmony", "Chrd", "Chords", HARMONY) },
  knobs.octave(),
  { ...knobs.density(), second: choice("listen", "Lstn", "Listens", LISTEN) },
  knobs.even(),
  { ...knobs.length(), second: knobs.hold() },
  knobs.later(),
  { ...knobs.loop(), second: knobs.order() },
  knobs.accents(),
  choice("changes", "What", "What changes", CHANGES),
  knobs.leash(),
  backKnob(),
  lineKnob(),
  muteKnob(partOf(tools.get().line)),
];
/** The dials of the Knobs page, a row each: the notes, the way through them, the rhythm, and how it lives. */
export const dials = () => [
  ...[knobs.tune(), knobs.leaps(), knobs.color(), knobs.octave()],
  ...[knobs.loop(), knobs.order(), knobs.hold(), choice("harmony", "Chrd", "Chords", HARMONY)],
  ...[knobs.density(), knobs.even(), knobs.length(), knobs.later()],
  ...[
    knobs.accents(),
    choice("listen", "Lstn", "Listens", LISTEN),
    choice("changes", "What", "What changes", CHANGES),
    knobs.leash(),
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
  core: coreKnobs,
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
      turn: (steps) => withLine(line, () => coreKnobs()[i].turn(steps)),
      press: () => withLine(line, () => void (coreKnobs()[i].tap ?? coreKnobs()[i].reset)?.()),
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
