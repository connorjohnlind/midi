/**
 * A chord as a stack of decisions: its root, kind, color, bass, top note and spread. Each one can change while the
 * others stay, and the ones nobody made are filled in by the shortest way from the chord before.
 */
import {
  BASS_HIGHEST,
  bassNear,
  HIGHEST_NOTE,
  identify,
  type LoopChord,
  LOWEST_NOTE,
  mod,
  neededTones,
  notesOf,
  pitchClass,
  type Placed,
  type Spread,
  tonesOf,
  travel,
  VOICES,
  voicings,
} from "./chords.ts";
import { type ChordType, degreesOf, typeOf } from "./chordTypes.ts";
import { type Key, scaleOf } from "./harmony.ts";

export type Recipe = {
  root: number;
  /** The id of its chord type, which holds both the kind and the color. */
  type: string;
  /** Null for the root. */
  bass: Placed | null;
  /** Null leaves it to the shortest way. */
  top: Placed | null;
  /** The lowest note of the hand. Left out, it is wherever the hand lands. */
  low?: Placed | null;
  spread: Spread | null;
};

/** What stands in for a note the chord doesn't have. */
const STAND_INS: Record<number, number[]> = { 9: [1, 3], 11: [3, 9, 5], 13: [5, 7], 7: [1, 13], 3: [11, 9, 1], 5: [1] };

const nearestTo = (tone: number, note: number) => {
  const up = mod(tone - note, 12);
  return note + (up > 6 ? up - 12 : up);
};
/** Where a chosen note goes in a chord: the same part of it, as close as it can be to where it was. */
function findNote({ degree, note }: Placed, root: number, type: string): number | null {
  if (degree === null) return note;
  const degrees = degreesOf(type);
  const near = [degree, Math.floor(degree), ...(STAND_INS[Math.floor(degree)] ?? [])];
  const found = near.find((each) => degrees.has(each));
  return found === undefined ? null : nearestTo(pitchClass(root + degrees.get(found)!), note);
}

/** Which note of a hand was dropped an octave from a close one: the second from the top, the third, or both. */
const DROPS: Partial<Record<Spread, (upper: number[]) => number[]>> = {
  drop2: ([a, b, c, d]) => [b, c, a + 12, d],
  drop3: ([a, b, c, d]) => [b, a + 12, c, d],
  drop24: ([a, b, c, d]) => [c, a + 12, d, b + 12],
};
/** Whether a hand really is the drop it is called. Every other spacing is only as near as the chord lets it be. */
export function isDropped(upper: number[], spread: Spread): boolean {
  const close = DROPS[spread]?.(upper);
  if (!close) return true;
  return upper.length === 4 && close.every((note, i) => !i || note > close[i - 1]) && close[3] - close[0] < 12;
}

/** What a spacing costs for not being the one asked for. */
function spreadCost(upper: number[], spread: Spread | null) {
  const size = upper.length;
  const span = upper[size - 1] - upper[0];
  const more = (size - 4) * 3;
  const gaps = upper.slice(1).map((note, i) => note - upper[i]);
  const offBy = (least: number, most: number) =>
    gaps.reduce((cost, gap) => cost + Math.max(0, least - gap, gap - most) * 6, 0);
  switch (spread) {
    case "tight":
      return Math.max(0, span - 7 - more) * 6;
    case "close":
      return (Math.max(0, span - 12 - more) + Math.max(0, 10 - span)) * 6;
    case "open":
      return Math.abs(span - 16 - more) * 6;
    case "fourths":
      return offBy(5, 6);
    case "fifths":
      return offBy(6, 8);
    case "cluster":
      return offBy(1, 2);
    case "wide":
      return Math.abs(span - 22 - more) * 6;
    case "drop2":
    case "drop3":
    case "drop24":
      return isDropped(upper, spread) ? 0 : 60;
    default:
      return 0;
  }
}

/** What it costs when a color lies under the third or the seventh, which say what the chord is. */
function crownCost(upper: number[], root: number, type: ChordType) {
  const degrees = degreesOf(type.id);
  const guides = [3, 7].flatMap((degree) => (degrees.has(degree) ? [pitchClass(root + degrees.get(degree)!)] : []));
  const highest = upper.findLastIndex((note) => guides.includes(pitchClass(note)));
  return upper.filter((note, i) => i < highest && !guides.includes(pitchClass(note))).length;
}

