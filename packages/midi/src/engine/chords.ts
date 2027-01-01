/**
 * Chords as notes: names, voicings, doors and what the other tabs read. Pure
 * functions: the same input always gives the same chords.
 */
import { type Chord, type Key, scaleOf } from "./harmony.ts";
import { STEPS } from "./rhythm.ts";

export const VOICES = 5;
export const MAX_CHORDS = 8;
/** The longest a chord can be, in 16ths. It can have any whole length up to this. */
export const LONGEST_CHORD = 64;
/** The notes a voice can reach. */
export const LOWEST_NOTE = 28;
export const HIGHEST_NOTE = 88;
export const BASS_HIGHEST = 52;

const FLATS = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
const SHARPS = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
/** Roots spelled with sharps. */
const SHARP_MAJOR_ROOTS = [2, 4, 7, 9, 11];
const SHARP_MINOR_ROOTS = [1, 4, 6, 8, 9, 11];

/** One chord of a loop. */
export type LoopChord = {
  /** In 16ths. */
  length: number;
  /** MIDI notes from low to high: the bass, then voices 1 to 4. */
  notes: number[];
  pins: boolean[];
  /** How many 16ths each note stays on the chord before it. None when left out. */
  linger?: number[];
  /** What was decided about the chord, which its notes alone can't say. It counts for as long as the notes still fit it. */
  built?: Built;
  /** The key from this chord on, until a later chord has its own. The project's when left out. */
  key?: Key;
};

/** What the same notes are called depends on what they were built as: C, E♭, G and B♭ are Cm7 over its third, or E♭6. */
export type Built = {
  root: number;
  /** The id of its chord type. */
  type: string;
  /** Left out while the app places them by the shortest way. */
  bass?: Placed;
  top?: Placed;
  spread?: Spread;
};
/** A note chosen for its part in the chord, such as 3 for the third, or for itself when `degree` is null. */
export type Placed = { degree: number | null; note: number };
/** How the four voices above the bass are spaced. */
export type Spread = "tight" | "close" | "open" | "fourths" | "wide";

export type ChordType = {
  id: string;
  label: string;
  /** Semitones above the root. */
  tones: number[];
  /** Whether it counts as minor when finding doors. */
  minor: boolean;
  /** How plain it is, from 0. */
  rank: number;
  /** The closest type of the other quality. */
  flip: string;
};

/** What a chord's notes are called, in pitch classes. `type` is null when no chord type fits. */
export type ChordIdentity = {
  root: number;
  type: ChordType | null;
  bass: number;
};

export type Door = {
  /** The device, such as "Far mediant". */
  name: string;
  /** How many notes the two plain triads share. */
  shared: number;
  notes: number[];
};

