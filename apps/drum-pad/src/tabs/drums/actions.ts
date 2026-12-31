/** Everything a person can do to the drums, from the page or from a controller. */
import {
  type DrumIdea,
  type Hits,
  lineOf,
  linesAt,
  ACCENT,
  ALL_START,
  type Beats,
  createValue,
  type DrumKnobId,
  type DrumLine,
  type LineCells,
  evenLine,
  euclid,
  lineFrom,
  loopOf,
  loopsFor,
  MOST_LOOP_STEPS,
  GHOST,
  HIT,
  LINE_START,
  sideAt,
  STEPS,
  writeStep,
} from "@connorjohnlind/midi";
import { swing } from "../../services.ts";
import { opened } from "../../opened.ts";
import { changeDrums, drums, type DrumsState, linesNow, padOf } from "./drums.ts";
import { roleFor } from "./pattern.ts";
import { blankLine, type DrumPart, type DrumSet } from "./saved.ts";

export type KnobId = DrumKnobId | "swing" | "morph";
/** How a step can sound, from silent to loudest. */
export type Level = "off" | "ghost" | "hit" | "accent";
export const LEVELS: Level[] = ["off", "ghost", "hit", "accent"];
const VELOCITIES: Record<Level, number> = { off: 0, ghost: GHOST, hit: HIT, accent: ACCENT };
export const MOST_LINES = 8;
const PADS = 16;
const MOST_UNDOS = 50;
/** Turns of one knob this close together are undone as one. */
const ONE_TURN_MS = 800;

const newSeed = () => Math.floor(Math.random() * 2 ** 31);
export const sideNow = () => sideAt(drums.get().morph);
export const levelOf = (velocity: number): Level =>
  !velocity ? "off" : velocity < 75 ? "ghost" : velocity < 110 ? "hit" : "accent";

// Undo

const past: DrumSet[] = [];
let last = { what: "", at: 0 };
export const canUndo = createValue(false);

/** The idea that plays now, and the set it would change. Any other change keeps it. */
export const trying = createValue<{ name: string; before: DrumSet } | null>(null);
const setNow = (): DrumSet => {
  const { parts, beats, all, morph } = drums.get();
  return { parts, beats, all, morph };
};
function remember(set: DrumSet) {
  past.push(set);
  if (past.length > MOST_UNDOS) past.shift();
  canUndo.set(true);
}

/** Changes the set, and remembers it as it was. `what` names a knob, whose turns belong together. */
function edit(change: (set: DrumSet) => Partial<DrumsState>, what = "") {
  keepIdea();
  const before = setNow();
  const at = Date.now();
  if (!what || what !== last.what || at - last.at > ONE_TURN_MS) remember(before);
  last = { what, at };
  changeDrums(change(before));
}

/** Whether there was anything to undo. */
export function undo(): boolean {
  if (trying.get()) {
    dropIdea();
    return true;
  }
  const before = past.pop();
  if (!before) return false;
  const { parts, chosen } = drums.get();
  last = { what: "", at: 0 };
  // Mutes and pads belong to the moment, so Undo only brings back lines.
  const kept = before.parts.length === parts.length ? parts : before.parts;
  changeDrums({ ...before, parts: kept, chosen: Math.min(chosen, before.parts.length - 1) });
  canUndo.set(past.length > 0);
  return true;
}

// A link replaces the whole set, so what came before it can't be undone into it.
opened.onChange(() => {
  trying.set(null);
  past.length = 0;
  canUndo.set(false);
});

// Ideas

/** The beat ideas start from: what plays, without the knobs for all lines, which go on shaping the result. */
export function hitsOf({ beats, all, morph }: DrumSet): Hits[] {
  const plain = { ...ALL_START, drop: all.drop, accent: all.accent };
  return linesAt(beats, plain, sideAt(morph)).map(({ cells }) =>
    cells.map(({ hit, written }) => (hit ? (written ?? HIT) : 0)),
  );
}
const withIdea = ({ beats, ...set }: DrumSet, { beat }: DrumIdea, side: number): DrumSet => {
  const from = beats[sideAt(set.morph)];
  // A line the idea leaves alone keeps its knobs as they are.
  const now = hitsOf({ beats, ...set });
  const isSame = (i: number) => String(now[i]) === String(beat[i]);
  const lines = from.map((line, i) => (isSame(i) ? line : lineOf(beat[i], line)));
  return { ...set, beats: beats.map((own, i) => (i === side ? lines : own)) as Beats, morph: side };
};
/** The beat an idea would leave, to draw it. */
export const ideaLines = (set: DrumSet, idea: DrumIdea) => {
  const side = sideAt(set.morph);
  const { beats, all } = withIdea(set, idea, side);
  return linesAt(beats, all, side);
};
/** Plays an idea in place of the beat, until it is kept or dropped. */
export function tryIdea(idea: DrumIdea) {
  const before = trying.get()?.before ?? setNow();
  changeDrums(withIdea(before, idea, sideAt(before.morph)));
  trying.set({ name: idea.name, before });
}
export function dropIdea() {
  const idea = trying.get();
  if (!idea) return;
  trying.set(null);
  const { beats, morph } = idea.before;
  changeDrums({ beats, morph });
}
export function keepIdea() {
  const idea = trying.get();
  if (!idea) return;
  trying.set(null);
  last = { what: "", at: 0 };
  remember({ ...idea.before, parts: drums.get().parts });
}
/** Puts the idea in the other beat and leaves this one as it was, to go between them. */
export function keepAsOther() {
  const idea = trying.get();
  if (!idea) return;
  const { before } = idea;
  const side = sideAt(before.morph);
  const made = drums.get().beats[side];
  keepIdea();
  changeDrums({
    beats: before.beats.map((lines, i) => (i === side ? lines : made)) as Beats,
    morph: 1 - side,
  });
}

