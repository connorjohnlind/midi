/**
 * A melody that strays from its written notes and comes back, fits the chords and
 * listens to other lines. Pure functions: the same input always gives the same bar.
 */
import type { Chord } from "./harmony.ts";
import { euclid, mix, random, STEPS } from "./rhythm.ts";
import { gcd, KEYS_ABOVE, mod, moveBy, nearest, onKeys, rubs, stepsBetween } from "./scale.ts";

export const MOST_MELODY_STEPS = 128;

export const PITCH_ORDERS = ["written", "back", "turning", "jumps", "drawn"] as const;
/** As written, from last to first, there and back, every third one, or drawn anew each time. */
export type PitchOrder = (typeof PITCH_ORDERS)[number];

/** Steps are 16ths from the start of the melody, and pitches are MIDI notes. */
export type MelodyNote = {
  at: number;
  length: number;
  pitch: number;
  /** How hard it was written, from 1 to 127. It counts while the melody has no accents. */
  velocity?: number;
  /** Placed by hand: it always plays, at its own place and pitch. */
  pinned?: boolean;
};

export type Melody = {
  /** Sorted by place, one at a time. */
  notes: MelodyNote[];
  /** How long it is before it starts over. */
  steps: number;
  /** How many steps later than it was made it starts. The notes are already moved. */
  shift: number;
  /** How far its notes are spread out evenly: 0 is as written, and 1 as evenly as whole steps allow. */
  even: number;
  /** The lowest of its 25 keys. */
  low: number;
  /** Which changes come, and in which order. */
  seed: number;
  /** How much it changes. Each round after the first changes its own notes, up to half of them. */
  leash: number;
  changes: "notes" | "rhythm" | "both";
  /**
   * What it does when the chord changes: "stay" keeps every pitch, "fit" moves only
   * a note that rubs, "chord" plays only notes of the chord, and "follow" moves
   * the whole line with the chord.
   */
  harmony: "stay" | "fit" | "chord" | "follow";
  /** Whether its hits keep off the ones of the other lines. */
  listen: "free" | "lines";
  /** 0.5 is as written. Below it notes go, the weakest places first, and above it notes are added. */
  density: number;
  /** 0.5 is as written. Below it the pitches come closer together, and above it they spread out. */
  leaps: number;
  /** 0.5 is as written. Below it notes move into the chord, and above it to the notes around it that don't rub. */
  color: number;
  /** How many notes give their pitch before the first one comes round again, or null for all. */
  pitchLoop: number | null;
  /** How long its notes are held: 0.5 is as written, below it they get shorter, and at 1 each reaches the next. */
  hold?: number;
  /** In which order its pitches come. As written when left out. */
  order?: PitchOrder;
  /** Repeats at its own length, from the start of the song. Without any, notes are as loud as they were written. */
  accents: boolean[];
};

/** What a melody can hear. */
export type Around = {
  chordAt: (step: number) => Pick<Chord, "root" | "tones" | "scale">;
  /** The other lines' own hits, from before they listened to anything. */
  lineAt?: (step: number) => boolean;
};

/** A note as it plays. Steps count from the start of the song. */
export type MelodySound = {
  step: number;
  length: number;
  note: number;
  accent: boolean;
  /** From 1 to 127. */
  velocity: number;
  /** The written note that gives its place. */
  index: number;
  /** Not a written note: added by Density or by a change. */
  isAdded: boolean;
  /** Whether a round has changed it. */
  isStray: boolean;
};

export const newMelodySettings = (): Omit<Melody, "notes" | "steps" | "low" | "seed"> => ({
  shift: 0,
  even: 0,
  leash: 0.5,
  changes: "both",
  harmony: "fit",
  listen: "free",
  density: 0.5,
  leaps: 0.5,
  color: 0.5,
  pitchLoop: null,
  accents: euclid(5, STEPS),
});

