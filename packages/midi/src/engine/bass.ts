/**
 * A bass line in two layers: a ground, which is a slow line of notes that the harmony rests on, and a figure, which is
 * what the bass plays around each of them. Pure functions: the same input always gives the same bar.
 */
import { euclid, mix, random, STEPS } from "./rhythm.ts";
import { foldInto, infinitySeries } from "./counting.ts";
import { gcd, KEYS_ABOVE, mod, moveBy, nearest, onKeys } from "./scale.ts";
import { weightOf } from "./melody.ts";

export const MOST_GROUND = 8;
export const LONGEST_FIGURE = 64;

/** One note of the ground, for so many 16ths. */
export type GroundNote = { note: number; length: number };

/**
 * Ways for the ground to go. `free` takes steps as often as they were counted in songs. The ones after `home` get further
 * away from it: two up and one down, wider and wider, and the infinity series. Then those that leave the key: by half
 * steps, whole steps, minor thirds, major thirds and tritones.
 */
export const GROUND_WAYS = [
  ...(["free", "walk", "down", "up", "thirds", "fifths", "home"] as const),
  ...(["climb", "wider", "nested"] as const),
  ...(["halves", "wholes", "minors", "majors", "tritones"] as const),
] as const;
export type GroundWay = (typeof GROUND_WAYS)[number];
/** Half steps between the notes of the ways that don't stay in the key. */
const OUTSIDE = { halves: -1, wholes: 2, minors: 3, majors: 4, tritones: 6 } satisfies Partial<
  Record<GroundWay, number>
>;
/** Whether a way leaves the key, so that its notes are left as they are under any chord. */
export const isOutside = (way: GroundWay): way is keyof typeof OUTSIDE => way in OUTSIDE;
export type GroundSettings = {
  /** How many notes there are before the first one comes again. */
  count: number;
  /** How far they can be from home: 0 is one note held, and 1 an octave. */
  reach: number;
  way: GroundWay;
  seed: number;
};

/**
 * What leads into the next note of the ground: one note, or several in a row. `over` comes from a half step on the far
 * side, `chromatic` takes two half steps, `walk` two steps of the key, `around` one from each side, and `run` four notes.
 */
export const LEADS = ["none", "step", "half", "fifth", "over", "chromatic", "walk", "around", "run"] as const;
export type Lead = (typeof LEADS)[number];
const LEAD_NOTES: Partial<Record<Lead, number>> = { chromatic: 2, walk: 2, around: 2, run: 4 };

/**
 * A figure of notes that turns over the hits, counted from the note of the ground: in notes of the chord, steps of the key,
 * or half steps. It fits every chord it meets.
 */
export type BassShape = { of: "chord" | "scale" | "half"; steps: number[] };

/** A note put in by hand, in half steps from the ground, so that it goes along with it. */
export type HandNote = { by: number; length: number };

export type BassFigure = {
  seed: number;
  /** How long it is before it starts over, in 16ths. */
  steps: number;
  hits: number;
  /** The steps it hits on, when they were chosen by an idea and not drawn. */
  places?: number[];
  /** 0 is as drawn, and 1 as evenly as whole steps allow. */
  even: number;
  /** How often it leaves the note of the ground, and how far it goes for another. */
  around: number;
  /** What it plays in place of notes chosen by `around`. */
  shape?: BassShape;
  /** How often it jumps up an octave. */
  jumps: number;
  lead: Lead;
  /** At 1 it plays only with the kick, at 0 never with it, and at 0.5 it doesn't listen. */
  kick: number;
  /** 0 is short, 0.5 as drawn, and at 1 each note reaches the next. */
  hold: number;
  /** How often a note slides into the next one. */
  slide: number;
  /** How many steps of a bar are loud. */
  accents: number;
  /** How much is new each round. */
  change: number;
  /** The lowest of its 25 keys. */
  low: number;
  /** By place in the figure. Null leaves that place empty. */
  hand: Record<number, HandNote | null>;
};