export const CHORD_TYPES: ChordType[] = [
  { id: "", label: "major", tones: [0, 4, 7], minor: false, rank: 0, flip: "m" },
  { id: "m", label: "minor", tones: [0, 3, 7], minor: true, rank: 0, flip: "" },
  { id: "5", label: "fifth", tones: [0, 7], minor: false, rank: 2, flip: "5" },
  { id: "sus2", label: "sus2", tones: [0, 2, 7], minor: false, rank: 1, flip: "sus2" },
  { id: "sus4", label: "sus4", tones: [0, 5, 7], minor: false, rank: 1, flip: "sus4" },
  { id: "add9", label: "add9", tones: [0, 2, 4, 7], minor: false, rank: 1, flip: "m(add9)" },
  { id: "m(add9)", label: "minor add9", tones: [0, 2, 3, 7], minor: true, rank: 1, flip: "add9" },
  { id: "add11", label: "add11", tones: [0, 4, 5, 7], minor: false, rank: 2, flip: "m11" },
  { id: "6", label: "6", tones: [0, 4, 7, 9], minor: false, rank: 1.5, flip: "m6" },
  { id: "m6", label: "minor 6", tones: [0, 3, 7, 9], minor: true, rank: 1.5, flip: "6" },
  { id: "maj7", label: "major 7", tones: [0, 4, 7, 11], minor: false, rank: 1, flip: "m7" },
  { id: "m7", label: "minor 7", tones: [0, 3, 7, 10], minor: true, rank: 1, flip: "maj7" },
  { id: "7", label: "7", tones: [0, 4, 7, 10], minor: false, rank: 2, flip: "m7" },
  { id: "m(maj7)", label: "minor major 7", tones: [0, 3, 7, 11], minor: true, rank: 2, flip: "maj7" },
  { id: "7sus4", label: "7sus4", tones: [0, 5, 7, 10], minor: false, rank: 2, flip: "7sus4" },
  { id: "maj9", label: "major 9", tones: [0, 2, 4, 7, 11], minor: false, rank: 2, flip: "m9" },
  { id: "m9", label: "minor 9", tones: [0, 2, 3, 7, 10], minor: true, rank: 2, flip: "maj9" },
  { id: "m11", label: "minor 11", tones: [0, 3, 5, 7, 10], minor: true, rank: 3, flip: "maj7♯11" },
  { id: "maj7♯11", label: "major 7 ♯11", tones: [0, 4, 6, 7, 11], minor: false, rank: 3, flip: "m11" },
  { id: "maj7♯5", label: "major 7 ♯5", tones: [0, 4, 8, 11], minor: false, rank: 3, flip: "m7" },
  { id: "aug", label: "augmented", tones: [0, 4, 8], minor: false, rank: 2, flip: "m" },
  { id: "dim", label: "diminished", tones: [0, 3, 6], minor: true, rank: 2, flip: "" },
  { id: "m7♭5", label: "minor 7 ♭5", tones: [0, 3, 6, 10], minor: true, rank: 2, flip: "maj7" },
  { id: "dim7", label: "diminished 7", tones: [0, 3, 6, 9], minor: true, rank: 3, flip: "maj7" },
  { id: "6/9", label: "6/9", tones: [0, 2, 4, 7, 9], minor: false, rank: 3, flip: "m6/9" },
  { id: "m6/9", label: "minor 6/9", tones: [0, 2, 3, 7, 9], minor: true, rank: 3, flip: "6/9" },
  { id: "7sus2", label: "7sus2", tones: [0, 2, 7, 10], minor: false, rank: 3, flip: "7sus2" },
  { id: "9sus4", label: "9sus4", tones: [0, 2, 5, 7, 10], minor: false, rank: 3, flip: "9sus4" },
  { id: "9", label: "9", tones: [0, 2, 4, 7, 10], minor: false, rank: 3, flip: "m9" },
  { id: "13", label: "13", tones: [0, 4, 7, 9, 10], minor: false, rank: 3, flip: "m9" },
  { id: "7♭9", label: "7 ♭9", tones: [0, 1, 4, 7, 10], minor: false, rank: 4, flip: "m7" },
  { id: "7♯9", label: "7 ♯9", tones: [0, 3, 4, 10], minor: false, rank: 4, flip: "m7" },
  { id: "7♯11", label: "7 ♯11", tones: [0, 4, 6, 7, 10], minor: false, rank: 4, flip: "m7" },
  { id: "7♯5", label: "7 ♯5", tones: [0, 4, 8, 10], minor: false, rank: 4, flip: "m7" },
];
const PLAIN_FIRST = [...CHORD_TYPES].sort((a, b) => a.rank - b.rank);

/**
 * The moves out of a chord: semitones up to the new root, from a major and from
 * a minor chord, and whether major and minor swap.
 */
const MOVES = [
  { name: "Close relative", major: [9, 4], minor: [3, 8], swap: true },
  { name: "Flip", major: [0], minor: [0], swap: true },
  { name: "Fifth", major: [7, 5], minor: [5, 7], swap: false },
  { name: "Chromatic mediant", major: [4, 8, 3, 9], minor: [3, 8, 4, 9], swap: false },
  { name: "Slide", major: [1], minor: [11], swap: true },
  { name: "Far mediant", major: [8, 3], minor: [4, 9], swap: true },
  { name: "Neighbor", major: [1, 11], minor: [1, 11], swap: false },
  { name: "Tritone", major: [6], minor: [6], swap: false },
];

export const mod = (n: number, by: number) => ((n % by) + by) % by;
export const pitchClass = (note: number) => mod(note, 12);
export const unique = (list: number[]) => [...new Set(list)];
export const sum = (list: number[]) => list.reduce((total, n) => total + n, 0);
export const pitchClasses = (notes: number[]) => unique(notes.map(pitchClass));
const upFrom = (root: number, tones: number[]) => unique(tones).sort((a, b) => mod(a - root, 12) - mod(b - root, 12));
export const tonesOf = (root: number, type: ChordType) => type.tones.map((tone) => pitchClass(root + tone));

