/**
 * Finds the smoothest way through several chords at once. Line and Bridge ask
 * the same question with different notes fixed.
 */
import {
  bassNear,
  HIGHEST_NOTE,
  type LoopChord,
  LOWEST_NOTE,
  neededTones,
  pitchClass,
  spacingCost,
  sum,
  tonesOf,
  travel,
  VOICES,
  withNotes,
} from "./chords.ts";
import { CHORD_TYPES } from "./chordTypes.ts";

/** How far a voice may end up from where its slot expects it, in semitones. */
const WINDOW = 3;
/** The cost of a chord the path has already been through. */
const REPEAT = 6;
/** The cost of a bass that isn't in the chord above it. */
const FOREIGN_BASS = 2;
const CLOSEST_VOICES = 3;
/** The least time a chord of a bridge gets, in 16ths. */
const SHORTEST_SHARE = 2;

/** One chord to find: about where its notes lie, which of them are given, and how strongly it stays near them. */
type Slot = { near: number[]; fixed: (number | null)[]; stay: number };
type Candidate = { upper: number[]; root: number; tones: number; cost: number };

const maskOf = (tones: number[]) => tones.reduce((mask, tone) => mask | (1 << pitchClass(tone)), 0);

/** The plainest chord for every set of pitch classes that is one. */
const KNOWN = new Map<number, { root: number; rank: number }>();
for (const type of CHORD_TYPES) {
  for (let root = 0; root < 12; root++) {
    for (const tones of [tonesOf(root, type), neededTones(root, type)]) {
      const known = KNOWN.get(maskOf(tones));
      if (!known || type.rank < known.rank) KNOWN.set(maskOf(tones), { root, rank: type.rank });
    }
  }
}

function candidates({ near, fixed, stay }: Slot): Candidate[] {
  const found: Candidate[] = [];
  const bass = fixed[0];
  const add = (upper: number[]) => {
    const voice = upper.length + 1;
    if (voice === VOICES) {
      const tones = maskOf(upper);
      const chord = KNOWN.get(tones);
      if (!chord) return;
      const isForeign = bass !== null && !(tones & (1 << pitchClass(bass)));
      const cost =
        chord.rank + spacingCost(upper) + stay * travel(near, [near[0], ...upper]) + (isForeign ? FOREIGN_BASS : 0);
      found.push({ upper, tones, root: chord.root, cost });
      return;
    }
    const given = fixed[voice];
    const low = Math.max((upper.at(-1) ?? bass ?? LOWEST_NOTE) + 1, given ?? near[voice] - WINDOW);
    const high = Math.min(HIGHEST_NOTE, given ?? near[voice] + WINDOW);
    for (let note = low; note <= high; note++) add([...upper, note]);
  };
  add([]);
  return found;
}

/** The chords with the least movement in all from `before`, through every slot, and on to `after`. Null when nothing fits. */
function findPath(before: number[], slots: Slot[], after: number[] | null): number[][] | null {
  type Step = Candidate & { total: number; from: Step | null };
  const isStep = (step: Step | null): step is Step => step !== null;
  const start: Step = {
    upper: before.slice(1),
    tones: maskOf(before.slice(1)),
    root: 0,
    cost: 0,
    total: 0,
    from: null,
  };
  // Squared, so a long way is shared out over the steps.
  const move = (from: Step, to: Candidate) => {
    let cost = travel(from.upper, to.upper) ** 2 / 4;
    for (let step: Step | null = from; step; step = step.from) if (step.tones === to.tones) cost += REPEAT;
    return cost;
  };
  let steps: Step[] = [start];
  const last: Candidate[] = after ? [{ upper: after.slice(1), tones: maskOf(after.slice(1)), root: 0, cost: 0 }] : [];
  for (const options of [...slots.map(candidates), ...(after ? [last] : [])]) {
    const next = options.map((option): Step | null => {
      let best: Step | null = null;
      for (const from of steps) {
        const total = from.total + option.cost + move(from, option);
        if (!best || total < best.total) best = { ...option, total, from };
      }
      return best;
    });
    steps = next.filter(isStep);
    if (!steps.length) return null;
  }
  let at: Step | null = steps.reduce((best, step) => (step.total < best.total ? step : best));
  if (after) at = at.from;
  const path: Step[] = [];
  for (; at?.from; at = at.from) path.unshift(at);
  let bass = before[0];
  return path.map(({ upper, root }, i) => {
    bass = slots[i].fixed[0] ?? bassNear(root, bass, upper[0]);
    return [bass, ...upper];
  });
}