/** What the bass rests on at a step. */
export type Ground = {
  note: number;
  /** The steps of the song where it starts and ends. */
  start: number;
  end: number;
  /** The note of the ground that follows. */
  next: number;
  /** The chord over it, as pitch classes, or null while there is none. */
  tones: number[] | null;
  /** The notes to pass through. */
  scale: number[];
};
export type BassAround = { groundAt: (step: number) => Ground; kickAt?: (step: number) => boolean };

/** A note as it plays. Steps count from the start of the song. */
export type BassSound = {
  step: number;
  length: number;
  note: number;
  accent: boolean;
  velocity: number;
  /** Whether it rings into the next one, so that a synth in legato slides. */
  slides: boolean;
  /** Where it is in the figure. */
  place: number;
  why: "ground" | "figure" | "lead" | "hand";
};

export const FIGURE_START: BassFigure = {
  ...{ seed: 7, steps: STEPS, hits: 6, even: 0, around: 0.25, jumps: 0.15, lead: "none", kick: 0.5 },
  ...{ hold: 0.5, slide: 0.15, accents: 3, change: 0, low: 24, hand: {} },
};

/* The numbers that keep one random choice apart from another. */
const SALT = { place: 70, leave: 71, which: 72, jump: 73, slide: 74, length: 75, kick: 76, round: 77, ground: 78 };
const STRENGTH = 0.13;
const ACCENTED = 116;
const PLAIN = 88;
const LONGEST_DRAWN = 3;
const LONGEST_HELD = 2 * STEPS;
/** A lead comes this many steps before the ground moves, when nothing plays there already. */
const LEAD_STEPS = 2;
/** A note can slide into one this close. */
const SLIDE_REACH = 4;
/** The share of its notes a round changes at most. */
const MOST_A_ROUND = 0.5;
const OCTAVE = 12;

/**
 * How often the bass moves by each number of half steps, up or down, from one chord to the next in songs by Boards of
 * Canada, Aphex Twin, Autechre, Thom Yorke and Radiohead. `design/bass.md` has the numbers.
 */
const SHARES: Record<number, number> = { 1: 11, 2: 28, 3: 15, 4: 10, 5: 28, 6: 1 };

/** The key's root on the 25 keys, with room to go down from it. */
const homeOf = (root: number, low: number) => nearest([root], low + OCTAVE);

