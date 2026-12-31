import {
  bridge,
  createValue,
  doors,
  identify,
  line,
  MAX_CHORDS,
  scalesFor,
  shades,
  shift,
  turnTo,
} from "@connorjohnlind/midi";
import { harmony } from "../../services.ts";
import { changeLoop, changeNotes, chords, hear, selectChord, tryDoor, tryLoop } from "./chords.ts";

/** The tools for the selected chord, in the order of the bar. */
export const TOOLS = ["doors", "shade", "color", "bass", "line", "bridge", "shift"] as const;
export type Tool = (typeof TOOLS)[number];

/** How doors are grouped, by how many notes the two plain chords share. */
export const REACHES = [
  { shared: 2, label: "Near" },
  { shared: 1, label: "Farther" },
  { shared: 0, label: "Farthest" },
];

/** The ways a line can walk. */
export const WALKS = [
  { by: -1, inScale: true, text: "↓↓" },
  { by: -1, inScale: false, text: "↓" },
  { by: 0, inScale: false, text: "hold" },
  { by: 1, inScale: false, text: "↑" },
  { by: 1, inScale: true, text: "↑↑" },
];

export type ChordsPage = "write" | "rhythm" | "vary" | "mix";

/** How the tools are set. The knobs and the screen share it. */
export const tools = createValue({
  /** What is worked on: the chords, their rhythm, how they vary, or the mutes. */
  page: "write" as ChordsPage,
  tool: "doors" as Tool,
  /** Its place in `REACHES`. */
  reach: 2,
  /** Whether Shade counts from the key's root, not the chord's. */
  fromKey: false,
  /** Whether Shift takes the bass along. */
  withBass: true,
  /** The line being tried, by its place in `WALKS`. */
  walk: null as number | null,
  /** How many chords the bridge being tried puts in. */
  count: null as number | null,
});
export const setTools = (part: Partial<ReturnType<typeof tools.get>>) => tools.set({ ...tools.get(), ...part });
// A line or bridge that was kept or dropped is no longer being tried.
chords.onChange(({ trying }) => {
  const { walk, count } = tools.get();
  if (!trying && (walk !== null || count !== null)) setTools({ walk: null, count: null });
});

const selectedChord = () => chords.get().loop[chords.get().selected];

/** Every move out of the chord before the selected one, or none with a single chord. */
export function allDoors() {
  const { loop, selected } = chords.get();
  const { length } = loop;
  if (length === 1) return null;
  const before = loop[(selected - 1 + length) % length];
  return { before, list: doors(before, loop[selected], length > 2 ? loop[(selected + 1) % length] : null) };
}

export const doorsInReach = () =>
  allDoors()?.list.filter(({ shared }) => shared === REACHES[tools.get().reach].shared) ?? [];

/** The place of the door being tried among those in reach, or -1. */
export function doorAt() {
  const { trying, selected } = chords.get();
  const { walk, count } = tools.get();
  if (!trying || walk !== null || count !== null) return -1;
  const notes = trying[selected].notes;
  return doorsInReach().findIndex((door) => door.notes.every((note, i) => note === notes[i]));
}

export function turnDoor(by: number) {
  const found = doorsInReach();
  if (!found.length) return;
  const at = doorAt();
  const next = at < 0 ? (by > 0 ? 0 : found.length - 1) : Math.max(0, Math.min(found.length - 1, at + by));
  if (next !== at) tryDoor(found[next].notes);
}

export function setReach(reach: number) {
  setTools({ reach: Math.max(0, Math.min(REACHES.length - 1, reach)) });
  if (chords.get().trying) tryLoop(null);
}

/** The note Shade counts from. */
export const shadeHome = () => (tools.get().fromKey ? harmony.key.get().root : identify(selectedChord().notes).root);

export function turnShade(by: number) {
  const chord = selectedChord();
  changeNotes(turnTo(shades(chord, shadeHome()), chord.notes, by), "shade");
}

export function turnShift(by: number) {
  const notes = shift(selectedChord(), by, tools.get().withBass);
  if (notes) changeNotes(notes, "shift");
}

/** The most chords a bridge can put after the selected one. */
export const bridgeRoom = (to: number) => {
  const { loop, selected } = chords.get();
  const between = (to > selected ? to : loop.length) - selected - 1;
  return MAX_CHORDS - loop.length + between;
};

/** Whether there is room and time for a chord between the selected one and the next. */
export function canAddBetween() {
  const { loop, selected } = chords.get();
  return loop.length > 1 && loop.length < MAX_CHORDS && loop[selected].length > 1;
}

/** Puts one chord, a small step from both, between the selected one and the next. They share its time. */
export function addBetween() {
  const { loop, selected } = chords.get();
  const found = bridge(loop, selected, (selected + 1) % loop.length, 1);
  if (!found) return;
  changeLoop(found);
  selectChord(selected + 1);
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Tries a line from the selected chord through the chord `through`. Returns false when no chords fit. */
export function tryLine(walk: number, through = chords.get().loop.length - 1): boolean {
  const { loop, selected, voice } = chords.get();
  const { by, inScale } = WALKS[walk];
  const found = line(loop, selected, { voice, by, through, scale: inScale ? scalesFor(loop)[selected] : null });
  if (!found) return false;
  tryLoop(found, range(selected, through));
  setTools({ walk, count: null });
  return true;
}

export function turnLine(by: number) {
  const { walk } = tools.get();
  const next = walk === null ? (by < 0 ? 1 : 3) : Math.max(0, Math.min(WALKS.length - 1, walk + by));
  if (next !== walk) tryLine(next);
}

/** Tries a bridge from the selected chord to the chord `to`. Returns false when no chords fit. */
export function tryBridge(to: number, count: number): boolean {
  const { loop, selected } = chords.get();
  const found = bridge(loop, selected, to, count);
  if (!found) return false;
  tryLoop(found, [...range(selected, selected + count), to > selected ? selected + count + 1 : 0]);
  setTools({ count, walk: null });
  return true;
}

export function turnChord(by: number) {
  const { selected, loop } = chords.get();
  selectChord(Math.max(0, Math.min(loop.length - 1, selected + by)));
}

export const hearSelected = () => hear([chords.get().selected]);