/* The numbers that keep one random choice apart from another. */
const SALT = {
  order: 1,
  kind: 2,
  by: 3,
  color: 5,
  weight: 6,
  start: 7,
  walk: 8,
  size: 9,
  turn: 10,
  hold: 11,
  source: 12,
  round: 13,
  drawn: 14,
};
const ACCENTED = 112;
const PLAIN = 78;
const AS_WRITTEN = 100;

/** What a round does to one note. */
type Change =
  | { kind: "pitch"; pitch: number }
  | { kind: "degrees"; by: number }
  | { kind: "move"; by: number }
  | { kind: "drop" }
  | { kind: "add"; pitch: number };
/**
 * How often each kind of change comes, in the shares measured where a phrase of
 * these artists returns with some of it changed. `design/melodics.md` has the numbers.
 */
const SHARES = { pitch: 0.36, drop: 0.26, add: 0.25, move: 0.13 };
/** How much sooner the end of a phrase changes than its start. */
const END_FIRST = 0.4;
/** How often another pitch is one that the phrase already has. */
const FROM_PHRASE = 0.5;
/** In half steps, how far away such a pitch is at most. */
const CLOSE = 4;
const MOVES = [-2, -1, 1, 2];
const MOST_REACH = 3;
/** The share of its notes a round changes at most. */
const MOST_A_ROUND = 0.5;

function changeOf({ notes, seed, changes }: Melody, i: number): Change {
  const { pitch } = notes[i];
  const chance = (salt: number) => random(seed, salt, i);
  const pick = <T>(list: T[], salt: number) => list[Math.floor(chance(salt) * list.length)];
  const close = [...new Set(notes.map((note) => note.pitch))].filter(
    (each) => each !== pitch && Math.abs(each - pitch) <= CLOSE,
  );
  const kinds = (["pitch", "drop", "add", "move"] as const).filter(
    (kind) => changes === "both" || (kind === "pitch") === (changes === "notes"),
  );
  let left = chance(SALT.kind) * kinds.reduce((sum, kind) => sum + SHARES[kind], 0);
  const kind = kinds.find((each) => (left -= SHARES[each]) < 0) ?? kinds[0];
  if (kind === "drop") return { kind };
  if (kind === "move") return { kind, by: pick(MOVES, SALT.by) };
  // An added note repeats the pitch, or brings one from close by.
  if (kind === "add") return { kind, pitch: changes === "both" ? pick([pitch, ...close], SALT.by) : pitch };
  return close.length && chance(SALT.source) < FROM_PHRASE
    ? { kind, pitch: pick(close, SALT.by) }
    : { kind: "degrees", by: pick(MOVES, SALT.by) };
}

/**
 * The notes that are changed, `amount` of them. A greater amount holds all the
 * changes of a smaller one, so turning Change up adds to them.
 */
function changesOf(melody: Melody, amount: number): Map<number, Change> {
  const { notes, steps, seed } = melody;
  if (!amount) return new Map();
  const rank = new Map(notes.map(({ at }, i) => [i, random(seed, SALT.order, i) - (END_FIRST * at) / steps]));
  const order = notes.flatMap(({ pinned }, i) => (pinned ? [] : [i])).sort((a, b) => rank.get(a)! - rank.get(b)!);
  return new Map(order.slice(0, Math.round(amount * order.length)).map((i) => [i, changeOf(melody, i)]));
}

/** The changes of one round. The first round is always home. */
function changesIn(melody: Melody, round: number): Map<number, Change> {
  const { seed, leash } = melody;
  if (!round || !leash) return new Map();
  return changesOf({ ...melody, seed: Math.floor(random(seed, SALT.round, round) * 2 ** 31) }, leash * MOST_A_ROUND);
}

/** Strong places first, in an order that never changes. */
const weightOf = (at: number) =>
  (at % 16 === 0 ? 0 : at % 8 === 0 ? 1 : at % 4 === 0 ? 2 : at % 2 === 0 ? 3 : 4) + random(at, SALT.weight) * 0.9;