const pinnedNotes = ({ notes, pins }: LoopChord) => notes.map((note, i) => (pins[i] ? note : null));

export type LineOptions = {
  voice: number;
  /** Steps each chord moves on from the one before: 0 holds the note. */
  by: number;
  /** The scale to walk, as pitch classes. Without one the steps are semitones. */
  scale?: number[] | null;
  /** The last chord the line reaches. */
  through: number;
};

/** Walks one voice from chord `from` through the ones after it, and finds chords that hold each of its notes. */
export function line(loop: LoopChord[], from: number, { voice, by, scale, through }: LineOptions): LoopChord[] | null {
  let note = loop[from].notes[voice];
  const slots: Slot[] = [];
  for (const chord of loop.slice(from + 1, through + 1)) {
    note = walk(note, by, scale ?? null);
    const fixed = pinnedNotes(chord);
    if (note < LOWEST_NOTE || note > HIGHEST_NOTE || (fixed[voice] ?? note) !== note) return null;
    fixed[voice] = note;
    // The other voices make room where the line comes close.
    const near = chord.notes.map((other, i) =>
      i < voice
        ? Math.min(other, note - (voice - i) * CLOSEST_VOICES)
        : i > voice
          ? Math.max(other, note + (i - voice) * CLOSEST_VOICES)
          : note,
    );
    slots.push({ near, fixed, stay: 0.5 });
  }
  if (!slots.length) return null;
  const path = findPath(loop[from].notes, slots, loop[through + 1]?.notes ?? null);
  return path && loop.map((chord, i) => (i > from && i <= through ? withNotes(chord, path[i - from - 1]) : chord));
}

function walk(note: number, by: number, scale: number[] | null) {
  for (let left = Math.abs(by); left > 0; left--) {
    do note += Math.sign(by);
    while (scale?.length && !scale.includes(pitchClass(note)));
  }
  return note;
}

/**
 * Puts `count` chords between chord `from` and chord `to` in place of any there
 * now, each a small step on from the last. They share the time those chords had,
 * so the loop keeps its length. `to` may be the first chord, after the last.
 */
export function bridge(loop: LoopChord[], from: number, to: number, count: number): LoopChord[] | null {
  const end = to > from ? to : loop.length;
  const lengths = share(sum(loop.slice(from, end).map(({ length }) => length)), count + 1);
  const target = loop[to].notes;
  if (!lengths || (to < from && to !== 0)) return null;
  const between = loop.slice(from + 1, end);
  const slots = Array.from({ length: count }, (_, i): Slot => {
    const near = loop[from].notes.map((note, voice) =>
      Math.round(note + ((target[voice] - note) * (i + 1)) / (count + 1)),
    );
    // Pins stay when the chords they are in do.
    const fixed = between.length === count ? pinnedNotes(between[i]) : near.map(() => null);
    return { near: near.map((note, voice) => fixed[voice] ?? note), fixed, stay: 0.3 };
  });
  const path = findPath(loop[from].notes, slots, target);
  if (!path) return null;
  return [
    ...loop.slice(0, from),
    { ...loop[from], length: lengths[0] },
    ...path.map((notes, i) => ({
      length: lengths[i + 1],
      notes,
      pins: between.length === count ? between[i].pins : notes.map(() => false),
    })),
    ...loop.slice(end),
  ];
}

/** Splits a length as evenly as it goes, with the longest first, in 8ths unless it is odd. */
function share(total: number, count: number): number[] | null {
  const unit = total % 2 ? 1 : 2;
  const lengths: number[] = [];
  for (let left = count; left > 0; left--) {
    const rest = total - sum(lengths);
    const each = Math.ceil(rest / left / unit) * unit;
    if (rest - each < (left - 1) * SHORTEST_SHARE) return null;
    lengths.push(each);
  }
  return lengths;
}

/** Puts the bass of one chord under every other, where it fits. */
export function holdBass(loop: LoopChord[], from: number): LoopChord[] {
  const [bass] = loop[from].notes;
  return loop.map((chord) =>
    chord.pins[0] || chord.notes[1] <= bass ? chord : withNotes(chord, [bass, ...chord.notes.slice(1)]),
  );
}
