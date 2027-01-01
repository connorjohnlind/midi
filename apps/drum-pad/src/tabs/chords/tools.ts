import {
  barsFor,
  bridge,
  createValue,
  doors,
  identify,
  line,
  MAX_CHORDS,
  mod,
  scalesFor,
  shades,
  shift,
  turnTo,
} from "@connorjohnlind/midi";
import {
  changeLoop,
  changeNotes,
  chords,
  hear,
  keepTrying,
  selectChord,
  setChord,
  tryDoor,
  tryLoop,
  varySection,
} from "./chords.ts";
import type { Idea } from "./ideas.ts";
import type { Lane } from "./lanes.ts";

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
export const CHORDS_PAGES = ["shape", "write", "bass", "pulse"] as const;
export type ChordsPage = (typeof CHORDS_PAGES)[number];

/** How the tools are set. The knobs and the screen share it. */
export const tools = createValue({
  /** What is worked on: a chord with 16 knobs, ideas for it and the next one, other chords over the same bass, or the rhythm. */
  page: "shape" as ChordsPage,
  /** What Shape changes: the open chord, or all of them. */
  scope: "chord" as "chord" | "loop",
  /** What Write has ideas for. */
  part: "change" as "change" | "next" | "loop",
  /** The decision about the chord that is open in Write. */
  lane: "root" as Lane,
  /** Whether the chord being tried had its color chosen, so that a new root takes it along. */
  hasColor: false,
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
  if (!trying && (walk !== null || idea !== null)) setTools({ walk: null, idea: null, hasColor: false });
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
export function tryIdea({ id, at, loop, play, hasColor = false }: Idea) {
  tryLoop(null);
  setTools({ idea: id, at, walk: null, hasColor });
  tryLoop(loop, play);
}
/** Writes the idea being tried into the loop, or into a variation of it, and goes on from its chord. */
export function keepIdea({ asVariation = false } = {}) {
  const { at, part } = tools.get();
  const { trying, bars } = chords.get();
  // A chord past the end of the loop would never be heard.
  const next = trying && bars ? Math.max(bars, barsFor(trying)) : bars;
  if (asVariation && trying) varySection({ loop: trying, bars: next });
  else keepTrying(next);
  // The next chord starts from where this one leads.
  if (part === "next") setTools({ lane: "root" });
  selectChord(at);
}

/** The note Shade counts from. */
export const shadeHome = () => identify(selectedChord().notes, selectedChord().built).root;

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

/** Puts the same kind of chord on another root, with every voice going to the nearest note. */
export function turnRoot(by: number) {
  const { notes, built } = selectedChord();
  const { root, type } = identify(notes, built);
  if (!type) return turnShift(by);
  setChord(mod(root + by, 12), type.id, "root");
}

export const hearSelected = () => hear([chords.get().selected]);