/** Changes some lines of the beat you hear most of. */
const editLines = (change: (line: DrumLine, index: number) => DrumLine, what?: string) =>
  edit(({ beats }) => {
    const { forAll, chosen, morph } = drums.get();
    const side = sideAt(morph);
    return {
      beats: beats.map((lines, i) =>
        i === side ? lines.map((line, at) => (forAll || at === chosen ? change(line, at) : line)) : lines,
      ) as Beats,
    };
  }, what);

/** Changes the chosen line, even while the knobs shape all of them. */
const editLine = (change: (line: DrumLine) => DrumLine, what?: string) =>
  edit(({ beats }) => {
    const { chosen, morph } = drums.get();
    const side = sideAt(morph);
    return {
      beats: beats.map((lines, i) =>
        i === side ? lines.map((line, at) => (at === chosen ? change(line) : line)) : lines,
      ) as Beats,
    };
  }, what);

// Knobs

const chosenLine = () => drums.get().beats[sideNow()][drums.get().chosen];

/** Where a knob stands, from 0 to 1. */
export function valueOf(id: KnobId): number {
  const { forAll, all, morph } = drums.get();
  if (id === "swing") return swing.get();
  if (id === "morph") return morph;
  return forAll ? all[id] : chosenLine().knobs[id];
}

export function startOf(id: KnobId): number {
  if (id === "swing" || id === "morph") return 0;
  if (drums.get().forAll) return ALL_START[id];
  return { ...LINE_START, ...chosenLine().start }[id];
}

/** Turns one of the knobs for all lines, whichever line is chosen. */
export function turnAll(id: DrumKnobId | "swing", value: number) {
  if (id === "swing") swing.set(value);
  else edit(({ all }) => ({ all: { ...all, [id]: value } }), `all ${id}`);
}

export function turn(id: KnobId, value: number) {
  const { forAll, chosen } = drums.get();
  if (id === "morph") edit(() => ({ morph: value }), id);
  else if (id === "swing" || forAll) turnAll(id, value);
  else editLines((line) => ({ ...line, knobs: { ...line.knobs, [id]: value } }), `${chosen} ${id}`);
}

/** How many hits Density gives the chosen line. */
export function setCount(count: number, what = "count") {
  const { chosen } = drums.get();
  editLine((line) => {
    const steps = loopOf(line);
    return { ...line, knobs: { ...line.knobs, density: Math.max(0, Math.min(steps, count)) / steps } };
  }, `${chosen} ${what}`);
}

/** Changes the loop's length. A longer loop goes on with what the line already plays. */
export function setLength(length: number) {
  editLine((line) => {
    const before = loopOf(line);
    const steps = Math.max(1, Math.min(MOST_LOOP_STEPS, length));
    const isNew = line.written.slice(before).every((velocity) => (velocity ?? null) === null);
    const written =
      steps > before && isNew
        ? Array.from({ length: steps }, (_, step) => line.written[step % before] ?? null)
        : line.written;
    return { ...line, written, knobs: { ...line.knobs, loops: loopsFor(steps, line.most) } };
  });
}

/** The same number of hits, as far apart as they can be. */
export const spreadEvenly = () =>
  editLine((line) => {
    const steps = loopOf(line);
    const own = drums.get().chosen;
    const hits = linesNow()[own].cells.filter(({ hit }) => hit).length;
    const bar = Math.min(steps, STEPS);
    const count = Math.max(1, Math.min(bar, Math.round((hits * bar) / steps)));
    const { order } = lineFrom(euclid(count, bar), line.seed);
    return { ...line, order, written: [], knobs: { ...line.knobs, shift: 0, density: count / bar } };
  });