/** Where each note starts once the melody is spread evenly. A pinned one keeps its place. */
function placesOf({ notes, steps, even }: Melody): number[] {
  const count = notes.filter(({ at }) => at < steps).length;
  const first = notes[0]?.at ?? 0;
  return notes.map(({ at, pinned }, i) =>
    pinned || at >= steps ? at : Math.round(mix(at, Math.min(steps - 1, first + (i * steps) / count), even)),
  );
}

type Hit = {
  step: number;
  index: number;
  turn: number;
  change?: Change;
  isAdded: boolean;
  /** Set for a note a change adds. */
  pitch?: number;
};

/** Where the hits of a bar fall. Each one stays in the bar it was written for. */
function hitsIn(melody: Melody, bar: number, around: Partial<Around>): Hit[] {
  const { lineAt } = around;
  const { notes, steps, density, listen } = melody;
  const start = bar * STEPS;
  const end = start + STEPS;
  const written: Hit[] = [];
  const places = placesOf(melody);
  for (let pass = Math.floor(start / steps); pass * steps < end; pass++) {
    const changes = changesIn(melody, pass);
    notes.forEach(({ at }, index) => {
      const step = pass * steps + places[index];
      if (step < start || step >= end || at >= steps) return;
      written.push({ step, index, turn: pass * notes.length + index, change: changes.get(index), isAdded: false });
    });
  }
  const isPinned = ({ index }: Hit) => !!notes[index].pinned;
  const free = written.filter((hit) => !isPinned(hit));

  const thinner = Math.min(1, density * 2);
  // A bar with notes never falls silent.
  const least = written.length > free.length || !free.length ? 0 : 1;
  const strongest = [...free].sort((a, b) => weightOf(a.step) - weightOf(b.step));
  const kept = new Set(strongest.slice(0, Math.max(least, Math.round(free.length * thinner))));
  const isLeft = (hit: Hit) =>
    hit.change?.kind !== "drop" || (least > 0 && free.every(isDropped) && hit === strongest[0]);
  const stays = (hit: Hit) => kept.has(hit) && isLeft(hit);

  const taken = new Map(written.filter(isPinned).map((hit) => [hit.step, hit]));
  const allows = (step: number) =>
    step >= start && step < end && !taken.has(step) && (listen === "free" || !lineAt?.(step));
  // Notes that keep their place go first, so one that moves never pushes them away.
  const inOrder = free.filter(stays).sort((a, b) => +!!moveOf(a) - +!!moveOf(b));
  for (const hit of inOrder) {
    const move = moveOf(hit);
    const by = [move, -move, ...NEARBY].find((by) => allows(hit.step + by));
    if (by !== undefined) taken.set(hit.step + by, { ...hit, step: hit.step + by });
  }
  // Notes that a change adds come where the next one leaves the most room.
  for (const hit of inOrder) {
    if (hit.change?.kind !== "add") continue;
    const at = [...taken.values()].find(({ index, turn }) => index === hit.index && turn === hit.turn)?.step;
    if (at === undefined) continue;
    const next = Math.min(end, ...[...taken.keys()].filter((step) => step > at));
    const middle = at + Math.max(1, Math.round((next - at) / 2));
    const step = [middle, middle - 1, middle + 1].find((each) => each > at && each < next && allows(each));
    if (step !== undefined) taken.set(step, { ...hit, step, isAdded: true, pitch: hit.change.pitch });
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

const NEARBY = [0, ...Array.from({ length: MOST_REACH }, (_, i) => [i + 1, -i - 1]).flat()];
const isDropped = ({ change }: Hit) => change?.kind === "drop";
const moveOf = ({ change }: Hit) => (change?.kind === "move" ? change.by : 0);

/** The steps a melody hits in a bar by itself, for another line to listen to. It leaves out what the melody itself listens to. */
export const ownHitsIn = (melody: Melody, bar: number): number[] => hitsIn(melody, bar, {}).map(({ step }) => step);

/** Everything a melody starts in a bar. */
export function melodyBar(melody: Melody, bar: number, around: Around): MelodySound[] {
  const hits = hitsIn(melody, bar, around);
  if (!hits.length) return [];
  const { notes, accents, hold = 0.5 } = melody;
  const after = nextHit(melody, bar + 1, around);
  return hits.map((hit, i) => {
    const { step, index, change, isAdded } = hit;
    const gap = (hits[i + 1]?.step ?? after) - step;
    const accent = accents.length > 0 && accents[step % accents.length];
    return {
      step,
      length: heldFor(Math.min(isAdded ? 1 : notes[index].length, gap), gap, hold),
      note: noteFor(melody, hit, around),
      accent,
      velocity: accents.length ? (accent ? ACCENTED : PLAIN) : (notes[index].velocity ?? AS_WRITTEN),
      index,
      isAdded,
      isStray: !!change,
    };
  });
}

/** The longest a short note is made to last, so that Hold never turns a pause into a drone. */
const LONGEST_HOLD = STEPS;
const heldFor = (length: number, gap: number, hold: number) =>
  hold <= 0.5
    ? Math.max(1, Math.round(length * hold * 2))
    : Math.round(mix(length, Math.max(length, Math.min(gap, LONGEST_HOLD)), hold * 2 - 1));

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

/** Which of its pitches a melody plays on a turn. */
function pitchAt({ notes, pitchLoop, order = "written", seed }: Melody, turn: number): number {
  const count = Math.min(pitchLoop ?? notes.length, notes.length);
  const at = turn % count;
  const place = () => {
    if (order === "back") return count - 1 - at;
    if (order === "turning") {
      const round = Math.max(1, 2 * count - 2);
      return Math.min(turn % round, round - (turn % round));
    }
    if (order === "jumps") {
      let jump = 3;
      while (gcd(jump, count) > 1) jump++;
      return (at * jump) % count;
    }
    return order === "drawn" ? Math.floor(random(seed, SALT.drawn, turn) * count) : at;
  };
  return notes[place()].pitch;
}

function noteFor(melody: Melody, { step, index, turn, change, isAdded, pitch }: Hit, { chordAt }: Around): number {
  const { notes, low, seed, leaps, color, harmony } = melody;
  const own = notes[index];
  if (own.pinned && !isAdded) return own.pitch;
  const { root, tones, scale } = chordAt(step);
  const written = pitch ?? pitchAt(melody, turn);
  let note = written;
  if (change?.kind === "pitch") note = change.pitch;
  if (change?.kind === "degrees") note = moveBy(note, change.by, scale);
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
  // A note from a link can lie off the keys, and stays there until something changes it.
  return note === written ? note : onKeys(note, low);
}

/** The shorter way from the key's root to the chord's in scale steps, so a line that follows stays near where it was written. */
function followBy(root: number, scale: number[]): number {
  const degree = Math.max(0, scale.indexOf(root));
  return degree > scale.length / 2 ? degree - scale.length : degree;
}

const middleOf = (notes: MelodyNote[]) =>
  notes.map(({ pitch }) => pitch).sort((a, b) => a - b)[Math.floor(notes.length / 2)];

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
    .reduce(putNote, { ...to, notes: to.notes.map(({ pinned: _, ...note }) => note) });

/** The knobs that shape the written notes, back where they change nothing. */
const settled = {
  ...{ shift: 0, even: 0, density: 0.5, leaps: 0.5, color: 0.5 },
  ...{ pitchLoop: null, hold: 0.5, order: "written" as const },
};

/**
 * Makes the round that plays at a bar the new home. The notes
 * are written as heard, and the knobs that shaped them go back to the middle.
 */
export function keepFrom(melody: Melody, bar: number, around: Around, seed: number): Melody {
  const { steps, notes: written, harmony } = melody;
  const bars = Math.ceil(steps / STEPS);
  // One that starts over between two bars is taken from this bar on.
  const first = steps % STEPS ? bar : bar - (bar % bars);
  const start = first * STEPS;
  const notes = Array.from({ length: bars }, (_, i) => melodyBar(melody, first + i, around))
    .flat()
    .filter(({ step }) => step < start + steps)
    .map(({ step, length, note, velocity, index, isAdded }) => {
      const at = mod(step, steps);
      const pinned = written[index].pinned && !isAdded;
      const { root, scale } = around.chordAt(step);
      // Following the chord comes after what is written, so it is taken out again here.
      const pitch = harmony === "follow" && !pinned ? moveBy(note, -followBy(root, scale), scale) : note;
      const loud = melody.accents.length ? {} : { velocity };
      return { at, length: Math.min(length, steps - at), pitch, ...loud, ...(pinned && { pinned }) };
    })
    .sort((a, b) => a.at - b.at);
  return { ...melody, notes, seed, ...settled };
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

/** Ways to make a tune from nothing. Each has its own rhythm, shape and room. */
export const TUNE_KINDS = ["walk", "long", "cell", "falling", "answer", "heights", "pulse", "bursts", "wide"] as const;
export type TuneKind = (typeof TUNE_KINDS)[number];

/** Where a tune of some kind has its notes: steps, length and scale degrees from the chord's root. */
type Sketch = { at: number; length: number; degree: number }[];
type Sketcher = (steps: number, pick: <T>(list: T[], ...salt: number[]) => T) => Sketch;
/** Hits whose lengths repeat, each with its place in the order. */
function onCycle(steps: number, lengths: number[], make: (i: number, at: number) => number): Sketch {
  const made: Sketch = [];
  for (let at = 0, i = 0; at < steps; at += lengths[i++ % lengths.length])
    made.push({ at, length: Math.min(lengths[i % lengths.length], steps - at), degree: make(i, at) });
  return made;
}
const SKETCHES: Record<Exclude<TuneKind, "walk">, Sketcher> = {
  /** One or two notes a bar that ring, mostly on open steps of the scale. */
  long: (steps, pick) =>
    onCycle(steps, pick([[16], [12, 20], [10, 6, 16], [14, 18], [8, 24]], 0), (i) =>
      pick([0, 1, 4, 6, 8, -1, 2], 1, i),
    ),
  /** A few notes that turn on a rhythm of another length, so they never fall the same way twice in a row. */
  cell: (steps, pick) => {
    const notes = Array.from({ length: pick([3, 4, 5, 5, 7], 0) }, (_, i) => pick([0, 1, 2, 4, 6, 7, -1], 1, i));
    return onCycle(steps, pick([[3], [2, 3], [3, 3, 2], [2], [5, 3]], 2), (i) => notes[i % notes.length]);
  },
  /** Comes down by step from higher up, and each time from another place. */
  falling: (steps, pick) => {
    const size = pick([4, 5, 6], 0);
    return onCycle(
      steps,
      pick([[2], [3], [4], [2, 2, 4]], 1),
      (i) => pick([7, 9, 6, 8], 2, Math.floor(i / size)) - (i % size),
    );
  },
  /** A phrase high up, a pause, and a shorter one low down. */
  answer: (steps, pick) => {
    const half = Math.max(4, Math.floor(Math.min(steps, 2 * STEPS) / 2));
    const made: Sketch = [];
    for (let from = 0, part = 0; from < steps; from += half, part++) {
      const isAnswer = part % 2 === 1;
      let degree = isAnswer ? pick([-3, -2, -4], 0) : pick([5, 7, 4], 1);
      const rhythm = pick(
        [
          [2, 1, 3, 2],
          [3, 3, 2],
          [1, 1, 2, 4],
          [2, 2, 2, 3],
        ],
        2,
        +isAnswer,
      );
      let at = from + (isAnswer ? pick([0, 2], 3) : 0);
      for (const [i, length] of rhythm.slice(0, isAnswer ? 3 : 4).entries()) {
        if (at + length > Math.min(steps, from + half)) break;
        made.push({ at, length, degree });
        at += length;
        degree += pick([-1, 1, -2, 2, -1], 4, part, i);
      }
    }
    return made;
  },
  /** A low note that stays and a line above it, in turns. */
  heights: (steps, pick) => {
    const low = pick([-7, -3, -5], 0);
    return onCycle(steps, pick([[2], [3, 1], [1, 3], [3]], 1), (i) => (i % 2 ? pick([2, 4, 5, 6, 7], 2, i % 14) : low));
  },
  /** One note over and over, which another color interrupts now and then. */
  pulse: (steps, pick) => {
    const home = pick([0, 4, 2, 6], 0);
    return onCycle(steps, pick([[1], [2], [2, 1, 1], [3, 1]], 1), (i) =>
      pick([0, 0, 0, 0, 1], 2, i % 16) ? home + pick([1, -1, 3, 7], 3, i % 16) : home,
    );
  },
  /** Three or four quick notes, and then silence. */
  bursts: (steps, pick) => {
    const made: Sketch = [];
    for (let at = pick([0, 2, 3], 0), part = 0; at < steps; part++) {
      const from = pick([0, 2, 4, 7, -2], 1, part);
      const way = pick([1, -1, 2, -2], 2, part);
      const size = pick([3, 4, 3, 2], 3, part);
      for (let i = 0; i < size && at + i < steps; i++) made.push({ at: at + i, length: 1, degree: from + way * i });
      at += size + pick([5, 7, 8, 4], 4, part);
    }
    return made;
  },
  /** Every move is a leap, and the next one goes the other way. */
  wide: (steps, pick) => {
    let degree = pick([0, 4, -3], 0);
    return onCycle(steps, pick([[4], [3, 5], [6, 2], [3, 3, 2]], 1), (i) => {
      const now = degree;
      degree += (i % 2 ? -1 : 1) * pick([4, 5, 6, 7], 2, i);
      if (Math.abs(degree) > 7) degree = pick([0, 2, -2], 3, i);
      return now;
    });
  },
};
const SKETCHED = 40;

/** A new tune of one kind over a chord. The same seed always gives the same one. */
export function newTuneOf(
  kind: TuneKind,
  seed: number,
  chord: Pick<Chord, "root" | "scale">,
  low: number,
  steps: number,
): Melody {
  if (kind === "walk") return newMelody(seed, chord, low, steps);
  const home = nearest([chord.root], low + KEYS_ABOVE / 2);
  const pick = <T>(list: T[], ...salt: number[]) => list[Math.floor(random(seed, SKETCHED, ...salt) * list.length)];
  const notes = SKETCHES[kind](steps, pick).map(({ at, length, degree }) => ({
    at,
    length,
    pitch: onKeys(moveBy(home, degree, chord.scale), low),
  }));
  return { ...newMelodySettings(), notes, steps, low, seed };
}

/**
 * The line with these pitches in this order, turning over the rhythm it has. They stay as they were played: from then
 * on only the rhythm changes by itself. A line without notes gets a rhythm first.
 */
export function feedPitches(melody: Melody, pitches: number[]): Melody {
  if (!pitches.length) return melody;
  const starts = euclid(5, STEPS).flatMap((isHit, at) => (isHit ? [at] : []));
  const rhythm: MelodyNote[] = melody.notes.length
    ? melody.notes
    : Array.from({ length: Math.ceil(melody.steps / STEPS) }, (_, bar) =>
        starts.map((at) => ({ at: bar * STEPS + at, length: 2, pitch: pitches[0] })),
      )
        .flat()
        .filter(({ at }) => at < melody.steps);
  return {
    ...melody,
    ...{ leaps: 0.5, color: 0.5, harmony: "stay", changes: "rhythm", order: "written" },
    notes: rhythm.map((note, i) => ({ ...note, pitch: pitches[i % pitches.length], pinned: false })),
    pitchLoop: Math.min(pitches.length, rhythm.length),
  };
}
