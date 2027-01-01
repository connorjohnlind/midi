/**
 * Chords for a bass that is already there. One bass note can be the root, the third, the fifth or the seventh of a chord,
 * or not belong to it at all, and each gives the same note another meaning.
 */
import {
  type ChordType,
  HIGHEST_NOTE,
  identify,
  type LoopChord,
  LOWEST_NOTE,
  nameOf,
  neededTones,
  pitchClass,
  pitchClasses,
  tonesOf,
  travel,
  typeOf,
  VOICES,
  voicings,
} from "./chords.ts";
import type { GroundNote } from "./bass.ts";

/** What the bass note is in the chord above it. */
export const BASS_ROLES = ["root", "third", "fifth", "seventh", "color", "outside"] as const;
export type BassRole = (typeof BASS_ROLES)[number];
export type OverChord = {
  /** The four voices above the bass, low to high. */
  over: number[];
  name: string;
  role: BassRole;
  root: number;
  type: ChordType;
  /** How many of its notes aren't in the scale. */
  strange: number;
};
type Costed = OverChord & { cost: number };

const TYPES = ["", "m", "sus2", "sus4", "add9", "m(add9)", "6", "m6", "maj7", "m7", "7", "maj9", "m9", "maj7♯11"].map(
  typeOf,
);
/** Where the voices of a chord are when there is none before it. */
const MIDDLE = [55, 60, 63, 67];
/** The keys the voices stay on. */
const LOW = 50;
const HIGH = 77;
const STRANGE = 3;
/** How many voicings of each chord a whole loop can choose from. */
const VOICINGS = 5;

const roleOf = (bass: number, root: number, type: ChordType): BassRole => {
  const above = pitchClass(bass - root);
  if (!type.tones.includes(above)) return "outside";
  if (!above) return "root";
  if (above === 3 || above === 4) return "third";
  if (above === 7) return "fifth";
  return above === 10 || above === 11 ? "seventh" : "color";
};

/** Every chord there is over a bass note, each in its best voicings. */
function allOver(bass: number, scale: number[], most: number, near: number[] = MIDDLE): Costed[] {
  const found = new Map<string, Costed[]>();
  for (const type of TYPES) {
    for (let root = 0; root < 12; root++) {
      const tones = tonesOf(root, type);
      const low = Math.max(LOW, bass + 3);
      const options = voicings(tones, neededTones(root, type), low, HIGH)
        .map(({ upper, cost }) => ({ over: upper, cost: cost + travel([0, ...near], [0, ...upper]) / 2 }))
        .sort((a, b) => a.cost - b.cost)
        .slice(0, most);
      for (const { over, cost } of options) {
        const notes = [bass, ...over];
        const called = identify(notes);
        // The same notes can be two chords. The one they are called by counts.
        if (!called.type) continue;
        const role = roleOf(bass, called.root, called.type);
        // A bass a half step above the root covers the chord up.
        if (role === "outside" && pitchClass(bass - called.root) === 1) continue;
        const strange = pitchClasses(notes).filter((tone) => !scale.includes(tone)).length;
        const name = nameOf(notes);
        const same = found.get(name) ?? [];
        if (same.length >= most || same.some((other) => other.over.every((note, i) => note === over[i]))) continue;
        same.push({
          ...{ over, name, role, strange, root: called.root, type: called.type },
          cost: cost + called.type.rank * 1.5 + strange * STRANGE,
        });
        found.set(name, same);
      }
    }
  }
  return [...found.values()].flat();
}

/**
 * Chords for one bass note, by what the note is in them. The first ones move the voices least from the chord before.
 * `skip` leaves out as many of each, to see others.
 */
export function chordsOver(
  bass: number,
  scale: number[],
  before: number[] | null,
  { each = 4, skip = 0 } = {},
): Record<BassRole, OverChord[]> {
  const all = allOver(bass, scale, 1, before ?? MIDDLE).sort((a, b) => a.cost - b.cost);
  const rows = BASS_ROLES.map((role): [BassRole, OverChord[]] => {
    const list = all.filter((chord) => chord.role === role);
    // Over its own root there are only other kinds of chord. Elsewhere another root says more than another kind.
    const shown = role === "root" ? list : spreadRoots(list);
    const from = shown.length > each ? (skip * each) % shown.length : 0;
    return [role, [...shown.slice(from), ...shown.slice(0, from)].slice(0, each)];
  });
  return Object.fromEntries(rows) as Record<BassRole, OverChord[]>;
}
/** The best chord of each root first, then the second of each. */
function spreadRoots(list: Costed[]): Costed[] {
  const seen = new Map<number, number>();
  return list
    .map((chord) => {
      const turn = seen.get(chord.root) ?? 0;
      seen.set(chord.root, turn + 1);
      return { chord, turn };
    })
    .sort((a, b) => a.turn - b.turn)
    .map(({ chord }) => chord);
}

/** Ways to put chords over a whole ground. */
export const OVER_WAYS = ["plain", "smooth", "hidden", "held", "open", "strange"] as const;
export type OverWay = (typeof OVER_WAYS)[number];