/** The widest a hand of four voices is looked for. */
const WIDEST = 24;
type Around = {
  /** The notes of the chord before, which the voices leave from, and of the one after. */
  before: number[];
  after?: number[] | null;
  /** The chord whose pinned notes stay. */
  pinned?: LoopChord | null;
};
/** The five voices of a chord, and the notes between them that they have no room for. */
export type Made = { notes: number[]; more: number[] };
/** The most notes of a hand: two hands on a piano, over the bass. */
const MOST_IN_HAND = 7;
/** The notes of a recipe, with the shortest way for whatever it leaves open. Null when they don't fit. */
export function build(recipe: Recipe, { before, after, pinned }: Around): Made | null {
  const { root, type: id, spread } = recipe;
  const type = typeOf(id);
  const pins = before.map((_, i) => (pinned?.pins[i] ? pinned.notes[i] : null));
  const top = recipe.top && findNote(recipe.top, root, id);
  // A note that was held for itself may not be in another chord. Then the chord finds its own.
  const isIn = (note: number) => tonesOf(root, type).includes(pitchClass(note));
  const needed = neededTones(root, type);
  const size = Math.max(VOICES - 1, needed.length);
  if (size > MOST_IN_HAND) return null;
  const lowest = recipe.low ? findNote(recipe.low, root, id) : null;
  const wanted = pins[4] ?? (top !== null && isIn(top) ? top : null);
  const from = before.slice(1);
  const reach = spread || lowest !== null || wanted !== null ? 12 : 6;
  const low = Math.max(LOWEST_NOTE + 12, (pins[0] ?? 0) + 1, wanted === null ? from[0] - reach : wanted - WIDEST);
  const high = Math.min(HIGHEST_NOTE, wanted ?? from[3] + reach);
  const isStacked = spread === "crown" || type.tones.length > 5;
  let best: Made | null = null;
  let least = Infinity;
  const tones = size > VOICES - 1 ? needed : tonesOf(root, type);
  for (const { upper, cost } of voicings(tones, needed, low, high, size)) {
    if (wanted !== null && upper[size - 1] !== wanted) continue;
    if (lowest !== null && pins[1] === null && pitchClass(upper[0]) !== pitchClass(lowest)) continue;
    let total = cost + spreadCost(upper, spread) + (lowest === null ? 0 : Math.abs(upper[0] - lowest) / 2);
    if (isStacked) total += crownCost(upper, root, type) * (spread === "crown" ? 8 : 1);
    if (total >= least) continue;
    const hand = handIn(upper, from, pins);
    if (!hand) continue;
    total += (travel(from, hand) + (after ? travel(hand, after.slice(1)) / 2 : 0)) / (spread ? 2 : 1);
    if (total < least) {
      least = total;
      best = { notes: [0, ...hand], more: upper.filter((note) => !hand.includes(note)) };
    }
  }
  if (!best) return null;
  const bass = pins[0] ?? bassOf(recipe, before[0], best.notes[1]);
  return bass === null ? null : { ...best, notes: [bass, ...best.notes.slice(1)] };
}

/** The four notes of a bigger hand that are its voices: the outer two, and the inner two that move the least. */
function handIn(upper: number[], from: number[], pins: (number | null)[]): number[] | null {
  const fits = (hand: number[]) => hand.every((note, i) => pins[i + 1] === null || pins[i + 1] === note);
  if (upper.length === 4) return fits(upper) ? upper : null;
  let best: number[] | null = null;
  for (let a = 1; a < upper.length - 2; a++) {
    for (let b = a + 1; b < upper.length - 1; b++) {
      const hand = [upper[0], upper[a], upper[b], upper[upper.length - 1]];
      if (fits(hand) && (!best || travel(from, hand) < travel(from, best))) best = hand;
    }
  }
  return best;
}

/** The bass of a recipe under its lowest voice, by the part it has in the chord. */
function bassOf({ root, type, bass }: Recipe, before: number, below: number): number | null {
  const note = bass && findNote(bass, root, type);
  if (note === null) return bassNear(root, before, below);
  if (note >= LOWEST_NOTE && note < below && note <= BASS_HIGHEST) return note;
  return bass!.degree === null ? null : bassNear(note, before, below);
}

/** The decisions a chord holds, or null when its notes make no chord that has a name. */
export function readRecipe(chord: Pick<LoopChord, "notes" | "more" | "built">): Recipe | null {
  const { notes, built } = chord;
  const { root, type, bass } = identify(notesOf(chord), built);
  if (!type) return null;
  const isOwn = built?.root === root && built.type === type.id;
  const kept = (placed: Placed | undefined, note: number) => (isOwn && placed?.note === note ? placed : null);
  return {
    root,
    type: type.id,
    bass: kept(built?.bass, notes[0]) ?? (bass === root ? null : placed(notes[0], root, type.id)),
    top: kept(built?.top, notes[4]),
    low: kept(built?.low, notes[1]),
    spread: (isOwn && built.spread) || null,
  };
}
/** A note as the part it has in a chord, or as itself outside it. */
export function placed(note: number, root: number, type: string): Placed {
  const above = mod(note - root, 12);
  const [degree] = [...degreesOf(type)].find(([, tone]) => tone === above) ?? [null];
  return { degree, note };
}

/** The chord a recipe makes in a place of the loop. */
export function cook(recipe: Recipe, { more: _more, ...chord }: LoopChord, { notes, more }: Made): LoopChord {
  const { root, type, bass, top, low, spread } = recipe;
  return {
    ...chord,
    notes,
    ...(more.length && { more }),
    built: {
      ...{ root, type },
      ...(bass && { bass: { ...bass, note: notes[0] } }),
      ...(top && { top: { ...top, note: notes[4] } }),
      ...(low && { low: { ...low, note: notes[1] } }),
      ...(spread && { spread }),
    },
  };
}

/** Chords that lead on to a root. Each says how many semitones above it they stand. */
export const CHORD_LEADS = [
  { name: "fifth", by: 7, type: "7" },
  { name: "slip", by: 1, type: "7" },
  { name: "tense", by: 11, type: "dim7" },
  { name: "backdoor", by: 10, type: "7" },
  { name: "soft", by: 5, type: "m6" },
  { name: "waiting", by: 7, type: "9sus4" },
] as const;

/** Every other key, the ones that share the most notes with this one first. */
export function nearKeys(key: Key): { key: Key; shared: number }[] {
  const scale = scaleOf(key);
  return (["minor", "major"] as const)
    .flatMap((mode) => Array.from({ length: 12 }, (_, root): Key => ({ root, mode })))
    .filter(({ root, mode }) => root !== key.root || mode !== key.mode)
    .map((other) => ({ key: other, shared: scaleOf(other).filter((tone) => scale.includes(tone)).length }))
    .sort((a, b) => b.shared - a.shared || mod(a.key.root - key.root, 12) - mod(b.key.root - key.root, 12));
}
