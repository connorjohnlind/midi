/**
 * A melody that strays from its written notes and comes back, fits the chords and
 * listens to other parts. Pure functions: the same input always gives the same bar.
 */
import type { Chord } from "./harmony.ts";
import { mod, moveBy } from "./lanes.ts";
import { KEYS_ABOVE, onKeys } from "./phrase.ts";
import { euclid, random, STEPS } from "./rhythm.ts";

export const MOST_MELODY_STEPS = 128;

/** Steps are 16ths from the start of the melody, and pitches are MIDI notes. */
export type MelodyNote = {
  at: number;
  length: number;
  pitch: number;
  /** Placed by hand: it always plays, at its own place and pitch. */
  pinned?: boolean;
};

export type Melody = {
  /** Sorted by place, one at a time. */
  notes: MelodyNote[];
  /** How long it is before it starts over. */
  steps: number;
  /** The lowest of its 25 keys. */
  low: number;
  /** Which changes the journey brings, and in which order. */
  seed: number;
  /** How far it goes when the journey is at its farthest. At 1 every note has changed once. */
  leash: number;
  changes: "notes" | "rhythm" | "both";
  /**
   * What it does when the chord changes: "stay" keeps every pitch, "fit" moves only
   * a note that rubs, "chord" plays only notes of the chord, and "follow" moves
   * the whole line with the chord.
   */
  harmony: "stay" | "fit" | "chord" | "follow";
  /** Whether its hits keep to the hits of another part, or keep off them. */
  listen: "free" | "with" | "around";
  /** How much it thins out in the bars where the drums are full. */
  give: number;
  /** 0.5 is as written. Below it notes go, the weakest places first, and above it notes are added. */
  density: number;
  /** 0.5 is as written. Below it the pitches come closer together, and above it they spread out. */
  leaps: number;
  /** 0.5 is as written. Below it notes move into the chord, and above it to the notes around it that don't rub. */
  color: number;
  /** How many notes give their pitch before the first one comes round again, or null for all. */
  pitchLoop: number | null;
  /** Repeats at its own length, from the start of the song. */
  accents: boolean[];
};

/** What a melody can hear. */
export type Around = {
  chordAt: (step: number) => Pick<Chord, "root" | "tones" | "scale">;
  /** The shared journey: 0 at home, and 1 at its farthest. */
  strayAt: (bar: number) => number;
  /** The other part's own hits, from before it listened to anything. */
  hitAt?: (step: number) => boolean;
  /** How full the drums are, from 0 to 1. */
  busyAt?: (bar: number) => number;
};

/** A note as it plays. Steps count from the start of the song. */
export type MelodySound = {
  step: number;
  length: number;
  note: number;
  accent: boolean;
  /** The written note that gives its place. */
  index: number;
  /** Added by Density. */
  isAdded: boolean;
  /** Whether the journey has changed it. */
  isStray: boolean;
};

export const newMelodySettings = (): Omit<Melody, "notes" | "steps" | "low" | "seed"> => ({
  leash: 0.5,
  changes: "both",
  harmony: "fit",
  listen: "free",
  give: 0,
  density: 0.5,
  leaps: 0.5,
  color: 0.5,
  pitchLoop: null,
  accents: euclid(5, STEPS),
});

/* The numbers that keep one random choice apart from another. */
const SALT = { order: 1, kind: 2, by: 3, give: 4, color: 5, weight: 6, start: 7, walk: 8, size: 9, turn: 10, hold: 11 };

/** What the journey does to one note: scale steps for its pitch, or 16ths for its place. */
type Change = { by: number; move: number };
const PITCH_MOVES = [-2, -1, 1, 2];
const PLACE_MOVES = [-2, -1, 1, 2];
/** How often a change is one of rhythm when both can change. */
const RHYTHM_SHARE = 0.4;

/**
 * The changes in place at a distance from home. A greater distance holds all the
 * changes of a smaller one, so each bar grows out of the one before.
 */