const hasThird = ({ type }: OverChord) => type.tones.some((tone) => tone === 3 || tone === 4);
/** What each way adds to the cost of a chord. */
const TASTE: Record<OverWay, (chord: OverChord) => number> = {
  plain: ({ role, strange }) => (role === "root" ? 0 : 30) + strange * 8,
  smooth: ({ role, strange }) => (role === "outside" ? 4 : 0) + strange * 3,
  hidden: ({ role, strange }) =>
    ({ root: 24, third: 0, fifth: 2, seventh: 3, color: 6, outside: 12 })[role] + strange * 3,
  held: ({ strange }) => strange * 3,
  open: (chord) => (hasThird(chord) ? 24 : 0) + chord.strange * 4,
  strange: ({ strange, role }) => (strange ? Math.abs(strange - 2) * 2 - 3 * STRANGE : 14) + (role === "root" ? 3 : 0),
};
const MOST_CANDIDATES = 90;
/** The cost of the same voices twice in a row, and of the same root over a bass that stays. */
const AGAIN = 12;
const STUCK = 30;
const STARTS = 4;

/**
 * Chords over a whole ground that move as little as they can from one to the next, and back to the first. `fixed` keeps
 * the chords that are there. Another `take` finds another way.
 */
export function chordsOverAll(
  ground: GroundNote[],
  scale: number[],
  way: OverWay,
  { fixed = false, take = 0 } = {},
): number[][] | null {
  const byNote = new Map<number, Costed[]>();
  const optionsFor = ({ note, over }: GroundNote, held: number | null): Costed[] => {
    if (fixed && over) return [{ over, name: "", role: "root", root: 0, type: typeOf(""), strange: 0, cost: 0 }];
    const known = byNote.get(note) ?? allOver(note, scale, VOICINGS);
    byNote.set(note, known);
    return known
      .filter((chord) => held === null || chord.over.at(-1) === held)
      .map((chord) => ({ ...chord, cost: chord.cost + TASTE[way](chord) }))
      .sort((a, b) => a.cost - b.cost)
      .slice(0, MOST_CANDIDATES);
  };
  const best = (held: number | null) => {
    const options = ground.map((note) => optionsFor(note, held));
    return options.every((each) => each.length) ? cheapest(ground, options) : [];
  };
  const ranked =
    way === "held"
      ? Array.from({ length: 12 }, (_, i) => 63 + i).flatMap((note) =>
          scale.includes(pitchClass(note)) ? best(note).slice(0, 1) : [],
        )
      : best(null);
  ranked.sort((a, b) => a.cost - b.cost);
  return ranked.length ? ranked[take % ranked.length].path : null;
}

const isSame = (a: number[], b: number[]) => a.every((note, i) => note === b[i]);

/** The cheapest way round from each of the best first chords. */
function cheapest(ground: GroundNote[], options: Costed[][]): { path: number[][]; cost: number }[] {
  const move = (from: Costed, to: Costed, isHeldBass: boolean) =>
    travel([0, ...from.over], [0, ...to.over]) ** 1.5 / 3 +
    (isSame(from.over, to.over) ? AGAIN : 0) +
    (isHeldBass && from.root === to.root ? STUCK : 0);
  const firsts: Costed[] = [];
  for (const option of options[0]) {
    if (firsts.length < STARTS && !firsts.some(({ name }) => name === option.name)) firsts.push(option);
  }
  return firsts.map((first) => {
    let paths = [{ path: [first], cost: first.cost }];
    for (let i = 1; i < ground.length; i++) {
      const isHeldBass = ground[i].note === ground[i - 1].note;
      paths = options[i].map((option) => {
        const from = paths.reduce(
          (least, each) => {
            const total = each.cost + move(each.path.at(-1)!, option, isHeldBass);
            return total < least.cost ? { path: each.path, cost: total } : least;
          },
          { path: [] as Costed[], cost: Infinity },
        );
        return { path: [...from.path, option], cost: from.cost + option.cost };
      });
    }
    return paths
      .map(({ path, cost }) => ({
        path: path.map(({ over }) => over),
        cost: cost + (ground.length > 1 ? move(path.at(-1)!, first, ground.at(-1)!.note === ground[0].note) : 0),
      }))
      .reduce((least, each) => (each.cost < least.cost ? each : least));
  });
}

/** A ground with its chords as a loop for the Chords tab, or null while a chord is missing. */
export function loopFrom(ground: GroundNote[]): LoopChord[] | null {
  const loop = ground.flatMap(({ note, length, over }) => {
    if (!over) return [];
    let bass = note;
    while (bass < LOWEST_NOTE) bass += 12;
    while (bass >= over[0]) bass -= 12;
    return [{ length, notes: [bass, ...over], pins: Array<boolean>(VOICES).fill(false) }];
  });
  return loop.length === ground.length && loop.every(({ notes }) => notes.at(-1)! <= HIGHEST_NOTE) ? loop : null;
}
