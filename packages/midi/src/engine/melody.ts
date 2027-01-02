/**
 * A melody that strays from its written notes and comes back, fits the chords and
 * listens to other lines. Pure functions: the same input always gives the same bar.
 */
import type { Chord } from "./harmony.ts";
import { pathOf } from "./path.ts";
import { euclid, mix, random, STEPS } from "./rhythm.ts";
import { mod, moveBy, nearest, onKeys, rubs, stepsBetween } from "./scale.ts";

export const MOST_MELODY_STEPS = 128;

/**
 * Ways through a few pitches: up, down, up and down, from the ends inward, step by step at random, or at random. Then up
 * in broken thirds, back to the lowest or the highest each time, and from the middle outward. The last ones are numbers:
 * the golden ratio, binary digits read backwards, the infinity series, pink noise, and a formula that never settles.
 */
export const PATHS = [
  ...(["rise", "fall", "turn", "jumps", "walk", "dice"] as const),
  ...(["pairs", "low", "high", "wider", "golden", "bits", "nested", "pink", "wild"] as const),
] as const;
/**
 * What a melody does when the chord changes: "stay" keeps every pitch, "fit" moves only a note that rubs, "chord" plays
 * only notes of the chord, and "follow" moves the whole line with the chord. "open" plays only notes around the chord,
 * "above" follows a third higher, and "against" goes the other way. "early" has the next chord a beat too soon, "late"
 * the one before a beat too long, and "out" leans on the chord from a half step under it between beats.
 */
export const HARMONIES = [
  ...(["stay", "fit", "chord", "follow"] as const),
  ...(["open", "above", "against", "early", "late", "out"] as const),
] as const;
/** What it does about the hits of the other lines: nothing, keep off them, land on them, or come right after them. */
export const LISTENS = ["free", "lines", "with", "after"] as const;
/** What the pitches of a melody are drawn from. */
export type PitchSource = {
  /** How many pitches there are before the first one comes round again. */
  count: number;
  /** How far apart they can be: 0 is one note, and 1 all of the 25 keys. */
  spread: number;
  path: (typeof PATHS)[number];
  /** How many hits in a row each one gets. */
  each: number;
  seed: number;
  /** What came out. They turn over the hits, so they start somewhere else each time when the two lengths differ. */
  pitches: number[];
  /** Whether the notes have gone their own way since, and play as they are written. */
  isWritten?: boolean;
  /** How many notes the melody had when they went their own way. */
  turns?: number;
};

/** Steps are 16ths from the start of the melody, and pitches are MIDI notes. */
export type MelodyNote = {
  at: number;
  length: number;
  pitch: number;
  /** How hard it was written, from 1 to 127. It counts while the melody has no accents. */
  velocity?: number;
  /** Placed by hand: it always plays, at its own place and pitch. */
  pinned?: boolean;
  /** Its turn in the source when it was written, so it keeps its place in the pattern as others come and go. */
  turn?: number;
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
  harmony: (typeof HARMONIES)[number];
  listen: (typeof LISTENS)[number];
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
  /** Where its pitches come from, when they were drawn and not written. */
  source?: PitchSource;
  /**
   * For each chord of the loop, by its place in it, the only pitches to play while it is there, lowest first. The source
   * takes its path through them. A chord without any leaves the melody its own.
   */
  pools?: number[][];
  /** Repeats at its own length, from the start of the song. Without any, notes are as loud as they were written. */
  accents: boolean[];
};

/** A chord's place in the loop, and the steps of the song it is there for this time. */
export type ChordPlace = { index: number; start: number; end: number };