export function typeOf(id: string): ChordType {
  const type = CHORD_TYPES.find((each) => each.id === id);
  if (!type) throw new Error(`Unknown chord type: ${id}`);
  return type;
}

export function createChord(root: number, typeId: string, length = 16): LoopChord {
  const near = [pitchClass(root) + 36, 55, 60, 63, 67];
  return { length, notes: voice(root, typeId, near)!, pins: Array(VOICES).fill(false) };
}

/**
 * Works out what the notes are called. When no chord type fits, the bass counts as the root. What the chord was built
 * as comes first, if its voices still hold that.
 */
export function identify(notes: number[], built?: Built): ChordIdentity {
  const bass = pitchClass(notes[0]);
  const upper = pitchClasses(notes.slice(1));
  const all = unique([bass, ...upper]);
  const own = built && CHORD_TYPES.find(({ id }) => id === built.type);
  // Four voices can't hold a five-note chord, so those may leave out their fifth.
  const fits = (set: number[], root: number, type: ChordType) => {
    const tones = tonesOf(root, type);
    if (!set.every((tone) => tones.includes(tone))) return false;
    const missing = tones.filter((tone) => !set.includes(tone));
    return !missing.length || (tones.length > 4 && missing.length === 1 && missing[0] === pitchClass(root + 7));
  };
  const find = (set: number[], roots: number[]): ChordIdentity | null => {
    for (const type of PLAIN_FIRST) for (const root of roots) if (fits(set, root, type)) return { root, type, bass };
    return null;
  };
  if (own && fits(upper, built.root, own)) return { root: built.root, type: own, bass };
  return find(all, [bass]) ?? find(upper, upper) ?? find(all, upper) ?? { root: bass, type: null, bass };
}

function namesFor({ root, type }: ChordIdentity) {
  if (!type) return FLATS;
  return (type.minor ? SHARP_MINOR_ROOTS : SHARP_MAJOR_ROOTS).includes(root) ? SHARPS : FLATS;
}

/** The chord's name, split so a view can put the parts on two lines. */
export function nameParts(notes: number[], built?: Built) {
  const chord = identify(notes, built);
  const names = namesFor(chord);
  if (!chord.type) {
    const listed = pitchClasses(notes).map((tone) => names[tone]);
    return { root: listed.join(" "), type: "", bass: "" };
  }
  return {
    root: names[chord.root],
    type: chord.type.id,
    bass: chord.bass === chord.root ? "" : `/${names[chord.bass]}`,
  };
}

export function nameOf(notes: number[], built?: Built) {
  const { root, type, bass } = nameParts(notes, built);
  return root + type + bass;
}

/** A note's name, spelled to suit the chord it sits in. */
export function noteName(note: number, notes: number[], octave = false, built?: Built) {
  return namesFor(identify(notes, built))[pitchClass(note)] + (octave ? Math.floor(note / 12) - 1 : "");
}

/** The tones four voices must hold: all of them, or all but the fifth in a chord of five. */
export function neededTones(root: number, type: ChordType) {
  const tones = tonesOf(root, type);
  return tones.length > 4 ? tones.filter((tone) => tone !== pitchClass(root + 7)) : tones;
}

/** Every way to place `tones` in four voices between two notes, with a cost for muddy or lopsided spacing. */
export function voicings(tones: number[], needed: number[], low: number, high: number) {
  const pool: number[] = [];
  for (let note = low; note <= high; note++) if (tones.includes(pitchClass(note))) pool.push(note);
  const found: { upper: number[]; cost: number }[] = [];
  const add = (picked: number[], from: number) => {
    if (picked.length === VOICES - 1) {
      const heard = pitchClasses(picked);
      if (needed.every((tone) => heard.includes(tone))) found.push({ upper: picked, cost: spacingCost(picked) });
      return;
    }
    for (let i = from; i < pool.length; i++) {
      if (picked.length && pool[i] - picked[picked.length - 1] > 12) break;
      add([...picked, pool[i]], i + 1);
    }
  };
  add([], 0);
  return found;
}

export function spacingCost(upper: number[]) {
  const gaps = upper.slice(1).map((note, i) => note - upper[i]);
  let cost = Math.max(0, gaps[2] - gaps[0]) * 0.3 + Math.max(0, upper[3] - upper[0] - 19);
  gaps.forEach((gap, i) => {
    if (gap === 1) cost += 2;
    if (upper[i] < 52 && gap < 4) cost += 4;
  });
  return cost;
}

