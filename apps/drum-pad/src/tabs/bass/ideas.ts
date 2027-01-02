import {
  BASS_LANES,
  bassBar,
  type BassIdeasOver,
  bassIdeas,
  type BassLane,
  type BassLine,
  type BassSound,
  deepList,
  STEPS,
} from "@connorjohnlind/midi";
import { rhythmsNow } from "../drums/rhythms.ts";
import { aroundOf, chordOver, groundNow, type Line, startedFigure } from "./bass.ts";

const LONGEST = 8;

/** What makes two sounds the same to hear. */
export const keyOf = ({ step, note, length, accent, slides }: BassSound) => [step, note, length, accent, slides].join();

/** A function that works each thing out once, told apart by `idOf`. */
function remembered<A, B>(make: (from: A) => B, idOf: (from: A) => unknown = (from) => from): (from: A) => B {
  const known = new Map<unknown, B>();
  return (from) => {
    const id = idOf(from);
    if (!known.has(id)) known.set(id, make(from));
    return known.get(id)!;
  };
}

/** What can come of a bass in one lane, and how each would sound here. */
export function ideasFor(line: Line, lane: BassLane) {
  const ground = groundNow(line);
  // Without a note yet, they start from a plain bass.
  const from: BassLine = { figure: line.isWritten === false ? startedFigure() : line.figure, ground };
  // Only one that moves the ground stops it from following the chords.
  const lineOf = (made: BassLine): Line => ({ ...made, follows: line.follows && made.ground === ground });
  // The chords stay while the list grows, so each step is looked up once for every ground.
  const chordAt = remembered(chordOver);
  const around = remembered(
    ({ ground, ...made }: BassLine) => {
      const { groundAt, ...others } = aroundOf(lineOf({ ...made, ground }), chordAt);
      return { ...others, groundAt: remembered(groundAt) };
    },
    ({ ground }) => ground,
  );
  const over: BassIdeasOver = { aroundOf: around, rhythms: rhythmsNow() };
  const total = ground.reduce((sum, { length }) => sum + length, 0);
  const wide = Math.min(LONGEST, Math.max(2, Math.ceil(total / STEPS)));
  const soundsOf = (made: BassLine): BassSound[] =>
    Array.from({ length: wide }, (_, bar) => bassBar(made.figure, bar, around(made))).flat();
  const families = (each: BassLane) => bassIdeas(each, over, from);
  const others = BASS_LANES.filter((each) => each !== lane);
  return {
    list: deepList(
      from,
      families(lane),
      (made) => soundsOf(made).map(keyOf).join(" ") || null,
      // With nothing of its own to start from, as without a kick, the lane is empty.
      others.flatMap(families),
    ),
    from,
    lineOf,
    soundsOf,
    /** How many bars its drawing shows. */
    barsOf: (made: BassLine) => (made.ground !== ground ? wide : made.figure.steps === STEPS ? 1 : 2),
  };
}