/** Draws a ground from the notes of a scale. It starts at home. */
export function drawGround(
  { count, reach, way, seed }: GroundSettings,
  { root, scale }: { root: number; scale: number[] },
  low: number,
): number[] {
  const home = homeOf(root, low);
  const most = Math.round(reach * scale.length);
  if (!most) return Array<number>(count).fill(home);
  const chance = (i: number) => random(seed, SALT.ground, i);
  const noteAt = (degree: number) => onKeys(moveBy(home, degree, scale), low);
  /** A degree by the shorter way around the octave, and no further than it may go. */
  const near = (degree: number) => {
    const around = mod(degree, scale.length);
    return around > scale.length / 2 ? around - scale.length : around;
  };
  /** Goes round in jumps of some size, leaving out what is too far. */
  const jumps = (by: number) => {
    const ring = scale.map((_, i) => near(i * by)).filter((degree) => Math.abs(degree) <= most);
    return Array.from({ length: count }, (_, i) => noteAt(ring[i % ring.length]));
  };
  const others = Array.from({ length: 2 * most + 1 }, (_, i) => i - most).filter(Boolean);
  const sign = seed % 2 ? 1 : -1;
  /** The same way, in half steps and not in the key. */
  const outside = (by: number) => () => {
    const ring = Array.from({ length: OCTAVE / gcd(Math.abs(by), OCTAVE) }, (_, i) => i * by);
    const close = ring.filter((_, i) => Math.abs(i * by) <= Math.max(Math.abs(by), reach * OCTAVE));
    return Array.from({ length: count }, (_, i) => onKeys(home + close[i % close.length], low));
  };
  const ways: Record<GroundWay, () => number[]> = {
    halves: outside(OUTSIDE.halves),
    wholes: outside(OUTSIDE.wholes * sign),
    minors: outside(OUTSIDE.minors * sign),
    majors: outside(OUTSIDE.majors * sign),
    tritones: outside(OUTSIDE.tritones),
    climb: () => Array.from({ length: count }, (_, i) => noteAt(foldInto((i >> 1) + (i % 2 ? 2 : 0), most) * sign)),
    wider: () => Array.from({ length: count }, (_, i) => noteAt((i % 2 ? sign : -sign) * Math.min(most, (i + 1) >> 1))),
    nested: () =>
      Array.from({ length: count }, (_, i) =>
        noteAt(foldInto(infinitySeries(i + (seed % 32)) - infinitySeries(seed % 32) + most, 2 * most) - most),
      ),
    down: () => Array.from({ length: count }, (_, i) => noteAt(-(i % (most + 1)))),
    up: () => Array.from({ length: count }, (_, i) => noteAt(i % (most + 1))),
    thirds: () => jumps(2 * sign),
    fifths: () => jumps(3 * sign),
    home: () =>
      Array.from({ length: count }, (_, i) => (i % 2 ? noteAt(others[Math.floor(chance(i) * others.length)]) : home)),
    walk() {
      let at = 0;
      return Array.from({ length: count }, (_, i) => {
        const now = at;
        const by = chance(i) < 0.5 ? -1 : 1;
        at += Math.abs(at + by) > most ? -by : by;
        return noteAt(now);
      });
    },
    free() {
      let at = 0;
      return Array.from({ length: count }, (_, i) => {
        const now = noteAt(at);
        const from = moveBy(home, at, scale);
        const open = [0, ...others]
          .filter((degree) => degree !== at)
          .map((degree) => {
            const by = mod(moveBy(home, degree, scale) - from, OCTAVE);
            return { degree, share: SHARES[Math.min(by, OCTAVE - by)] ?? 1 };
          });
        let left = chance(i) * open.reduce((sum, { share }) => sum + share, 0);
        at = (open.find(({ share }) => (left -= share) < 0) ?? open[0]).degree;
        return now;
      });
    },
  };
  return ways[way]();
}

/** Which note of a ground is due at a step of the song, and from when to when. */
export function groundIndexAt(ground: { length: number }[], step: number) {
  const total = ground.reduce((sum, { length }) => sum + length, 0);
  let start = step - mod(step, total);
  for (let index = 0; ; index++) {
    const end = start + ground[index].length;
    if (step < end) return { index, start, end };
    start = end;
  }
}

/** Where the figure hits, before it listens to anything. */
export function bassPlaces({ seed, steps, hits, even, places: chosen }: BassFigure): number[] {
  const rank = (at: number) => STRENGTH * weightOf(at) + random(seed, SALT.place, at);
  const drawn = () =>
    Array.from({ length: steps }, (_, at) => at)
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, hits)
      .sort((a, b) => a - b);
  const places = chosen?.filter((at) => at < steps) ?? drawn();
  const first = places[0] ?? 0;
  const spread = places.map((at, i) =>
    Math.round(mix(at, Math.min(steps - 1, first + (i * steps) / places.length), even)),
  );
  return [...new Set(spread)];
}

type Hit = {
  step: number;
  place: number;
  why: BassSound["why"];
  hand?: HandNote;
  change?: "pitch" | "jump";
  /** For a note that leads on, how many are left until the next note of the ground. */
  left?: number;
};

