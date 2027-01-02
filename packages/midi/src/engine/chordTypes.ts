/**
 * What a chord is made of. The usual types have a table. Any other set of notes over a root is a type as well, named
 * the way a chart would write it, such as 7(♭9,♯9,♭13), so colors can be stacked without a list to run out of.
 */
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
  { id: "7♯9", label: "7 ♯9", tones: [0, 3, 4, 7, 10], minor: false, rank: 4, flip: "m7" },
  { id: "7♯11", label: "7 ♯11", tones: [0, 4, 6, 7, 10], minor: false, rank: 4, flip: "m7" },
  { id: "7♯5", label: "7 ♯5", tones: [0, 4, 8, 10], minor: false, rank: 4, flip: "m7" },
];

/** More shells that a name can begin with. They are only reached by building a chord. */
const SHELLS: Record<string, number[]> = {
  "7♭5": [0, 4, 6, 10],
  "maj7♭5": [0, 4, 6, 11],
  maj7sus4: [0, 5, 7, 11],
  "6sus4": [0, 5, 7, 9],
};
/** What a name says in brackets. */
const TOKENS: [token: string, tone: number][] = [
  ["♭9", 1],
  ["9", 2],
  ["♯9", 3],
  ["11", 5],
  ["♯11", 6],
  ["♭13", 8],
  ["13", 9],
  ["7", 10],
  ["maj7", 11],
];
/** Types whose names say an alteration, which another one in brackets would only make harder to read. */
const ALTERED = ["7♭9", "7♯9", "7♯11", "maj7♯11", "add11"];

const inOrder = (tones: Iterable<number>) => [...new Set(tones)].sort((a, b) => a - b);
const keyOf = (tones: number[]) => inOrder(tones).join();
const TABLE = new Map(CHORD_TYPES.map((type) => [type.id, type]));
const BY_TONES = new Map(CHORD_TYPES.map((type) => [keyOf(type.tones), type]));

type Shell = { third: "minor" | "major" | "sus4" | "sus2" | "none"; fifth: number; seventh: number | null };
/** The notes that say what a chord is: its third, its fifth and its seventh or sixth. */
export function shellOf(tones: number[]): Shell {
  const has = (tone: number) => tones.includes(tone);
  const third = has(4) ? "major" : has(3) ? "minor" : has(5) ? "sus4" : has(2) ? "sus2" : "none";
  const isMajor = third === "major";
  const fifth = has(7) ? 7 : isMajor && has(8) ? 8 : (isMajor || third === "minor") && has(6) ? 6 : 7;
  return { third, fifth, seventh: [10, 11, 9].find(has) ?? null };
}

const made = new Map<string, ChordType>();
/** The type that has exactly these notes over its root. */
export function typeWith(all: number[]): ChordType {
  const tones = inOrder([0, ...all]);
  const known = BY_TONES.get(keyOf(tones)) ?? made.get(keyOf(tones));
  if (known) return known;
  const { third, fifth, seventh } = shellOf(tones);
  // Without a third, a seventh chord is still called one.
  const called = third === "none" && seventh !== null ? "major" : third;
  const bases = [...CHORD_TYPES.filter(({ id }) => !ALTERED.includes(id)).map(({ id, tones }) => ({ id, tones }))]
    .concat(Object.entries(SHELLS).map(([id, tones]) => ({ id, tones })))
    .filter((base) =>
      base.tones.every((tone) => tone === 7 || tones.includes(tone) || (called !== third && tone === 4)),
    );
  const left = (base: { tones: number[] }) => tones.filter((tone) => !base.tones.includes(tone));
  const tries: Shell[] = [
    { third: called, fifth, seventh },
    { third: called, fifth, seventh: null },
    { third: called, fifth: 7, seventh },
    { third: called, fifth: 7, seventh: null },
  ];
  const base = tries
    .map((shell) =>
      bases
        .filter(({ tones }) => JSON.stringify(shellOf(tones)) === JSON.stringify(shell))
        .sort((a, b) => left(a).length - left(b).length || Number(b.tones.includes(2)) - Number(a.tones.includes(2)))
        .at(0),
    )
    .find(Boolean)!;
  const added = TOKENS.filter(([, tone]) => left(base).includes(tone)).map(([token]) => token);
  const gone = [...(called !== third ? ["no3"] : []), ...(base.tones.includes(7) && !tones.includes(7) ? ["no5"] : [])];
  const extra = [...added, ...gone];
  const id = extra.length ? `${base.id}(${extra.join(",")})` : base.id;
  const minor = third === "minor";
  const type: ChordType = {
    ...{ id, label: id, tones, minor, rank: 4 + extra.length },
    flip: minor ? "" : third === "major" ? "m" : id,
  };
  made.set(keyOf(tones), type);
  made.set(id, type);
  return type;
}

