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
  pitchClass,
  type Placed,
  type Spread,
  tonesOf,
  travel,
  typeOf,
  voicings,
} from "./chords.ts";
import { type Key, scaleOf } from "./harmony.ts";

export type Recipe = {
  root: number;
  /** The id of its chord type, which holds both the kind and the color. */
  type: string;
  /** Null for the root. */
  bass: Placed | null;
  /** Null leaves it to the shortest way. */
  top: Placed | null;
  spread: Spread | null;
};

/** What a chord is at heart. Each kind has its own colors, from bare to clouded. */
export const KINDS = {
  minor: ["m", "m(add9)", "m6", "m6/9", "m7", "m(maj7)", "m9", "m11"],
  major: ["", "add9", "add11", "6", "6/9", "maj7", "maj9", "maj7♯11"],
  dominant: ["7", "9", "13", "7♯11", "7♭9", "7♯9", "7♯5"],
  open: ["sus2", "sus4", "7sus4", "7sus2", "9sus4"],
  bare: ["5"],
  diminished: ["dim", "m7♭5", "dim7"],
  augmented: ["aug", "maj7♯5"],
} as const satisfies Record<string, string[]>;
export type Kind = keyof typeof KINDS;
export const KIND_IDS = Object.keys(KINDS) as Kind[];
export const kindOf = (type: string): Kind =>
  KIND_IDS.find((kind) => (KINDS[kind] as readonly string[]).includes(type)) ?? "major";

/** How far a color goes: a plain chord, one note added to it, a seventh, a ninth, or more. */
const DEPTHS: Record<string, number> = {
  ...{ "": 0, m: 0, dim: 0, aug: 0, "5": 0, sus2: 0, sus4: 0 },
  ...{ add9: 1, "m(add9)": 1, add11: 1, "6": 1, m6: 1, "6/9": 1.5, "m6/9": 1.5 },
  ...{ maj7: 2, m7: 2, "7": 2, "7sus2": 2, "7sus4": 2, "m7♭5": 2, "maj7♯5": 2, "m(maj7)": 2.2, dim7: 2.2, "7♯5": 2.5 },
  ...{ maj9: 3, m9: 3, "9": 3, "9sus4": 3, "7♭9": 3.2, "7♯9": 3.4, m11: 4, "maj7♯11": 4, "13": 4, "7♯11": 4.2 },
};
/** The color of one kind of chord carried over to another: the one that goes as far. */
export function carryColor(type: string, kind: Kind): string {
  if (kindOf(type) === kind) return type;
  const far = (id: string) => Math.abs(DEPTHS[id] - DEPTHS[type]);
  return [...KINDS[kind]].reduce<string>((best, id) => (far(id) < far(best) ? id : best), KINDS[kind][0]);
}

/** What each note of a chord is to its root, as a number from 1 to 13. */
export function degreesOf(type: string): Map<number, number> {
  const { tones } = typeOf(type);
  const has = (tone: number) => tones.includes(tone);
  const degree = (tone: number) => {
    if (tone === 3 && has(4)) return 9;
    if (tone === 6) return has(7) ? 11 : 5;
    if (tone === 9) return type === "dim7" ? 7 : 13;
    return [1, 9, 9, 3, 3, 11, 5, 5, 5, 13, 7, 7][tone];
  };
  return new Map(tones.map((tone) => [degree(tone), tone]));
}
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
  const found = [degree, ...(STAND_INS[degree] ?? [])].find((each) => degrees.has(each));
  return found === undefined ? null : nearestTo(pitchClass(root + degrees.get(found)!), note);
}