/** Every hit of a bar, in order. */
function hitsIn(figure: BassFigure, bar: number, { groundAt, kickAt }: BassAround): Hit[] {
  const { steps, seed, hand, kick, change, lead } = figure;
  const first = bar * STEPS;
  const all = Array.from({ length: STEPS }, (_, i) => first + i);
  const placeOf = (step: number) => mod(step, steps);
  const found = new Map<number, Hit>();
  const isOwn = (step: number) => placeOf(step) in hand;
  const places = bassPlaces(figure);

  for (const step of all) {
    const place = placeOf(step);
    if (!places.includes(place) || isOwn(step)) continue;
    const round = Math.floor(step / steps);
    const chance = (salt: number) => random(seed, SALT.round, round, place, salt);
    // The end of a round changes before its start, and the first round is always home.
    const isChanged = round > 0 && chance(0) + 0.3 * (1 - place / steps) < change * (MOST_A_ROUND + 0.3);
    if (!isChanged) found.set(step, { step, place, why: "figure" });
    else {
      const kind = chance(1);
      if (kind < 0.45) found.set(step, { step, place, why: "figure", change: "pitch" });
      else if (kind < 0.6) found.set(step, { step, place, why: "figure", change: "jump" });
      else if (kind < 0.8 && step + 1 < first + STEPS) found.set(step + 1, { step: step + 1, place, why: "figure" });
    }
  }
  const listens = Math.abs(kick - 0.5) * 2;
  if (kickAt && listens) {
    const isWith = kick > 0.5;
    for (const step of all) {
      if (isOwn(step) || random(seed, SALT.kick, step % STEPS) >= listens) continue;
      if (isWith === kickAt(step)) {
        if (isWith && !found.has(step)) found.set(step, { step, place: placeOf(step), why: "figure" });
      } else found.delete(step);
    }
  }
  // Each note of the ground is heard as it arrives, or right after the kick when they never play together.
  const isFree = (step: number) => !(kickAt && kick === 0 && kickAt(step));
  for (const step of all) {
    const { start, end } = groundAt(step);
    // One taken out by hand stays out.
    if (start !== step || isOwn(step)) continue;
    const at = [0, 1, 2, 3].map((late) => step + late).find((each) => each < end && isFree(each) && !isOwn(each));
    if (at !== undefined && at < first + STEPS) found.set(at, { step: at, place: placeOf(at), why: "ground" });
  }
  const leading = LEAD_NOTES[lead];
  if (leading) {
    for (const step of all) {
      const { start, end, note, next } = groundAt(step);
      const left = end - step;
      if (left > leading || note === next || end - start <= leading || isOwn(step) || !isFree(step)) continue;
      found.set(step, { step, place: placeOf(step), why: "lead", left });
    }
  } else if (lead !== "none") {
    for (const step of all) {
      const { start, end, note, next } = groundAt(step);
      if (step !== end - 1 || note === next || end - start <= LEAD_STEPS) continue;
      const near = [step, step - 1].find((each) => found.has(each) && each !== start);
      const at = near ?? step - LEAD_STEPS + 1;
      if (at >= first && !isOwn(at) && isFree(at)) found.set(at, { step: at, place: placeOf(at), why: "lead" });
    }
  }
  for (const step of all) {
    const own = hand[placeOf(step)];
    if (own) found.set(step, { step, place: placeOf(step), why: "hand", hand: own });
  }
  return [...found.values()].sort((a, b) => a.step - b.step);
}

/** A note of a figure over a note of the ground. */
function shapedOver({ note, tones, scale }: Ground, { of, steps }: BassShape, turn: number): number {
  const by = steps[mod(turn, steps.length)];
  if (of === "half") return note + by;
  if (of === "scale") return moveBy(note, by, scale);
  // Without a chord, every second step of the key makes one.
  const inChord = tones ?? [2, 4, 6].map((degree) => mod(moveBy(note, degree, scale), OCTAVE));
  const above = [...new Set([0, ...inChord.map((tone) => mod(tone - note, OCTAVE))])].sort((a, b) => a - b);
  return note + above[mod(by, above.length)] + OCTAVE * Math.floor(by / above.length);
}

/** The other notes a bass has over a note of the ground, the nearest in sound first. */
function othersOver({ note, tones, scale }: Ground): number[] {
  const above = (pitchClasses: number[]) =>
    pitchClasses.map((pitchClass) => mod(pitchClass - note, OCTAVE)).filter(Boolean);
  const by = (order: number[]) => (a: number, b: number) => order.indexOf(a) - order.indexOf(b);
  // Without a chord the thirds come late, because one alone already says major or minor.
  const open = [7, 10, 5, 2, 9, 3, 4, 8, 11, 1, 6];
  const inScale = above(scale).sort(by(open));
  if (!tones) return inScale;
  const inChord = above(tones).sort(by([7, 5, 10, 3, 4, 9, 8, 2, 11, 1, 6]));
  return [...inChord, ...inScale.filter((each) => !inChord.includes(each))];
}