/** A type by its name, or null for one that can't be read. */
export function findType(id: string): ChordType | null {
  const known = TABLE.get(id) ?? made.get(id);
  if (known) return known;
  if (Object.hasOwn(SHELLS, id)) return typeWith(SHELLS[id]);
  const [, name, list] = /^(.*)\(([^()]*)\)$/.exec(id) ?? [];
  const base =
    list === undefined ? null : (TABLE.get(name)?.tones ?? (Object.hasOwn(SHELLS, name) ? SHELLS[name] : null));
  if (!base) return null;
  let tones = [...base];
  for (const token of list.split(",")) {
    const tone = TOKENS.find(([each]) => each === token)?.[1];
    if (token === "no5") tones = tones.filter((each) => each !== 7);
    else if (token === "no3") tones = tones.filter((each) => each !== 3 && each !== 4);
    else if (tone === undefined) return null;
    else tones.push(tone);
  }
  return typeWith(tones);
}
export function typeOf(id: string): ChordType {
  const type = findType(id);
  if (!type) throw new Error(`Unknown chord type: ${id}`);
  return type;
}

/** What a chord is at heart, with its usual colors, from bare to clouded. */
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
export function kindOf(id: string): Kind {
  const { third, fifth, seventh } = shellOf(typeOf(id).tones);
  if (third === "none") return "bare";
  if (third === "minor") return fifth === 6 ? "diminished" : "minor";
  if (third !== "major") return "open";
  return seventh === 10 ? "dominant" : fifth === 8 ? "augmented" : "major";
}

/** How far a color goes: to a sixth or a seventh, and which ninths, elevenths and thirteenths it has. */
function colorOf(id: string) {
  const { tones } = typeOf(id);
  const { third, fifth, seventh } = shellOf(tones);
  const among = (...list: number[]) => list.filter((tone) => tones.includes(tone));
  return {
    hasSeventh: seventh === 10 || seventh === 11,
    hasSixth: seventh === 9,
    ninths: third === "sus2" ? [] : among(1, 2, ...(third === "major" ? [3] : [])),
    elevenths: third === "sus4" ? [] : among(5, ...(fifth === 6 ? [] : [6])),
    thirteenths: seventh === 9 ? [] : among(...(fifth === 8 ? [] : [8]), 9),
  };
}

const PLAIN: Record<Kind, number[]> = {
  minor: [0, 3, 7],
  major: [0, 4, 7],
  dominant: [0, 4, 7, 10],
  open: [0, 5, 7],
  bare: [0, 7],
  diminished: [0, 3, 6],
  augmented: [0, 4, 8],
};
/** The color of one kind of chord carried over to another: the same notes, bent to where that kind has them. */
export function carryColor(id: string, kind: Kind): string {
  if (kindOf(id) === kind) return id;
  const { hasSeventh, hasSixth, ninths, elevenths, thirteenths } = colorOf(id);
  const isBright = kind === "major" || kind === "augmented";
  const isPull = kind === "dominant";
  const seventh = hasSeventh ? [isBright ? 11 : 10] : hasSixth && kind !== "augmented" ? [9] : [];
  const above = {
    // Without a third, either would be heard as one.
    ninths: isPull ? ninths : ninths.length && kind !== "bare" ? [2] : [],
    elevenths: !elevenths.length || kind === "open" || kind === "bare" ? [] : [isBright || isPull ? 6 : 5],
    thirteenths: isPull ? thirteenths : thirteenths.length && ["minor", "major", "open"].includes(kind) ? [9] : [],
  };
  return typeWith([...PLAIN[kind], ...seventh, ...above.ninths, ...above.elevenths, ...above.thirteenths]).id;
}

/**
 * The chord a scale gives on one of its notes, as colorful as the one wanted. Notes that would cloud what the chord
 * is are left out: a half step above its root, its third or its fifth, unless it is a dominant.
 */
export function chordInScale(root: number, wanted: string, scale: number[]): string {
  const has = (by: number) => scale.includes((root + by) % 12);
  const { hasSeventh, hasSixth, ninths, elevenths, thirteenths } = colorOf(wanted);
  const fifth = has(7) ? 7 : has(6) && has(3) ? 6 : 8;
  const third = fifth === 7 && has(3) ? 3 : fifth === 6 ? 3 : 4;
  const seventh = hasSeventh ? [10, 11].filter(has).slice(0, 1) : hasSixth && has(9) ? [9] : [];
  const isPull = third === 4 && seventh[0] === 10;
  const first = (list: number[]) => list.filter(has).slice(0, 1);
  return typeWith([
    ...[0, third, fifth, ...seventh],
    ...(ninths.length ? first(isPull ? [2, 1] : [2]) : []),
    ...(elevenths.length ? first(third === 4 ? [6] : [5]) : []),
    ...(thirteenths.length && fifth === 7 ? first(isPull ? [9, 8] : [9]) : []),
  ]).id;
}

/** What each note of a chord is to its root, as a number from 1 to 13. The higher of two ninths is 9.5, and so on. */
export function degreesOf(id: string): Map<number, number> {
  const { tones } = typeOf(id);
  const { third, fifth, seventh } = shellOf(tones);
  const found = new Map<number, number>();
  for (const tone of tones) {
    const degree =
      tone === 0
        ? 1
        : tone === fifth
          ? 5
          : tone === 4 || (tone === 3 && third === "minor")
            ? 3
            : tone <= 3
              ? 9
              : tone <= 6
                ? 11
                : tone >= 10 || (tone === seventh && fifth === 6 && third === "minor")
                  ? 7
                  : 13;
    found.set(found.has(degree) ? degree + (found.has(degree + 0.5) ? 0.75 : 0.5) : degree, tone);
  }
  return found;
}