function changesAt({ notes, seed, leash, changes }: Melody, stray: number): Map<number, Change> {
  const free = notes.flatMap(({ pinned }, i) => (pinned ? [] : [i]));
  const order = free.sort((a, b) => random(seed, SALT.order, a) - random(seed, SALT.order, b));
  const count = Math.round(Math.max(0, Math.min(1, stray * leash)) * order.length);
  return new Map(
    order.slice(0, count).map((i) => {
      const isRhythm = changes === "rhythm" || (changes === "both" && random(seed, SALT.kind, i) < RHYTHM_SHARE);
      const moves = isRhythm ? PLACE_MOVES : PITCH_MOVES;
      const move = moves[Math.floor(random(seed, SALT.by, i) * moves.length)];
      return [i, isRhythm ? { by: 0, move } : { by: move, move: 0 }];
    }),
  );
}

/** Strong places first, in an order that never changes. */
const weightOf = (at: number) =>
  (at % 16 === 0 ? 0 : at % 8 === 0 ? 1 : at % 4 === 0 ? 2 : at % 2 === 0 ? 3 : 4) + random(at, SALT.weight) * 0.9;

type Hit = { step: number; index: number; turn: number; change?: Change; isAdded: boolean };

/** Where the hits of a bar fall. Each one stays in the bar it was written for. */
function hitsIn(melody: Melody, bar: number, { strayAt, hitAt, busyAt }: Partial<Around>): Hit[] {
  const { notes, steps, seed, density, listen, give } = melody;
  const start = bar * STEPS;
  const end = start + STEPS;
  const changes = changesAt(melody, strayAt?.(bar) ?? 0);
  const written: Hit[] = [];
  for (let pass = Math.floor(start / steps); pass * steps < end; pass++) {
    notes.forEach(({ at }, index) => {
      const step = pass * steps + at;
      if (step < start || step >= end || at >= steps) return;
      written.push({ step, index, turn: pass * notes.length + index, change: changes.get(index), isAdded: false });
    });
  }
  const isPinned = ({ index }: Hit) => !!notes[index].pinned;
  const free = written.filter((hit) => !isPinned(hit));

  const thinner = Math.min(1, density * 2);
  const least = written.length > free.length || !free.length ? 0 : 1;
  const strongest = [...free].sort((a, b) => weightOf(a.step) - weightOf(b.step));
  const kept = new Set(strongest.slice(0, Math.max(least, Math.round(free.length * thinner))));
  const busy = busyAt?.(bar) ?? 0;
  const stays = (hit: Hit) => kept.has(hit) && random(seed, SALT.give, hit.index) >= give * busy;

  const taken = new Map(written.filter(isPinned).map((hit) => [hit.step, hit]));
  const allows = (step: number) =>
    step >= start &&
    step < end &&
    !taken.has(step) &&
    (listen === "free" || !hitAt || hitAt(step) === (listen === "with"));
  // Notes that keep their place go first, so one that moves never pushes them away.
  const inOrder = free.filter(stays).sort((a, b) => +!!a.change?.move - +!!b.change?.move);
  for (const hit of inOrder) {
    const move = hit.change?.move ?? 0;
    const tries = [move, -move, 0, 1, -1, 2, -2, 3, -3];
    const by = tries.find((by) => allows(hit.step + by));
    if (by !== undefined) taken.set(hit.step + by, { ...hit, step: hit.step + by });
  }

  if (density > 0.5 && notes.length) {
    const open = Array.from({ length: STEPS }, (_, i) => start + i).filter(allows);
    open.sort((a, b) => weightOf(a) - weightOf(b));
    for (const step of open.slice(0, Math.round((density - 0.5) * 2 * open.length))) {
      const at = mod(step, steps);
      const before = notes.findLastIndex((note) => note.at <= at);
      const index = before < 0 ? notes.length - 1 : before;
      taken.set(step, { step, index, turn: Math.floor(step / steps) * notes.length + index, isAdded: true });
    }
  }
  return [...taken.values()].sort((a, b) => a.step - b.step);
}

/** Whether a melody has a hit of its own at a step, for another part to listen to. It leaves out what the melody itself listens to. */
export function ownHitAt(melody: Melody, step: number, strayAt?: Around["strayAt"]): boolean {
  return hitsIn(melody, Math.floor(step / STEPS), { strayAt }).some((hit) => hit.step === step);
}