export const travel = (from: number[], to: number[]) => sum(to.map((note, i) => Math.abs(note - from[i])));

type VoiceOptions = {
  /** The notes of the chord that follows. */
  after?: number[] | null;
  /** The chord whose pinned notes must stay. */
  pinned?: LoopChord | null;
};

/**
 * Places a chord so its voices move as little as possible from `before`, and on
 * to `after` if given. Returns null when a pinned note isn't in the chord.
 */
export function voice(
  root: number,
  typeId: string,
  before: number[],
  { after, pinned }: VoiceOptions = {},
): number[] | null {
  const from = before.slice(1);
  const held = before.map((_, i) => (pinned?.pins[i] ? pinned.notes[i] : null));
  const near = [...from, ...held.slice(1).filter((note) => note !== null)];
  const low = Math.max(LOWEST_NOTE + 12, (held[0] ?? 0) + 1, Math.min(...near) - 6);
  const high = Math.min(HIGHEST_NOTE, Math.max(...near) + 6);
  const type = typeOf(typeId);
  let best: number[] | null = null;
  let least = Infinity;
  for (const { upper, cost } of voicings(tonesOf(root, type), neededTones(root, type), low, high)) {
    if (upper.some((note, i) => held[i + 1] !== null && held[i + 1] !== note)) continue;
    const total = cost + travel(from, upper) + (after ? travel(upper, after.slice(1)) / 2 : 0);
    if (total < least) [best, least] = [upper, total];
  }
  return best && [held[0] ?? bassNear(root, before[0], best[0]), ...best];
}

export function bassNear(root: number, before: number, below: number) {
  const options: number[] = [];
  for (let note = LOWEST_NOTE; note <= BASS_HIGHEST && note < below; note++) {
    if (pitchClass(note) === pitchClass(root)) options.push(note);
  }
  return options.reduce((best, note) => (Math.abs(note - before) < Math.abs(best - before) ? note : best));
}

/** The moves out of `before`, for the chord now in that slot. The color of `before` carries over. */
export function doors(before: LoopChord, current: LoopChord, after: LoopChord | null): Door[] {
  const { root, type } = identify(before.notes);
  const plain = (minor: boolean) => typeOf(minor ? "m" : "");
  const from = type ?? plain(pitchClasses(before.notes).includes(pitchClass(root + 3)));
  const triad = tonesOf(root, plain(from.minor));
  const list: Door[] = [];
  for (const { name, swap, ...steps } of MOVES) {
    for (const step of from.minor ? steps.minor : steps.major) {
      const newRoot = pitchClass(root + step);
      const minor = swap ? !from.minor : from.minor;
      const flipped = typeOf(from.flip);
      const color = !swap ? from : flipped.minor === minor ? flipped : plain(minor);
      const notes = place(newRoot, color);
      if (!notes) continue;
      const shared = tonesOf(newRoot, plain(minor)).filter((tone) => triad.includes(tone)).length;
      list.push({ name, shared, notes });
    }
  }
  return list.sort((a, b) => b.shared - a.shared);

  /** Keeps the color if the pins allow it, or takes the plainest type of the same quality that holds them. */
  function place(newRoot: number, color: ChordType) {
    const others = PLAIN_FIRST.filter((each) => each.minor === color.minor && each !== color);
    for (const { id } of [color, ...others]) {
      const notes = voice(newRoot, id, before.notes, { after: after?.notes, pinned: current });
      if (notes) return notes;
    }
    return null;
  }
}

/** Says how the four voices move between two chords, such as "2 hold, 2 move a semitone". */
export function describeMove(from: number[], to: number[]) {
  const steps = from.slice(1).map((note, i) => Math.min(2, Math.abs(note - to[i + 1])));
  const says = [
    { one: "holds", more: "hold" },
    { one: "moves a semitone", more: "move a semitone" },
    { one: "moves further", more: "move further" },
  ];
  const parts = says
    .map(({ one, more }, kind) => ({ one, more, count: steps.filter((step) => step === kind).length }))
    .filter(({ count }) => count);
  if (parts.length === 1) return `All four voices ${parts[0].more}`;
  return parts.map(({ one, more, count }) => `${count} ${count === 1 ? one : more}`).join(", ");
}

