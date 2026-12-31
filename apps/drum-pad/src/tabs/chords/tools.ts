import {
  barsFor,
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
import { changeLoop, changeNotes, chords, hear, keepTrying, selectChord, setBars, tryDoor, tryLoop } from "./chords.ts";
import type { Idea } from "./ideas.ts";

/** How doors are grouped, by how many notes the two plain chords share. */
export const REACHES = [{ shared: 2 }, { shared: 1 }, { shared: 0 }];

/** The ways a line can walk. */
export const WALKS = [
  { by: -1, inScale: true, text: "↓↓" },
  { by: -1, inScale: false, text: "↓" },
  { by: 0, inScale: false, text: "hold" },
  { by: 1, inScale: false, text: "↑" },
  { by: 1, inScale: true, text: "↑↑" },
];

/** The pages of controls, in the order of the bar. */
export const CHORDS_PAGES = ["write", "pulse", "shape", "mix"] as const;
export type ChordsPage = (typeof CHORDS_PAGES)[number];

/** How the tools are set. The knobs and the screen share it. */
export const tools = createValue({
  /** What is worked on: the chords, their rhythm, the mood of the loop, or every line. */
  page: "write" as ChordsPage,
  /** Its place in `REACHES`. */
  reach: 2,
  /** The line being tried, by its place in `WALKS`. */
  walk: null as number | null,
  /** The idea being tried on the screen, and the chord of it that is shown. */
  idea: null as string | null,
  at: 0,
});
export const setTools = (part: Partial<ReturnType<typeof tools.get>>) => tools.set({ ...tools.get(), ...part });
// A line or an idea that was kept or dropped is no longer being tried.
chords.onChange(({ trying }) => {
  const { walk, idea } = tools.get();
  if (!trying && (walk !== null || idea !== null)) setTools({ walk: null, idea: null });
});

const selectedChord = () => chords.get().loop[chords.get().selected];

/** Every move out of the chord before the selected one, or none with a single chord. */
function allDoors() {
  const { loop, selected } = chords.get();
  const { length } = loop;
  if (length === 1) return [];
  const before = loop[(selected - 1 + length) % length];
  return doors(before, loop[selected], length > 2 ? loop[(selected + 1) % length] : null);
}

export const doorsInReach = () => allDoors().filter(({ shared }) => shared === REACHES[tools.get().reach].shared);

/** The place of the door being tried among those in reach, or -1. */
export function doorAt() {
  const { trying, selected } = chords.get();
  if (!trying || tools.get().walk !== null) return -1;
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

/** Plays an idea without changing the loop. */
export function tryIdea({ id, at, loop, play }: Idea) {
  tryLoop(null);
  setTools({ idea: id, at, walk: null });
  tryLoop(loop, play);
}
/** Writes the idea being tried into the loop, and goes on from its chord. */
export function keepIdea() {
  const { at } = tools.get();
  keepTrying();
  // A chord past the end of the loop would never be heard.
  const { loop, bars } = chords.get();
  const needed = barsFor(loop);
  if (bars && bars < needed) setBars(needed);
  selectChord(at);
}

/** The note Shade counts from. */
export const shadeHome = () => identify(selectedChord().notes).root;

export function turnShade(by: number) {
  const chord = selectedChord();
  changeNotes(turnTo(shades(chord, shadeHome()), chord.notes, by), "shade");
}

export function turnShift(by: number) {
  const notes = shift(selectedChord(), by, true);
  if (notes) changeNotes(notes, "shift");
}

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
  setTools({ walk });
  return true;
}

export function turnLine(by: number) {
  const { walk } = tools.get();
  const next = walk === null ? (by < 0 ? 1 : 3) : Math.max(0, Math.min(WALKS.length - 1, walk + by));
  if (next !== walk) tryLine(next);
}

export function turnChord(by: number) {
  const { selected, loop } = chords.get();
  selectChord(Math.max(0, Math.min(loop.length - 1, selected + by)));
}

export const hearSelected = () => hear([chords.get().selected]);
