/**
 * Where a color can go. Every list is worked out from the notes the chord has now, so one that was just added to can
 * be added to again, and the last ones leave its key and its center behind.
 */
import { kindOf, MODES, NOTE_NAMES, scaleOf, shellOf, typeOf, typeWith } from "@connorjohnlind/midi";

export type Color = {
  word: string;
  why: string;
  /** The id of the chord type it makes. */
  type: string;
  /** The note it adds, in semitones above the root. */
  tone?: number;
  /** Whether the third and the seventh lie under the rest. */
  isCrowned?: boolean;
  /** Whether the word says more than the name. */
  isWordFirst?: boolean;
};
export type Colors = { name: string; colors: Color[] };

const NINTHS = [1, 2, 3];
const ELEVENTHS = [5, 6];
const THIRTEENTHS = [8, 9];
const SEVENTHS = [10, 11];
const mod12 = (n: number) => ((n % 12) + 12) % 12;
const idWith = (tones: number[]) => typeWith(tones.map(mod12)).id;

/** What a note of a chord is called, which depends on the third and the fifth it has. */
function label(tone: number, tones: number[]) {
  const { third, fifth, seventh } = shellOf(tones);
  if (tone === fifth && tones.includes(tone)) return ["♭5", "5", "♯5"][tone - 6];
  if (tone === 3 && third === "minor") return "♭3";
  if (tone === 5 && third === "sus4") return "4";
  if (tone === 2 && third === "sus2") return "2";
  if (tone === 9) return seventh === 9 ? "6" : "13";
  return ["root", "♭9", "9", "♯9", "3", "11", "♯11", "5", "♭13", "13", "♭7", "maj7"][tone];
}

/** One more note. It takes the place of another version of itself, except that a dominant can have ♭9 and ♯9. */
export function colorsWith(type: string): Color[] {
  const { tones } = typeOf(type);
  const { third, fifth } = shellOf(tones);
  return Array.from({ length: 12 }, (_, tone) => tone).flatMap((tone) => {
    if (tones.includes(tone)) return [];
    // These would be another third, which is what Kind decides.
    if (third !== "major" && tone === 4) return [];
    if (third !== "major" && third !== "minor" && tone === 3) return [];
    if (tone === 7 && fifth !== 7) return [];
    const rivals = [NINTHS, ELEVENTHS, THIRTEENTHS, SEVENTHS].find((group) => group.includes(tone)) ?? [];
    const isPair = (other: number) => tone + other === 4 && tone !== 2;
    const isShell = (other: number) =>
      (other === fifth && fifth !== 7) ||
      (other === 3 && third === "minor") ||
      (other === 5 && third === "sus4") ||
      (other === 2 && third === "sus2");
    const gone = tones.filter((other) => rivals.includes(other) && !isPair(other) && !isShell(other));
    const next = [...tones.filter((other) => !gone.includes(other)), tone];
    const word = `+ ${label(tone, next)}`;
    const why = gone.length ? `In place of its ${label(gone[0], tones)}.` : "On top of everything it has.";
    return [{ word, why, tone, type: idWith(next) }];
  });
}

/** One note less, whichever it is. The root stays, because it names the chord. */
export function colorsWithout(type: string): Color[] {
  const { tones } = typeOf(type);
  return tones
    .filter((tone) => tone && tones.length > 2)
    .map((tone) => ({
      word: `− ${label(tone, tones)}`,
      why: "What is left out says as much as what is there.",
      type: idWith(tones.filter((each) => each !== tone)),
    }));
}

/** One note a half step lower or higher. */
export function bentColors(type: string): Color[] {
  const { tones } = typeOf(type);
  return tones.flatMap((tone) =>
    [-1, 1]
      .filter((by) => tone && tone + by > 0 && tone + by < 12 && !tones.includes(tone + by))
      .map((by) => {
        const next = tones.map((each) => (each === tone ? tone + by : each));
        const [from, to] = [label(tone, tones), label(tone + by, next)];
        return { word: `${from} → ${to}`, why: "One note moves a half step.", type: idWith(next) };
      }),
  );
}