/** Moves one voice by semitones, stopping before it meets its neighbors. */
export function moveVoice(notes: number[], index: number, by: number) {
  const low = index ? notes[index - 1] + 1 : LOWEST_NOTE;
  const high = index < VOICES - 1 ? notes[index + 1] - 1 : HIGHEST_NOTE;
  return notes.map((note, i) => (i === index ? Math.max(low, Math.min(high, note + by)) : note));
}

/** The fewest whole bars that hold every chord. */
export const barsFor = (chords: LoopChord[]) => Math.ceil(sum(chords.map(({ length }) => length)) / STEPS);

/**
 * The chords as they play in a loop: the last one holds to the end, and any past the
 * end are left out. With 0 bars the loop is as long as its chords.
 */
export function fitLoop(chords: LoopChord[], bars: number): LoopChord[] {
  if (!bars) return chords;
  let left = bars * STEPS;
  const played: LoopChord[] = [];
  chords.forEach((chord, i) => {
    if (left <= 0) return;
    const length = i === chords.length - 1 ? left : Math.min(left, chord.length);
    played.push({ ...chord, length });
    left -= length;
  });
  return played;
}

/** Which chord a step falls in, and the steps where it starts and ends. Steps are 16ths from the song start. */
export function chordIndexAt(chords: LoopChord[], step: number) {
  const whole = Math.floor(step);
  let start = whole - mod(whole, sum(chords.map(({ length }) => length)));
  for (let index = 0; ; index++) {
    const end = start + chords[index].length;
    if (whole < end) return { index, start, end };
    start = end;
  }
}

/** The pitch classes a chord stands for, with a fifth its voices leave out, from the root up. */
export function tonesIn(notes: number[], built?: Built) {
  const { root, type } = identify(notes, built);
  return upFrom(root, type ? tonesOf(root, type) : pitchClasses(notes));
}

/** Major, melodic minor and harmonic minor, on every root. */
const SCALES = [
  [0, 2, 4, 5, 7, 9, 11],
  [0, 2, 3, 5, 7, 9, 11],
  [0, 2, 3, 5, 7, 8, 11],
].flatMap((steps) => FLATS.map((_, root) => steps.map((step) => pitchClass(root + step))));

/** The key each chord is in: its own, or the one from the last chord before it that has one. Null is the project's. */
export function keysOf(chords: LoopChord[]): (Key | null)[] {
  let now: Key | null = null;
  return chords.map(({ key }) => (now = key ?? now));
}

/**
 * One scale per chord: the one that holds most of the chord, then most of the
 * scale before it, so the notes around the chords change as little as they can.
 * A chord in a key of its own takes that key's scale when it fits.
 */
export function scalesFor(chords: LoopChord[]) {
  const chordTones = chords.map(({ notes, built }) => unique([...tonesIn(notes, built), pitchClass(notes[0])]));
  const keyed = keysOf(chords).map((key) => key && scaleOf(key));
  const pick = (tones: number[], before: number[]) => {
    const kept = (list: number[], scale: number[]) => list.filter((tone) => scale.includes(tone)).length;
    const score = (scale: number[]) => kept(tones, scale) * 10 + kept(before, scale);
    return SCALES.reduce((best, scale) => (score(scale) > score(best) ? scale : best));
  };
  const around = (before: number[]) =>
    chordTones.map((tones, i) => {
      const own = keyed[i];
      return (before = own && tones.every((tone) => own.includes(tone)) ? own : pick(tones, own ?? before));
    });
  // Goes round once first, so the first chord follows the last one, as it does in the loop.
  return around(around([])[chords.length - 1]);
}

const told = new WeakMap<LoopChord[], Omit<Chord, "changesAt">[]>();
/** What the other tabs read of each chord of a loop, worked out once for each loop. */
function tell(chords: LoopChord[]) {
  const known = told.get(chords);
  if (known) return known;
  const scales = scalesFor(chords);
  const keys = keysOf(chords);
  const all = chords.map(({ notes, built }, i) => {
    const { root, bass } = identify(notes, built);
    return {
      name: nameOf(notes, built),
      root,
      tones: tonesIn(notes, built),
      bass,
      scale: upFrom(root, scales[i]),
      ...(keys[i] && { key: keys[i] }),
    };
  });
  told.set(chords, all);
  return all;
}

/** What the other tabs read at a step. */
export function chordAt(chords: LoopChord[], step: number): Chord {
  const { index, end } = chordIndexAt(chords, step);
  return { ...tell(chords)[index], changesAt: chords.length > 1 ? end : null };
}
