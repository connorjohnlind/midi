/**
 * Chords as notes: names, voicings, doors and what the other tabs read. Pure
 * functions: the same input always gives the same chords.
 *
 * A chord is `{ length, notes, pins }`: its length in 16ths, five MIDI notes from
 * low to high (the bass, then voices 1 to 4), and which of those are pinned.
 */
export const VOICES = 5;
export const MAX_CHORDS = 8;
export const LENGTHS = [2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32];
const LOWEST = 28;
const HIGHEST = 88;
const BASS_HIGHEST = 52;

const FLATS = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
const SHARPS = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
/** Roots spelled with sharps, by whether the chord is minor. */
const SHARP_ROOTS = { false: [2, 4, 7, 9, 11], true: [1, 4, 6, 8, 9, 11] };

/**
 * Every chord type: notes above the root, whether it counts as minor, and how
 * plain it is, from 0. `flip` is the closest type of the other quality.
 */
export const TYPES = [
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
];
const TYPE = Object.fromEntries(TYPES.map((type) => [type.id, type]));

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

const mod = (n, by) => ((n % by) + by) % by;
const pitchClass = (note) => mod(note, 12);
const unique = (list) => [...new Set(list)];
const sum = (list) => list.reduce((total, n) => total + n, 0);
const tonesOf = (root, type) => type.tones.map((tone) => pitchClass(root + tone));

export function createChord(root, typeId, length = 16) {
  const near = [pitchClass(root) + 36, 55, 60, 63, 67];
  return { length, notes: voice(root, typeId, near), pins: Array(VOICES).fill(false) };
}

/**
 * Works out what the notes are called: `{ root, type, bass }` in pitch classes.
 * `type` is null when no chord type fits, and then the bass counts as the root.
 */
export function identify(notes) {
  const bass = pitchClass(notes[0]);
  const upper = unique(notes.slice(1).map(pitchClass));
  const all = unique([bass, ...upper]);
  // Four voices can't hold a five-note chord, so those may leave out their fifth.
  const fits = (set, root, type) => {
    const tones = tonesOf(root, type);
    if (!set.every((tone) => tones.includes(tone))) return false;
    const missing = tones.filter((tone) => !set.includes(tone));
    return !missing.length || (type.tones.length > 4 && missing.length === 1 && missing[0] === pitchClass(root + 7));
  };
  const plainFirst = [...TYPES].sort((a, b) => a.rank - b.rank);
  const find = (set, roots) => {
    for (const type of plainFirst) for (const root of roots) if (fits(set, root, type)) return { root, type, bass };
    return null;
  };
  return find(all, [bass]) ?? find(upper, upper) ?? find(all, upper) ?? { root: bass, type: null, bass };
}

function namesFor({ root, type }) {
  return type && SHARP_ROOTS[type.minor].includes(root) ? SHARPS : FLATS;
}

/** The chord's name, split so a view can put the parts on two lines. */
export function nameParts(notes) {
  const chord = identify(notes);
  const names = namesFor(chord);
  if (!chord.type)
    return {
      root: unique(notes.map(pitchClass))
        .map((tone) => names[tone])
        .join(" "),
      type: "",
      bass: "",
    };
  return {
    root: names[chord.root],
    type: chord.type.id,
    bass: chord.bass === chord.root ? "" : `/${names[chord.bass]}`,
  };
}

export function nameOf(notes) {
  const { root, type, bass } = nameParts(notes);
  return root + type + bass;
}

/** A note's name, spelled to suit the chord it sits in. */
export function noteName(note, notes, octave = false) {
  return namesFor(identify(notes))[pitchClass(note)] + (octave ? Math.floor(note / 12) - 1 : "");
}

