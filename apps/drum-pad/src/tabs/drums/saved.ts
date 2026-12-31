import {
  ALL_START,
  type Beats,
  beatIdeas,
  type DrumKnobs,
  type DrumLine,
  emptyLine,
  evenLine,
  FIRST_BEAT,
  lineOf,
  withLongLoops,
  writtenLine,
} from "@connorjohnlind/midi";
import type { Settings } from "../../settings.ts";
import type { DrumPattern } from "./pattern.ts";

const FIRST_SEED = 7;
const START_LINES = 4;
/** How far beat B's seed is from beat A's in a new set. */
const NEXT_SEED = 4;

/** What a line plays on, whichever beat is on. A named drum's pad is kept by name, so every link uses it. */
export type DrumPart = { name: string | null; pad: number; muted: boolean };
/** What Undo and a link put back. */
export type DrumSet = {
  parts: DrumPart[];
  beats: Beats;
  /** The knobs for all lines. */
  all: DrumKnobs;
  /** From beat A at 0 to beat B at 1. */
  morph: number;
};

/** The saved drums. What an earlier version saved opens as beat A and plays the same. */
export function readDrums({ drums, seed = FIRST_SEED, macros, voices, pattern }: Settings): DrumSet {
  if (drums) return { ...drums, beats: drums.beats.map((lines) => lines.map(withLongLoops)) as Beats };
  if (!pattern && !macros && !voices && seed === FIRST_SEED) return firstSet();
  const { density, shift, polymeter, drop, accent } = { ...ALL_START, polymeter: 0, ...macros };
  const all = { ...ALL_START, drop, accent };
  if (pattern) return { ...setFrom(pattern), all };
  const each = <T>(make: (line: number) => T) => Array.from({ length: START_LINES }, (_, i) => make(i));
  return {
    parts: each((i) => ({ name: null, pad: i, muted: false, ...voices?.[i] })),
    beats: [
      each((i) => evenLine(seed, i, { density, shift, loops: polymeter })),
      each((i) => evenLine(seed + NEXT_SEED, i)),
    ],
    all,
    morph: 0,
  };
}

/** The set to start from. Beat B is beat A after its first few ideas, one of each. */
function firstSet(): DrumSet {
  const roles = FIRST_BEAT.map((_, role) => role);
  const ideas = [0, 1, 2];
  const next = ideas.reduce((beat, i) => beatIdeas(beat, roles)[i].beat, FIRST_BEAT);
  const linesOf = (beat: typeof FIRST_BEAT) => beat.map((hits) => lineOf(hits, blankLine()));
  return {
    parts: roles.map((pad) => ({ name: null, pad, muted: false })),
    beats: [linesOf(FIRST_BEAT), linesOf(next)],
    all: ALL_START,
    morph: 0,
  };
}

/** A written pattern as both beats, so B is a copy to change. */
export function setFrom(pattern: DrumPattern): DrumSet {
  const lines = pattern.map(({ velocities }) => writtenLine(velocities, FIRST_SEED));
  return {
    parts: pattern.map(({ name, muted }) => ({ name, pad: 0, muted })),
    beats: [lines, lines],
    all: ALL_START,
    morph: 0,
  };
}

/** A line with nothing on it, for both beats. */
export const blankLine = (): DrumLine => emptyLine(FIRST_SEED);