/** Two, three and more colors at once, over the third, the fifth and the seventh it has. */
export function mixes(type: string): Colors[] {
  const { tones } = typeOf(type);
  const { third, fifth, seventh } = shellOf(tones);
  const isMajor = third === "major";
  const isPull = kindOf(type) === "dominant";
  const over = seventh ?? (isMajor ? 11 : 10);
  const thirds = { minor: [3], major: [4], sus4: [5], sus2: [2], none: [] }[third];
  const shell = [0, ...thirds, ...(tones.includes(fifth) ? [fifth] : []), over];
  const ninths = [[], [2], [1], ...(isMajor ? [[3]] : []), ...(isPull ? [[1, 3]] : [])];
  const elevenths = [[], [6], ...(isMajor ? [] : [[5]])];
  const thirteenths = [[], ...(over === 9 ? [] : [[9]]), [8]];
  const found = new Map<number, Color[]>();
  for (const nine of ninths)
    for (const eleven of elevenths)
      for (const thirteen of thirteenths) {
        const added = [...nine, ...eleven, ...thirteen].filter((tone) => !shell.includes(tone));
        if (added.length < 2) continue;
        const all = [...shell, ...added];
        const word = added.map((tone) => label(tone, all)).join(" ");
        const list = found.get(added.length) ?? [];
        list.push({ word, why: "Several colors at once over the same third and seventh.", type: idWith(all) });
        found.set(added.length, list);
      }
  const names: Record<number, string> = { 2: "Two colors", 3: "Three colors", 4: "Four colors" };
  return [...found].sort(([a], [b]) => a - b).map(([count, colors]) => ({ name: names[count], colors }));
}

const TRIADS = [
  { suffix: "", tones: [0, 4, 7] },
  { suffix: "m", tones: [0, 3, 7] },
  { suffix: "aug", tones: [0, 4, 8] },
  { suffix: "dim", tones: [0, 3, 6] },
];
/** A whole triad over the third and the seventh: each of the twelve roots, bright, dark and bent. */
export function triadsOver(type: string, root: number): Colors[] {
  const { tones } = typeOf(type);
  const { third, fifth, seventh } = shellOf(tones);
  const thirds = tones.filter((tone) => tone === (third === "minor" ? 3 : third === "major" ? 4 : -1));
  const shell = [0, ...thirds, seventh ?? (third === "major" ? 11 : 10)];
  /** Two versions of what should be one note, so the triad is heard as a chord of its own. */
  const isClash = (all: number[]) =>
    SEVENTHS.every((tone) => all.includes(tone)) ||
    (third === "major" && all.includes(5)) ||
    (third === "minor" && all.includes(4)) ||
    (fifth === 6 && all.includes(7));
  const all = TRIADS.flatMap(({ suffix, tones: triad }) =>
    Array.from({ length: 12 }, (_, by) => {
      const both = [...new Set([...shell, ...triad.map((tone) => mod12(tone + by))])];
      const isNew = both.some((tone) => !shell.includes(tone) && tone !== fifth);
      const word = `${NOTE_NAMES[mod12(root + by)]}${suffix} on top`;
      const why = "A chord you know over the third and the seventh, so the ear follows both.";
      return { isNew, both, color: { word, why, type: idWith(both), isCrowned: true, isWordFirst: true } };
    }),
  ).filter(({ isNew }) => isNew);
  const pick = (clash: boolean) => all.filter(({ both }) => isClash(both) === clash).map(({ color }) => color);
  return [
    { name: "A triad on top", colors: pick(false) },
    { name: "A triad that fights it", colors: pick(true) },
  ];
}

/** Everything a scale gives, for every scale that has its third and its seventh. */
export function scaleColors(type: string): Color[] {
  const { tones } = typeOf(type);
  const { third, seventh } = shellOf(tones);
  const held = [third === "minor" ? 3 : third === "major" ? 4 : third === "sus4" ? 5 : 0, seventh ?? 0];
  return MODES.flatMap((mode) => {
    const scale = scaleOf({ root: 0, mode });
    if (!held.every((tone) => scale.includes(tone))) return [];
    const isPull = scale.includes(4) && scale.includes(10);
    // A half step over the third or the fifth hides it, unless the chord is meant to pull.
    const clear = scale.filter(
      (tone) => !(tone === 5 && scale.includes(4)) && (isPull || !((tone === 1 || tone === 8) && scale.includes(7))),
    );
    const why = `Every note of the ${mode} scale that leaves the chord clear.`;
    return [{ word: mode, why, type: idWith(clear), isWordFirst: true }];
  });
}