/** Every way to place a chord in four voices between two notes, with a cost for muddy or lopsided spacing. */
function voicings(root, type, low, high) {
  const tones = tonesOf(root, type);
  const needed = type.tones.length > 4 ? tones.filter((tone) => tone !== pitchClass(root + 7)) : tones;
  const pool = [];
  for (let note = low; note <= high; note++) if (tones.includes(pitchClass(note))) pool.push(note);
  const found = [];
  const add = (picked, from) => {
    if (picked.length === VOICES - 1) {
      const heard = picked.map(pitchClass);
      if (needed.every((tone) => heard.includes(tone))) found.push({ upper: picked, cost: spacingCost(picked) });
      return;
    }
    for (let i = from; i < pool.length; i++) {
      if (picked.length && pool[i] - picked.at(-1) > 12) break;
      add([...picked, pool[i]], i + 1);
    }
  };
  add([], 0);
  return found;
}

function spacingCost(upper) {
  const gaps = upper.slice(1).map((note, i) => note - upper[i]);
  let cost = Math.max(0, gaps[2] - gaps[0]) * 0.3 + Math.max(0, upper[3] - upper[0] - 19);
  gaps.forEach((gap, i) => {
    if (gap === 1) cost += 2;
    if (upper[i] < 52 && gap < 4) cost += 4;
  });
  return cost;
}

const travel = (from, to) => sum(to.map((note, i) => Math.abs(note - from[i])));

/**
 * Places a chord so its voices move as little as possible from `before`, and on
 * to `after` if given. Pinned notes stay. Returns null when a pin isn't in the chord.
 */
export function voice(root, typeId, before, { after = null, pinned = null } = {}) {
  const type = TYPE[typeId];
  const from = before.slice(1);
  const held = pinned ? pinned.notes.map((note, i) => (pinned.pins[i] ? note : null)) : Array(VOICES).fill(null);
  const near = [...from, ...held.slice(1).filter((note) => note !== null)];
  const low = Math.max(LOWEST + 12, held[0] === null ? 0 : held[0] + 1, Math.min(...near) - 6);
  const high = Math.min(HIGHEST, Math.max(...near) + 6);
  let best = null;
  for (const { upper, cost } of voicings(root, type, low, high)) {
    if (upper.some((note, i) => held[i + 1] !== null && held[i + 1] !== note)) continue;
    const total = cost + travel(from, upper) + (after ? travel(upper, after.slice(1)) / 2 : 0);
    if (!best || total < best.total) best = { upper, total };
  }
  if (!best) return null;
  return [held[0] ?? bassNear(root, before[0], best.upper[0]), ...best.upper];
}

function bassNear(root, before, below) {
  const options = [];
  for (let note = LOWEST; note <= BASS_HIGHEST && note < below; note++) {
    if (pitchClass(note) === pitchClass(root)) options.push(note);
  }
  return options.reduce((best, note) => (Math.abs(note - before) < Math.abs(best - before) ? note : best));
}

/**
 * The moves out of `before`, for the chord now in that slot. Each is
 * `{ name, shared, notes }`: the device, how many notes the two plain triads
 * share, and the new chord's notes. The color of `before` carries over.
 */
export function doors(before, current, after) {
  const { root, type } = identify(before.notes);
  const from = type ?? TYPE[pitchClassSet(before.notes).has(pitchClass(root + 3)) ? "m" : ""];
  const quality = from.minor ? "minor" : "major";
  const triad = tonesOf(root, TYPE[from.minor ? "m" : ""]);
  const list = [];
  for (const { name, swap, ...steps } of MOVES) {
    for (const step of steps[quality]) {
      const newRoot = pitchClass(root + step);
      const minor = swap ? !from.minor : from.minor;
      const color = swap ? (TYPE[from.flip].minor === minor ? from.flip : minor ? "m" : "") : from.id;
      const notes = place(newRoot, color, minor);
      if (!notes) continue;
      const shared = tonesOf(newRoot, TYPE[minor ? "m" : ""]).filter((tone) => triad.includes(tone)).length;
      list.push({ name, shared, notes });
    }
  }
  return list.sort((a, b) => b.shared - a.shared);

  /** Keeps the color if the pins allow it, or takes the plainest type of the same quality that holds them. */
  function place(newRoot, color, minor) {
    const others = TYPES.filter((each) => each.minor === minor && each.id !== color).sort((a, b) => a.rank - b.rank);
    for (const each of [TYPE[color], ...others]) {
      const notes = voice(newRoot, each.id, before.notes, { after: after?.notes, pinned: current });
      if (notes) return notes;
    }
    return null;
  }
}