const chosenShift = () => Math.round(chosenLine().knobs.shift * (STEPS - 1));
/** Whether the hits can move that way. A loop over a bar can't go before where it was written. */
export const canMove = (by: number) =>
  loopOf(chosenLine()) <= STEPS || (by < 0 ? chosenShift() > 0 : chosenShift() < 15);
/** Moves every hit of the chosen line, around the loop. */
export function moveHits(by: number) {
  const around = Math.min(STEPS, loopOf(chosenLine()));
  const shift = (chosenShift() + by + around) % around;
  editLine((line) => ({ ...line, knobs: { ...line.knobs, shift: shift / (STEPS - 1) } }));
}

// Lines and steps

/** Chooses a line, for the steps and the knobs. */
export const choose = (chosen: number) => changeDrums({ chosen, forAll: false });
export const shapeAll = (forAll: boolean) => changeDrums({ forAll });

/** Which 16 steps of the open line a controller writes, counted from 0. */
export const writeBar = createValue(0);
export const barCount = () => Math.ceil(linesNow()[drums.get().chosen].cells.length / STEPS);
/** The first step a controller writes. A shorter line than before shows its last bar. */
export const firstWritten = () => Math.min(writeBar.get(), barCount() - 1) * STEPS;

/** The level a step shows, counted from 0 in the chosen line. */
export const levelAt = (step: number): Level => levelOfCell(linesNow()[drums.get().chosen].cells[step]);
export const levelOfCell = (cell?: LineCells["cells"][number]): Level =>
  cell?.hit ? levelOf(cell.written ?? HIT) : "off";

export function setLevel(step: number, level: Level, what?: string) {
  const { chosen } = drums.get();
  if (step >= linesNow()[chosen].cells.length) return;
  edit(({ beats, all, morph }) => ({ beats: writeStep(beats, all, morph, chosen, step, VELOCITIES[level]) }), what);
}

/** Writes a step at this level, or silences one that already has it. */
export const tapStep = (step: number, level: Level = "hit") => setLevel(step, levelAt(step) === level ? "off" : level);

/** Writes a step of any line, which becomes the chosen one. The knobs go on shaping what they did. */
export function tapStepOf(index: number, step: number, level: Level) {
  if (index !== drums.get().chosen) changeDrums({ chosen: index });
  tapStep(step, level);
}

/** Leaves only one line on, or turns them all on when it is alone already. */
export function solo(index: number) {
  const { parts } = drums.get();
  const isAlone = parts.every(({ muted }, i) => muted === (i !== index));
  changeDrums({ parts: parts.map((part, i) => ({ ...part, muted: isAlone ? false : i !== index })) });
}

const changePart = (index: number, change: Partial<DrumPart>) =>
  changeDrums({ parts: drums.get().parts.map((part, i) => (i === index ? { ...part, ...change } : part)) });
export const setMuted = (index: number, muted: boolean) => changePart(index, { muted });
export function setPad(index: number, pad: number) {
  const { parts, pads } = drums.get();
  const { name } = parts[index];
  if (name === null) changePart(index, { pad });
  else changeDrums({ pads: { ...pads, [name]: pad } });
}

/** New hits for the lines the knobs shape. Their Drop and Accent stay. */
export const newHits = () =>
  editLines(({ knobs: { drop, accent } }, i) => {
    const line = evenLine(newSeed(), roleFor(drums.get().parts[i].name, i));
    return { ...line, knobs: { ...line.knobs, drop, accent } };
  });

/** Takes every hit off the lines the knobs shape, to write them from nothing. */
export const clearHits = () =>
  editLines((line) => ({
    ...line,
    written: [],
    knobs: { ...line.knobs, density: 0, shift: 0 },
    start: { ...line.start, density: 0 },
  }));

export function addLine() {
  const { parts } = drums.get();
  if (parts.length >= MOST_LINES) return;
  const used = parts.map(padOf);
  const pad = Array.from({ length: PADS }, (_, i) => i).find((i) => !used.includes(i)) ?? 0;
  edit(({ beats: [a, b] }) => ({
    parts: [...parts, { name: null, pad, muted: false }],
    beats: [
      [...a, blankLine()],
      [...b, blankLine()],
    ],
    chosen: parts.length,
    forAll: false,
  }));
}

export function removeLine() {
  const { parts, chosen } = drums.get();
  if (parts.length < 2) return;
  const without = <T>(list: T[]) => list.filter((_, i) => i !== chosen);
  edit(({ beats: [a, b] }) => ({
    parts: without(parts),
    beats: [without(a), without(b)],
    chosen: Math.min(chosen, parts.length - 2),
  }));
}

// Beats

/** Goes to the other beat. */
export const flip = () => turn("morph", sideNow() ? 0 : 1);
/** Makes the other beat a copy of this one. */
export const copyBeat = () => edit(({ beats }) => ({ beats: [beats[sideNow()], beats[sideNow()]] }));