/** Everything a melody starts in a bar. */
export function melodyBar(melody: Melody, bar: number, around: Around): MelodySound[] {
  const hits = hitsIn(melody, bar, around);
  if (!hits.length) return [];
  const { notes, accents } = melody;
  const after = nextHit(melody, bar + 1, around);
  return hits.map((hit, i) => {
    const { step, index, change, isAdded } = hit;
    const gap = (hits[i + 1]?.step ?? after) - step;
    return {
      step,
      length: Math.min(isAdded ? 1 : notes[index].length, gap),
      note: noteFor(melody, hit, around),
      accent: accents.length > 0 && accents[step % accents.length],
      index,
      isAdded,
      isStray: !!change,
    };
  });
}

/** What a melody starts at a step, or null. */
export const melodyNoteAt = (melody: Melody, step: number, around: Around): MelodySound | null =>
  melodyBar(melody, Math.floor(step / STEPS), around).find((sound) => sound.step === step) ?? null;

/** The first hit from a bar on, as far as the longest note can reach. */
function nextHit(melody: Melody, bar: number, around: Around): number {
  const longest = Math.max(...melody.notes.map(({ length }) => length));
  const last = bar + Math.ceil(longest / STEPS);
  for (let at = bar; at < last; at++) {
    const [first] = hitsIn(melody, at, around);
    if (first) return first.step;
  }
  return last * STEPS;
}

/** A half step above a note of the chord, which is the one clash that always rubs. */
const rubs = (pc: number, tones: number[]) => !tones.includes(pc) && tones.some((tone) => mod(pc - tone, 12) === 1);

function noteFor(melody: Melody, { step, index, turn, change, isAdded }: Hit, { chordAt }: Around): number {
  const { notes, low, seed, leaps, color, harmony, pitchLoop } = melody;
  const own = notes[index];
  if (own.pinned && !isAdded) return onKeys(own.pitch, low);
  const { root, tones, scale } = chordAt(step);
  let note = (pitchLoop ? notes[turn % Math.min(pitchLoop, notes.length)] : own).pitch;
  note = moveBy(note, change?.by ?? 0, scale);
  if (leaps !== 0.5) {
    const middle = middleOf(notes);
    const by = leaps < 0.5 ? 0.2 + 1.6 * leaps : 1 + (leaps - 0.5) * 3;
    note = moveBy(middle, Math.round(stepsBetween(middle, note, scale) * by), scale);
  }
  if (harmony === "follow") note = moveBy(note, followBy(root, scale), scale);
  const open = scale.filter((pc) => !tones.includes(pc) && !rubs(pc, tones));
  if (harmony === "chord") note = nearest(tones, note);
  else if (harmony !== "stay") note = nearest([...tones, ...open], note);
  // The same notes turn first every time, so the knob only ever adds to what it has done.
  if (Math.abs(color - 0.5) * 2 > random(seed, SALT.color, index)) {
    note = nearest(color < 0.5 || harmony === "chord" || !open.length ? tones : open, note);
  }
  return onKeys(note, low);
}

/** The shorter way from the key's root to the chord's in scale steps, so a line that follows stays near where it was written. */
function followBy(root: number, scale: number[]): number {
  const degree = Math.max(0, scale.indexOf(root));
  return degree > scale.length / 2 ? degree - scale.length : degree;
}

const middleOf = (notes: MelodyNote[]) =>
  notes.map(({ pitch }) => pitch).sort((a, b) => a - b)[Math.floor(notes.length / 2)];

/** The closest note of some pitch classes, the lower one of two. */
export function nearest(pitchClasses: number[], note: number): number {
  for (let by = 0; by < 12; by++) {
    if (pitchClasses.includes(mod(note - by, 12))) return note - by;
    if (pitchClasses.includes(mod(note + by, 12))) return note + by;
  }
  return note;
}

/** How many scale steps lead from one note to another, below 0 when it is lower. */
export function stepsBetween(from: number, to: number, scale: number[]): number {
  const way = Math.sign(to - from);
  let count = 0;
  for (let note = from; note !== to;) {
    note += way;
    if (note === to || scale.includes(mod(note, 12))) count += way;
  }
  return count;
}