/** What a melody can hear. */
export type Around = {
  chordAt: (step: number) => Pick<Chord, "root" | "tones" | "scale">;
  /** Which chord of the loop is there at a step, and from when to when. */
  placeAt?: (step: number) => ChordPlace | null;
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
  source: 12,
  round: 13,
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
 * these artists returns with some of it changed. `design/melody.md` has the numbers.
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
export const weightOf = (at: number) =>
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
  const isHeard = (step: number) => step >= 0 && !!lineAt?.(step);
  // With nobody to hear it plays its own.
  const isAlone = listen === "free" || !Array.from({ length: STEPS }, (_, i) => start + i).some(isHeard);
  const fits = {
    free: () => true,
    lines: (step: number) => !isHeard(step),
    with: isHeard,
    after: (step: number) => !isHeard(step) && (isHeard(step - 1) || isHeard(step - 2)),
  }[listen];
  const allows = (step: number) => step >= start && step < end && !taken.has(step) && (isAlone || fits(step));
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
    const length = heldFor(Math.min(isAdded ? 1 : notes[index].length, gap), gap, hold);
    const pool = poolAt(melody, step, around);
    const accent = accents.length > 0 && accents[step % accents.length];
    return {
      step,
      // The next chord has other notes, so one of these never rings into it.
      length: pool && !isOwn(melody, hit) ? Math.min(length, pool.end - step) : length,
      note: pool && !isOwn(melody, hit) ? pickFrom(pool.keys, melody, hit, around) : noteFor(melody, hit, around),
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
export function pitchOnTurn({ notes, pitchLoop, source }: Melody, turn: number): number {
  if (source && !source.isWritten) return source.pitches[Math.floor(turn / source.each) % source.pitches.length];
  return notes[turn % Math.min(pitchLoop ?? notes.length, notes.length)].pitch;
}

/** Placed by hand, and not added to one that was. */
const isOwn = ({ notes }: Melody, { index, isAdded }: Hit) => !!notes[index].pinned && !isAdded;

/** The pitches of the chord at a step, when it has its own, and where that chord ends. */
function poolAt({ pools }: Melody, step: number, { placeAt }: Around) {
  const place = pools && placeAt?.(step);
  const keys = place && pools[place.index];
  return place && keys?.length ? { keys, end: place.end } : null;
}

/** Where a hit is in the pattern of the source, or null for a note that isn't from it. */
function turnInSource({ notes, source }: Melody, { index, turn }: Hit): number | null {
  if (!source?.isWritten) return source ? turn : null;
  const { turn: first, pitch } = notes[index];
  const { turns, each, pitches } = source;
  // One that was moved since plays where it was put.
  if (first === undefined || !turns || pitch !== pitches[Math.floor(first / each) % pitches.length]) return null;
  return Math.floor(turn / notes.length) * turns + first;
}

/** What a hit plays out of a few pitches: its turn of the source's path through them, or the nearest to its own. */
function pickFrom(keys: number[], melody: Melody, hit: Hit, around: Around): number {
  const { source } = melody;
  const { change, pitch } = hit;
  const turn = turnInSource(melody, hit);
  if (pitch !== undefined || change?.kind === "pitch" || !source || turn === null)
    return nearestKey(keys, noteFor(melody, hit, around));
  const path = pathOf(source, keys.length - 1);
  const at = path[Math.floor(turn / source.each) % path.length];
  return keys[mod(at + (change?.kind === "degrees" ? change.by : 0), keys.length)];
}
const nearestKey = (keys: number[], note: number) =>
  keys.reduce((near, key) => (Math.abs(key - note) < Math.abs(near - note) ? key : near));

function noteFor(melody: Melody, hit: Hit, { chordAt }: Around): number {
  const { step, index, turn, change, pitch } = hit;
  const { notes, low, seed, leaps, color, harmony } = melody;
  const own = notes[index];
  if (isOwn(melody, hit)) return own.pitch;
  const from = harmony === "early" ? step + CHORD_SHIFT : harmony === "late" ? Math.max(0, step - CHORD_SHIFT) : step;
  const { root, tones, scale } = chordAt(from);
  const written = pitch ?? pitchOnTurn(melody, turn);
  let note = written;
  if (change?.kind === "pitch") note = change.pitch;
  if (change?.kind === "degrees") note = moveBy(note, change.by, scale);
  if (leaps !== 0.5) {
    const middle = middleOf(notes);
    const by = leaps < 0.5 ? 0.2 + 1.6 * leaps : 1 + (leaps - 0.5) * 3;
    note = moveBy(middle, Math.round(stepsBetween(middle, note, scale) * by), scale);
  }
  note = moveBy(note, followBy(harmony, root, scale), scale);
  const open = scale.filter((pc) => !tones.includes(pc) && !rubs(pc, tones));
  if (ONLY_CHORD.includes(harmony)) note = nearest(tones, note) - (harmony === "out" && step % 4 ? 1 : 0);
  else if (harmony === "open" && open.length) note = nearest(open, note);
  else if (harmony !== "stay") note = nearest([...tones, ...open], note);
  // The same notes turn first every time, so the knob only ever adds to what it has done.
  if (Math.abs(color - 0.5) * 2 > random(seed, SALT.color, index)) {
    note = nearest(color < 0.5 || ONLY_CHORD.includes(harmony) || !open.length ? tones : open, note);
  }
  // A note from a link can lie off the keys, and stays there until something changes it.
  return note === written ? note : onKeys(note, low);
}

/** How many steps early or late a melody has its chords. */
const CHORD_SHIFT = 4;
const ONLY_CHORD: Melody["harmony"][] = ["chord", "early", "late", "out"];
const THIRD = 2;

/**
 * How many scale steps a melody moves for a chord: the shorter way from the key's root to the chord's, so that a line that
 * follows stays near where it was written.
 */
function followBy(harmony: Melody["harmony"], root: number, scale: number[]): number {
  if (!["follow", "above", "against"].includes(harmony)) return 0;
  const degree = Math.max(0, scale.indexOf(root));
  const by = degree > scale.length / 2 ? degree - scale.length : degree;
  return harmony === "against" ? -by : harmony === "above" ? by + THIRD : by;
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
  ...{ pitchLoop: null, hold: 0.5, source: undefined },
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
      const isPicked = !!poolAt(melody, step, around);
      const pitch = pinned || isPicked ? note : moveBy(note, -followBy(harmony, root, scale), scale);
      const loud = melody.accents.length ? {} : { velocity };
      return { at, length: Math.min(length, steps - at), pitch, ...loud, ...(pinned && { pinned }) };
    })
    .sort((a, b) => a.at - b.at);
  return { ...melody, notes, seed, ...settled };
}