const SIZES = ["half steps", "whole steps", "minor thirds", "major thirds", "fourths", "tritones", "fifths"];
/** Ways out of the key: stacks of one distance, the chord in a mirror, and the chord twice. */
export function uncentered(type: string, root: number): Colors[] {
  const { tones } = typeOf(type);
  const stacks = SIZES.flatMap((size, i) =>
    [4, 5, 6, 7].map((count) => {
      const all = [...new Set(Array.from({ length: count }, (_, n) => mod12(n * (i + 1))))];
      return {
        word: `${all.length} in ${size}`,
        why: "The same distance again and again, so no note is home.",
        type: idWith(all),
        isWordFirst: true,
      };
    }),
  );
  const mirrored = [7, 3, 4, 10, 2].map((axis) => ({
    word: `Mirror at the ${label(axis, [0, 7, axis])}`,
    why: "Every distance above the root is measured downward instead.",
    type: idWith([0, ...tones.map((tone) => axis - tone)]),
    isWordFirst: true,
  }));
  const { third, fifth } = shellOf(tones);
  const suffix = {
    minor: fifth === 6 ? "dim" : "m",
    major: fifth === 8 ? "aug" : "",
    sus4: "sus4",
    sus2: "sus2",
    none: "5",
  };
  const plainOn = (by: number) => `${NOTE_NAMES[mod12(root + by)]}${suffix[third]}`;
  const twice = Array.from({ length: 11 }, (_, i) => i + 1).map((by) => ({
    word: `${plainOn(0)} and ${plainOn(by)}`,
    why: "The plain chord and a copy of it on another root, both at once.",
    type: idWith(plainOf(type).flatMap((tone) => [tone, tone + by])),
    isCrowned: true,
    isWordFirst: true,
  }));
  const isSeen = (list: Color[]) => list.filter((each, i) => list.findIndex(({ type }) => type === each.type) === i);
  return [
    { name: "No center", colors: isSeen(stacks) },
    { name: "In the mirror", colors: isSeen(mirrored) },
    { name: "Two at once", colors: twice },
  ];
}
function plainOf(type: string) {
  const { third, fifth } = shellOf(typeOf(type).tones);
  return [0, { minor: 3, major: 4, sus4: 5, sus2: 2, none: 7 }[third], fifth];
}

/** The chord with what the one before it had, as if the pedal had stayed down. `old` counts from the root of this one. */
export function chordsAround(type: string, old: number[]): Color[] {
  const { tones } = typeOf(type);
  const fresh = [...new Set(old)].filter((tone) => !tones.includes(tone));
  const why = "What rang before rings on.";
  const one = fresh.map((tone) => [tone]);
  const two = fresh.flatMap((a, i) => fresh.slice(i + 1).map((b) => [a, b]));
  return [...one, ...two, ...(fresh.length > 2 ? [fresh] : [])].map((kept) => {
    const all = [...tones, ...kept];
    return { word: `keeps ${kept.map((tone) => label(tone, all)).join(" ")}`, why, type: idWith(all) };
  });
}

/** Other thirds and fifths for a chord, with its color bent along. */
export function otherShells(type: string): Colors[] {
  const { tones } = typeOf(type);
  const { third, fifth } = shellOf(tones);
  const thirds = {
    "No third": [],
    "2nd": [2],
    "♭3": [3],
    "3": [4],
    "4th": [5],
    "2nd and 4th": [2, 5],
    "Both thirds": [3, 4],
  };
  const own = { minor: 3, major: 4, sus4: 5, sus2: 2, none: -1 }[third];
  const rest = tones.filter((tone) => tone !== own && tone !== fifth && tone);
  const fifths = [7, 6, 8].filter((tone) => tone !== fifth || !tones.includes(fifth));
  return [
    {
      name: "Another third",
      colors: Object.entries(thirds).map(([word, next]) => ({
        word,
        why: "Only the third changes. The rest stays as it is.",
        type: idWith([0, ...next, fifth, ...rest]),
      })),
    },
    {
      name: "Another fifth",
      colors: [
        ...fifths.map((tone) => ({
          word: ["♭5", "Plain 5", "♯5"][tone - 6],
          why: "Only the fifth changes.",
          type: idWith([0, ...(own < 0 ? [] : [own]), tone, ...rest]),
        })),
        {
          word: "♭5 and ♯5",
          why: "The fifth on both sides of where it was.",
          type: idWith([0, ...(own < 0 ? [] : [own]), 6, 8, ...rest]),
        },
      ],
    },
    {
      name: "Another seventh",
      colors: [
        { word: "None", why: "Without a seventh it stands still.", tones: [] },
        { word: "6", why: "Settled, but not plain.", tones: [9] },
        { word: "♭7", why: "It leans on.", tones: [10] },
        { word: "maj7", why: "It glows, with a half step inside.", tones: [11] },
        { word: "Both sevenths", why: "Dark and bright at once.", tones: [10, 11] },
      ].map(({ tones: next, ...each }) => ({
        ...each,
        type: idWith([...tones.filter((tone) => tone < 9), ...next]),
      })),
    },
  ];
}
