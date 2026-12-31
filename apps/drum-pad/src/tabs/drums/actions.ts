/** Everything a person can do to the drums, from the page or from a controller. */
import {
  ACCENT,
  ALL_START,
  type Beats,
  createValue,
  type DrumKnobId,
  type DrumLine,
  type LineCells,
  evenLine,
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

/** Changes the set, and remembers it as it was. `what` names a knob, whose turns belong together. */
function edit(change: (set: DrumSet) => Partial<DrumsState>, what = "") {
  const { parts, beats, all, morph } = drums.get();
  const before = { parts, beats, all, morph };
  const at = Date.now();
  if (!what || what !== last.what || at - last.at > ONE_TURN_MS) past.push(before);
  if (past.length > MOST_UNDOS) past.shift();
  last = { what, at };
  changeDrums(change(before));
  canUndo.set(true);
}

/** Whether there was anything to undo. */
export function undo(): boolean {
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
  past.length = 0;
  canUndo.set(false);
});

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