function leadInto({ note, next, scale }: Ground, lead: Lead, low: number, left = 1): number {
  const way = Math.sign(next - note) || 1;
  if (lead === "over") return onKeys(next + way, low);
  if (lead === "chromatic") return onKeys(next - way * left, low);
  if (lead === "walk" || lead === "run") return onKeys(moveBy(next, -way * left, scale), low);
  if (lead === "around") return left > 1 ? onKeys(moveBy(next, way, scale), low) : onKeys(next - way, low);
  if (lead === "half") return onKeys(next - way, low);
  if (lead === "fifth") return onKeys(next + 7, low);
  return onKeys(moveBy(next, -way, scale), low);
}

function pitchOf(figure: BassFigure, hit: Hit, ground: Ground): number {
  const { seed, around, jumps, low, lead, shape } = figure;
  const { place, why, hand, change, left } = hit;
  const home = onKeys(ground.note, low);
  if (hand) return onKeys(home + hand.by, low);
  if (why === "ground") return home;
  if (why === "lead") return leadInto(ground, lead, low, left);
  const salt = change === "pitch" ? hit.step + 1 : 0;
  let note = home;
  const others = othersOver(ground);
  if (shape) {
    const turn = bassPlaces(figure).filter((at) => at < place).length + (change === "pitch" ? 1 : 0);
    note = onKeys(shapedOver(ground, shape, turn), low);
  } else if (random(seed, SALT.leave, place, salt) < around && others.length) {
    const wide = 1 + around * (others.length - 1);
    const by = others[Math.floor(random(seed, SALT.which, place, salt) * wide)];
    // The nearer side, so that the line stays together.
    note = onKeys(home + (by > 7 ? by - OCTAVE : by), low);
  }
  // Weak places jump first.
  const isJump = random(seed, SALT.jump, place) * 1.25 - weightOf(place) * 0.05 < jumps;
  const up = note + OCTAVE;
  return isJump !== (change === "jump") && up <= low + KEYS_ABOVE ? up : note;
}

/** Everything the bass starts in a bar. */
export function bassBar(figure: BassFigure, bar: number, around: BassAround): BassSound[] {
  const hits = hitsIn(figure, bar, around);
  if (!hits.length) return [];
  const { seed, hold, slide, accents } = figure;
  const next = nextHit(figure, bar + 1, around);
  const loud = euclid(accents, STEPS);
  const notes = hits.map((hit) => pitchOf(figure, hit, around.groundAt(hit.step)));
  const after = next && pitchOf(figure, next, around.groundAt(next.step));
  return hits.map((hit, i) => {
    const { step, place, why, hand } = hit;
    const { end } = around.groundAt(step);
    const gap = (hits[i + 1]?.step ?? next?.step ?? step + LONGEST_HELD) - step;
    const following = notes[i + 1] ?? after;
    const isSlide =
      gap <= SLIDE_REACH && following !== notes[i] && following !== null && random(seed, SALT.slide, place) < slide;
    // It never rings into the next note of the ground by itself.
    const room = Math.min(gap, end - step);
    const drawn = Math.min(room, 1 + Math.floor(random(seed, SALT.length, place) * LONGEST_DRAWN));
    const held = hold <= 0.5 ? mix(1, drawn, hold * 2) : mix(drawn, Math.min(room, LONGEST_HELD), hold * 2 - 1);
    const accent = accents > 0 && loud[step % STEPS];
    return {
      step,
      place,
      why,
      note: notes[i],
      length: isSlide ? gap : hand ? Math.min(hand.length, gap) : Math.max(1, Math.round(held)),
      slides: isSlide,
      accent,
      velocity: accent ? ACCENTED : PLAIN,
    };
  });
}

/** The first hit from a bar on, as far as the longest note can reach. */
function nextHit(figure: BassFigure, bar: number, around: BassAround): Hit | null {
  for (let at = bar; at < bar + LONGEST_HELD / STEPS; at++) {
    const [first] = hitsIn(figure, at, around);
    if (first) return first;
  }
  return null;
}
