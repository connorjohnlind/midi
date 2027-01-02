/** Sets of notes around a key, sorted by how many of its notes they change. */
import { NOTE_NAMES } from "./harmony.ts";
import { mod } from "./scale.ts";

const OCTAVE = 12;
/** Each of these has a mode on every one of its notes. */
const FAMILIES: { why: string; steps: number[]; modes: string[] }[] = [
  {
    why: "another mode of the major scale on the same home",
    steps: [0, 2, 4, 5, 7, 9, 11],
    modes: ["Major", "Dorian", "Phrygian", "Lydian", "Mixolydian", "Minor", "Locrian"],
  },
  {
    why: "a mode of melodic minor, which jazz plays over altered chords",
    steps: [0, 2, 3, 5, 7, 9, 11],
    modes: ["Melodic minor", "Dorian ♭2", "Lydian ♯5", "Lydian ♭7", "Mixolydian ♭6", "Locrian ♮2", "Altered"],
  },
  {
    why: "a mode of harmonic minor, with its wide step",
    steps: [0, 2, 3, 5, 7, 8, 11],
    modes: ["Harmonic minor", "Locrian ♮6", "Major ♯5", "Dorian ♯4", "Phrygian ♮3", "Lydian ♯2", "Altered ♭♭7"],
  },
  {
    why: "a mode of harmonic major, bright and dark at once",
    steps: [0, 2, 4, 5, 7, 8, 11],
    modes: ["Harmonic major", "Dorian ♭5", "Phrygian ♭4", "Lydian ♭3", "Mixolydian ♭2", "Lydian ♯2♯5", "Locrian ♭♭7"],
  },
  {
    why: "a mode of the double harmonic scale, with two wide steps",
    steps: [0, 1, 4, 5, 7, 8, 11],
    modes: [
      "Double harmonic",
      "Lydian ♯2♯6",
      "Ultraphrygian",
      "Hungarian minor",
      "Oriental",
      "Ionian ♯2♯5",
      "Locrian ♭♭3",
    ],
  },
];
/** These have only one form worth a name, or are the same from several of their notes. */
const SINGLE: { why: string; scales: [string, number[]][] }[] = [
  {
    why: "five or six notes, so there is air between them",
    scales: [
      ["Minor pentatonic", [0, 3, 5, 7, 10]],
      ["Major pentatonic", [0, 2, 4, 7, 9]],
      ["Blues", [0, 3, 5, 6, 7, 10]],
      ["Suspended", [0, 2, 5, 7, 10]],
      ["Hirajoshi", [0, 2, 3, 7, 8]],
      ["In scale", [0, 1, 5, 7, 8]],
      ["Iwato", [0, 1, 5, 6, 10]],
      ["Kumoi", [0, 2, 3, 7, 9]],
      ["Pelog-like", [0, 1, 3, 7, 8]],
      ["Prometheus", [0, 2, 4, 6, 9, 10]],
    ],
  },
  {
    why: "the same from many of its notes, so home blurs",
    scales: [
      ["Whole tones", [0, 2, 4, 6, 8, 10]],
      ["Half and whole", [0, 1, 3, 4, 6, 7, 9, 10]],
      ["Whole and half", [0, 2, 3, 5, 6, 8, 9, 11]],
      ["Augmented", [0, 3, 4, 7, 8, 11]],
      ["Two triads a tritone apart", [0, 1, 4, 6, 7, 10]],
      ["Messiaen 3", [0, 2, 3, 4, 6, 7, 8, 10, 11]],
      ["Messiaen 4", [0, 1, 2, 5, 6, 7, 8, 11]],
      ["Messiaen 5", [0, 1, 5, 6, 7, 11]],
      ["Messiaen 6", [0, 2, 4, 5, 6, 8, 10, 11]],
      ["Only fourths", [0, 5, 10, 3, 8]],
      ["Only half steps", [0, 1, 2, 3, 4]],
    ],
  },
];

export type NamedScale = { name: string; notes: number[] };
/** Scales on a key's home note, in groups, each from the nearest to the key to the furthest. */
export function scalesFrom(key: number[], home: number): { why: string; scales: NamedScale[] }[] {
  const own = new Set(key);
  const away = ({ notes }: NamedScale) => notes.filter((note) => !own.has(note)).length;
  const on = (name: string, steps: number[]) => ({
    name: `${NOTE_NAMES[home]} ${name}`,
    notes: steps.map((step) => mod(home + step, OCTAVE)),
  });
  const modes = FAMILIES.map(({ why, steps, modes: names }) => ({
    why,
    scales: names.map((name, i) =>
      on(
        name,
        steps.map((_, at) => mod(steps[(i + at) % steps.length] - steps[i], OCTAVE)),
      ),
    ),
  }));
  const single = SINGLE.map(({ why, scales }) => ({ why, scales: scales.map(([name, steps]) => on(name, steps)) }));
  return [...modes, ...single].map(({ why, scales }) => ({
    why,
    scales: scales.filter((scale) => away(scale) || scale.notes.length !== own.size).sort((a, b) => away(a) - away(b)),
  }));
}