const pitchClassSet = (notes) => new Set(notes.map(pitchClass));

/** The pitch classes a chord stands for, with a fifth its voices leave out, from the root up. */
function tonesIn(notes) {
  const { root, type } = identify(notes);
  return upFrom(root, type ? tonesOf(root, type) : notes.map(pitchClass));
}

const upFrom = (root, tones) => unique(tones).sort((a, b) => mod(a - root, 12) - mod(b - root, 12));

/** Says how the four voices move between two chords: "2 hold, 2 move a semitone". */
export function describeMove(from, to) {
  const steps = from.slice(1).map((note, i) => Math.abs(note - to[i + 1]));
  const count = (test) => steps.filter(test).length;
  const parts = [
    [count((step) => step === 0), (n) => (n === 1 ? "holds" : "hold")],
    [count((step) => step === 1), (n) => (n === 1 ? "moves a semitone" : "move a semitone")],
    [count((step) => step > 1), (n) => (n === 1 ? "moves further" : "move further")],
  ].filter(([n]) => n);
  if (parts.length === 1) {
    return ["All four voices hold", "All four voices move a semitone", "All four voices move further"][
      steps[0] > 1 ? 2 : steps[0]
    ];
  }
  return parts.map(([n, says]) => `${n} ${says(n)}`).join(", ");
}

/** Moves one voice by semitones, stopping before it meets its neighbors. */
export function moveVoice(notes, index, by) {
  const low = index ? notes[index - 1] + 1 : LOWEST;
  const high = index < VOICES - 1 ? notes[index + 1] - 1 : HIGHEST;
  return notes.map((note, i) => (i === index ? Math.max(low, Math.min(high, note + by)) : note));
}

const loopLength = (chords) => sum(chords.map(({ length }) => length));

/** Which chord a step falls in, and the steps where it starts and ends. Steps are 16ths from the song start. */
export function chordIndexAt(chords, step) {
  const total = loopLength(chords);
  const whole = Math.floor(step);
  let start = whole - mod(whole, total);
  for (let index = 0; ; index++) {
    const end = start + chords[index].length;
    if (whole < end) return { index, start, end };
    start = end;
  }
}

const SCALES = [
  [0, 2, 4, 5, 7, 9, 11],
  [0, 2, 3, 5, 7, 9, 11],
  [0, 2, 3, 5, 7, 8, 11],
].flatMap((steps) => FLATS.map((_, root) => steps.map((step) => pitchClass(root + step))));

/**
 * One scale per chord: the one that holds most of the chord, then most of the
 * scale before it, so the notes around the chords change as little as they can.
 */
export function scalesFor(chords) {
  const tones = chords.map(({ notes }) => unique([...tonesIn(notes), pitchClass(notes[0])]));
  const pick = (chordTones, before) => {
    const score = (scale) => {
      const inScale = (tone) => scale.includes(tone);
      return chordTones.filter(inScale).length * 10 + (before?.filter(inScale).length ?? 0);
    };
    return SCALES.reduce((best, scale) => (score(scale) > score(best) ? scale : best));
  };
  // Goes round once first, so the first chord follows the last one, as it does in the loop.
  const around = (start) => tones.reduce((list, each) => [...list, pick(each, list.at(-1) ?? start)], []);
  return around(around(null).at(-1));
}

/** What the other tabs read. `scale` runs upward from the chord's root. */
export function chordAt(chords, step) {
  const { index, end } = chordIndexAt(chords, step);
  const { notes } = chords[index];
  const { root, bass } = identify(notes);
  return {
    name: nameOf(notes),
    root,
    tones: tonesIn(notes),
    bass,
    scale: upFrom(root, scalesFor(chords)[index]),
    changesAt: chords.length > 1 ? end : null,
  };
}