/** Puts a note in, in place of one that starts there. A note that would reach over it ends there. */
export function putNote(melody: Melody, note: MelodyNote): Melody {
  const others = melody.notes.filter(({ at }) => at !== note.at);
  const next = others.find(({ at }) => at > note.at)?.at ?? melody.steps;
  const notes = others.map((each) =>
    each.at < note.at && each.at + each.length > note.at ? { ...each, length: note.at - each.at } : each,
  );
  notes.push({ ...note, length: Math.max(1, Math.min(note.length, next - note.at)) });
  return { ...melody, notes: notes.sort((a, b) => a.at - b.at) };
}

export const removeNote = (melody: Melody, at: number): Melody => ({
  ...melody,
  notes: melody.notes.filter((note) => note.at !== at),
});

/** Puts the notes placed by hand in `from` into a melody made from it. */
export const withPins = (from: Melody, to: Melody): Melody =>
  from.notes
    .filter(({ at, pinned }) => pinned && at < to.steps)
    .reduce(putNote, { ...to, notes: to.notes.map(({ at, length, pitch }) => ({ at, length, pitch })) });

/**
 * Makes what plays from a bar on the new home, one whole melody long. The notes
 * are written as heard, and the knobs that shaped them go back to the middle.
 */
export function keepFrom(melody: Melody, bar: number, around: Around, seed: number): Melody {
  const { steps, notes: written, harmony } = melody;
  const start = bar * STEPS;
  const bars = Math.ceil(steps / STEPS);
  const notes = Array.from({ length: bars }, (_, i) => melodyBar(melody, bar + i, around))
    .flat()
    .filter(({ step }) => step < start + steps)
    .map(({ step, length, note, index, isAdded }) => {
      const at = mod(step, steps);
      const pinned = written[index].pinned && !isAdded;
      const { root, scale } = around.chordAt(step);
      // Following the chord comes after what is written, so it is taken out again here.
      const pitch = harmony === "follow" && !pinned ? moveBy(note, -followBy(root, scale), scale) : note;
      return { at, length: Math.min(length, steps - at), pitch, ...(pinned && { pinned }) };
    })
    .sort((a, b) => a.at - b.at);
  return { ...melody, notes, seed, density: 0.5, leaps: 0.5, color: 0.5, pitchLoop: null };
}

/**
 * A new melody. Its pitches are connected steps, with a leap now and then that
 * turns back, on hits spread as evenly as they go. The second half starts like
 * the first and ends another way.
 */
export function newMelody(seed: number, chord: Pick<Chord, "root" | "scale">, low: number, steps = 2 * STEPS): Melody {
  const { scale } = chord;
  const home = nearest([chord.root], low + KEYS_ABOVE / 2);
  const half = steps >= 2 * STEPS ? Math.floor(steps / 2 / STEPS) * STEPS : steps;
  const perBar = [3, 4, 5, 5, 6, 7][Math.floor(random(seed, SALT.start, 0) * 6)];
  const hits = Math.max(2, Math.round((half / STEPS) * perBar));
  const starts = euclid(hits, half, Math.floor(random(seed, SALT.start, 1) * 4)).flatMap((on, at) => (on ? [at] : []));
  const first = [0, 1, 2, 4][Math.floor(random(seed, SALT.start, 2) * 4)];
  const notes: MelodyNote[] = [];
  for (let from = 0; from < steps; from += half) {
    let degree = first;
    let last = 0;
    starts.forEach((at, i) => {
      if (from + at >= steps) return;
      const isNew = from > 0 && i >= starts.length / 2;
      const chance = (salt: number) => random(seed, salt, i, isNew ? from : 0);
      if (i) {
        const size = chance(SALT.walk) < 0.15 ? 4 : chance(SALT.size) < 0.55 ? 1 : 2;
        const turnsBack = Math.abs(last) > 2 ? -Math.sign(last) : degree > 6 ? -1 : degree < -2 ? 1 : 0;
        last = size * (turnsBack || (chance(SALT.turn) < 0.55 ? -1 : 1));
        degree += last;
      }
      const gap = Math.min(steps, from + (starts[i + 1] ?? half)) - from - at;
      const length = chance(SALT.hold) < 0.3 ? Math.min(2, gap) : gap;
      notes.push({ at: from + at, length, pitch: onKeys(moveBy(home, degree, scale), low) });
    });
  }
  return { ...newMelodySettings(), notes, steps, low, seed };
}
