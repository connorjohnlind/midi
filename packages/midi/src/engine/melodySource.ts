/**
 * Where a melody comes from when nobody writes it: a few pitches that turn in some order over a rhythm of another
 * length, both drawn from a seed. Nothing here is a tune. Every setting reaches from almost nothing to almost anything.
 */
import type { Chord } from "./harmony.ts";
import { KEYS_ABOVE, mod } from "./scale.ts";
import {
  type Melody,
  type MelodyNote,
  newMelodySettings,
  type PitchSource,
  pitchOnTurn,
  weightOf,
  withPins,
} from "./melody.ts";
import { random, STEPS } from "./rhythm.ts";

export const MOST_PITCHES = 16;
export const MOST_EACH = 8;
/** The most hits one loop can have. */
export const MOST_HITS_A_LOOP = 64;
/** Below this, Color leaves only notes of the chord, so that an order through them is an arpeggio. */
const ONLY_TONES = 0.25;
const SALT = { place: 50, from: 51, walk: 52, size: 53, drawn: 54, turn: 55 };
/** How much the strong places of a bar count against chance when hits are drawn. */
const STRENGTH = 0.13;
const LONGEST_NEW = 3;

type Over = Pick<Chord, "root" | "scale" | "tones">;
export type SourceSettings = Omit<PitchSource, "pitches" | "isWritten">;

const START: Omit<SourceSettings, "seed"> = { count: 5, spread: 0.4, path: "walk", each: 1 };
/** What a melody's pitches are made with, or would be. */
export const sourceOf = ({ source, seed }: Melody): SourceSettings => source ?? { ...START, seed };

function pitchesOf({ count, spread, path, seed }: SourceSettings, { root, scale, tones }: Over, melody: Melody) {
  const { low, color } = melody;
  const pool = color <= ONLY_TONES ? tones : scale;
  const keys = Array.from({ length: KEYS_ABOVE + 1 }, (_, i) => low + i).filter((note) => pool.includes(mod(note, 12)));
  const reach = Math.round(spread * (keys.length - 1));
  const free = keys.length - 1 - reach;
  // It starts on the root where there is room for that, near the middle.
  const roots = keys.flatMap((note, i) => (mod(note, 12) === root && i <= free ? [i] : []));
  const from = (roots.length ? roots : [Math.round(free / 2)]).reduce((near, i) =>
    Math.abs(i - free / 2) < Math.abs(near - free / 2) ? i : near,
  );
  const places = Array.from({ length: count }, (_, i) => i);
  const rising = places.map((i) => Math.round((i * reach) / Math.max(1, count - 1)));
  const turned = Math.floor(random(seed, SALT.from) * count);
  /** Another seed starts an order somewhere else in it. */
  const startedLater = (order: number[]) => places.map((i) => order[(i + turned) % count]);
  const ways: Record<PitchSource["path"], () => number[]> = {
    rise: () => startedLater(rising),
    fall: () => startedLater([...rising].reverse()),
    turn: () => startedLater(places.map((i) => Math.round(reach * (1 - Math.abs(1 - (2 * i) / count))))),
    jumps: () => startedLater(places.map((i) => rising[i % 2 ? count - 1 - (i >> 1) : i >> 1])),
    walk() {
      let at = 0;
      return places.map((i) => {
        const now = at;
        const size = 1 + Math.floor(random(seed, SALT.size, i) ** 2 * (1 + spread * 6));
        const next = at + (random(seed, SALT.walk, i) < 0.5 ? -size : size);
        // At an end it turns back.
        at = Math.max(0, Math.min(reach, next < 0 ? size : next > reach ? at - size : next));
        return now;
      });
    },
    dice: () => places.map((i) => Math.floor(random(seed, SALT.drawn, i) * (reach + 1))),
  };
  return ways[path]().map((step) => keys[from + step]);
}

const isFree = (melody: Melody) => (note: MelodyNote) => !note.pinned && note.at < melody.steps;

/** Which places of a loop are hit first. Strong ones are likelier, and the seed decides. */
const rankOf = (seed: number, at: number) => STRENGTH * weightOf(at) + random(seed, SALT.place, at);

/** Gives a melody as many hits, its strongest first. Those that stay keep their place. */
export function withHits(melody: Melody, count: number): Melody {
  const { steps, seed } = melody;
  const all = melody.notes.filter(({ at }) => at < steps);
  const pinned = all.filter((note) => note.pinned);
  const room = Math.max(0, Math.min(MOST_HITS_A_LOOP, steps, count) - pinned.length);
  const byRank = (a: number, b: number) => rankOf(seed, a) - rankOf(seed, b);
  const own = all
    .filter(isFree(melody))
    .map(({ at }) => at)
    .sort(byRank)
    .slice(0, room);
  const taken = new Set([...own, ...pinned.map(({ at }) => at)]);
  const open = Array.from({ length: steps }, (_, at) => at).filter((at) => !taken.has(at));
  const places = [...taken, ...open.sort(byRank).slice(0, room - own.length)].sort((a, b) => a - b);
  const known = new Map(all.map((note) => [note.at, note]));
  const notes = places.map((at, i) => {
    const gap = (places[i + 1] ?? steps) - at;
    const before = known.get(at) ?? all.findLast((note) => note.at < at) ?? all[0];
    const length = Math.min(gap, known.get(at)?.length ?? LONGEST_NEW);
    return { ...known.get(at), at, length, pitch: before?.pitch ?? melody.low + KEYS_ABOVE / 2 };
  });
  return { ...melody, notes: withSource(melody, notes) };
}
/** The notes with the pitches the source gives them the first time around. */
const withSource = (melody: Melody, notes: MelodyNote[]) =>
  melody.source && !melody.source.isWritten
    ? notes.map((note, i) => (note.pinned ? note : { ...note, pitch: pitchOnTurn({ ...melody, notes }, i) }))
    : notes;

/** Draws the pitches of a melody again with other settings. Its rhythm and the notes placed by hand stay. */
export function withPitches(melody: Melody, change: Partial<SourceSettings>, over: Over): Melody {
  const { count, spread, path, each, seed } = { ...sourceOf(melody), ...change };
  const settings = { count, spread, path, each, seed };
  const source: PitchSource = { ...settings, pitches: pitchesOf(settings, over, melody) };
  const next: Melody = { ...melody, leaps: 0.5, pitchLoop: null, source };
  return { ...next, notes: withSource(next, next.notes) };
}

/** Draws other pitches and another rhythm with the same settings. */
export function withSeed(melody: Melody, seed: number, over: Over): Melody {
  const hits = melody.notes.filter(({ at }) => at < melody.steps).length;
  const empty: Melody = { ...withPins(melody, { ...melody, notes: [] }), seed };
  return withPitches(withHits(empty, hits), { seed }, over);
}

/** A line that stops following its source: what it plays the first time around is now written, and can be moved by hand. */
export const written = (melody: Melody): Melody =>
  melody.source && !melody.source.isWritten
    ? { ...melody, notes: withSource(melody, melody.notes), source: { ...melody.source, isWritten: true } }
    : melody;

/** A line made from nothing but a seed and a few settings. */
export function newMelody(
  seed: number,
  over: Over,
  low: number,
  steps = 2 * STEPS,
  { hits = Math.round((steps / STEPS) * 5), ...settings }: Partial<SourceSettings> & { hits?: number } = {},
): Melody {
  const empty: Melody = { ...newMelodySettings(), notes: [], steps, low, seed };
  return withPitches(withHits(empty, hits), { ...settings, seed }, over);
}