/** What a spacing costs for not being the one asked for. */
function spreadCost(upper: number[], spread: Spread | null) {
  const span = upper[3] - upper[0];
  const gaps = upper.slice(1).map((note, i) => note - upper[i]);
  switch (spread) {
    case "tight":
      return Math.max(0, span - 7) * 6;
    case "close":
      return (Math.max(0, span - 12) + Math.max(0, 10 - span)) * 6;
    case "open":
      return Math.abs(span - 16) * 6;
    case "fourths":
      return gaps.reduce((cost, gap) => cost + Math.max(0, Math.abs(gap - 5.5) - 0.5) * 6, 0);
    case "wide":
      return Math.abs(span - 22) * 6;
    default:
      return 0;
  }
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
/** The notes of a recipe, with the shortest way for whatever it leaves open. Null when they don't fit. */
export function build(recipe: Recipe, { before, after, pinned }: Around): number[] | null {
  const { root, type: id, spread } = recipe;
  const type = typeOf(id);
  const pins = before.map((_, i) => (pinned?.pins[i] ? pinned.notes[i] : null));
  const top = recipe.top && findNote(recipe.top, root, id);
  // A note that was held for itself may not be in another chord. Then the chord finds its own.
  const isIn = (note: number) => tonesOf(root, type).includes(pitchClass(note));
  const wanted = pins[4] ?? (top !== null && isIn(top) ? top : null);
  const from = before.slice(1);
  const reach = spread || wanted !== null ? 12 : 6;
  const low = Math.max(LOWEST_NOTE + 12, (pins[0] ?? 0) + 1, wanted === null ? from[0] - reach : wanted - WIDEST);
  const high = Math.min(HIGHEST_NOTE, wanted ?? from[3] + reach);
  let best: number[] | null = null;
  let least = Infinity;
  for (const { upper, cost } of voicings(tonesOf(root, type), neededTones(root, type), low, high)) {
    if (wanted !== null && upper[3] !== wanted) continue;
    if (upper.some((note, i) => pins[i + 1] !== null && pins[i + 1] !== note)) continue;
    const way = travel(from, upper) + (after ? travel(upper, after.slice(1)) / 2 : 0);
    const total = cost + way / (spread ? 2 : 1) + spreadCost(upper, spread);
    if (total < least) [best, least] = [upper, total];
  }
  if (!best) return null;
  const bass = pins[0] ?? bassOf(recipe, before[0], best[0]);
  return bass === null ? null : [bass, ...best];
}

/** The bass of a recipe under its lowest voice, by the part it has in the chord. */
function bassOf({ root, type, bass }: Recipe, before: number, below: number): number | null {
  const note = bass && findNote(bass, root, type);
  if (note === null) return bassNear(root, before, below);
  if (note >= LOWEST_NOTE && note < below && note <= BASS_HIGHEST) return note;
  return bass!.degree === null ? null : bassNear(note, before, below);
}

/** The decisions a chord holds, or null when its notes make no chord that has a name. */
export function readRecipe({ notes, built }: Pick<LoopChord, "notes" | "built">): Recipe | null {
  const { root, type, bass } = identify(notes, built);
  if (!type) return null;
  const isOwn = built?.root === root && built.type === type.id;
  const kept = (placed: Placed | undefined, note: number) => (isOwn && placed?.note === note ? placed : null);
  return {
    root,
    type: type.id,
    bass: kept(built?.bass, notes[0]) ?? (bass === root ? null : placed(notes[0], root, type.id)),
    top: kept(built?.top, notes[4]),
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
export function cook(recipe: Recipe, chord: LoopChord, notes: number[]): LoopChord {
  const { root, type, bass, top, spread } = recipe;
  return {
    ...chord,
    notes,
    built: {
      ...{ root, type },
      ...(bass && { bass: { ...bass, note: notes[0] } }),
      ...(top && { top: { ...top, note: notes[4] } }),
      ...(spread && { spread }),
    },
  };
}

/** The plain chord a scale gives on one of its notes. */
function kindInScale(root: number, scale: number[]): Kind {
  const has = (by: number) => scale.includes(pitchClass(root + by));
  if (!has(7)) return has(6) && has(3) ? "diminished" : "augmented";
  return has(3) ? "minor" : "major";
}
/** The chord a scale gives on one of its notes, with a color that goes as far as the one wanted, or the next one short of it. */
export function chordInScale(root: number, wanted: string, scale: number[]): string {
  const has = (by: number) => scale.includes(pitchClass(root + by));
  const far = DEPTHS[wanted];
  const plain = kindInScale(root, scale);
  const kind = plain === "major" && far >= 2 && !has(11) ? "dominant" : plain;
  const fits = KINDS[kind].filter((id) => typeOf(id).tones.every(has));
  const near = (id: string) => Math.abs(DEPTHS[id] - far) + (DEPTHS[id] > far ? 0.5 : 0);
  return fits.reduce<string>((best, id) => (near(id) < near(best) ? id : best), fits[0] ?? KINDS[kind][0]);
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
