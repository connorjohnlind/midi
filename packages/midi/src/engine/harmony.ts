import type { ChordPlace } from "./melody.ts";
import { createValue, type Value } from "./value.ts";

export const NOTE_NAMES = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];

/** Pitch classes run from 0, C, to 11, B. */
export type Chord = {
  root: number;
  /** From the root up. */
  tones: number[];
  /** The root when there is no bass. */
  bass: number;
  /** Seven notes that hold the whole chord, from the key's root up. */
  scale: number[];
  /** The step of the next change, or null if it never changes. */
  changesAt: number | null;
  name: string;
  /** The key the loop is in here, when it has left the project's. */
  key?: Key;
};
/** The seven notes of each mode. The first two can be the project's, and every one can be a chord's. */
const SCALE_OF = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  "harmonic minor": [0, 2, 3, 5, 7, 8, 11],
  "melodic minor": [0, 2, 3, 5, 7, 9, 11],
  "harmonic major": [0, 2, 4, 5, 7, 8, 11],
  "phrygian dominant": [0, 1, 4, 5, 7, 8, 10],
  "lydian dominant": [0, 2, 4, 6, 7, 9, 10],
  "mixolydian ♭6": [0, 2, 4, 5, 7, 8, 10],
  "lydian augmented": [0, 2, 4, 6, 8, 9, 11],
  altered: [0, 1, 3, 4, 6, 8, 10],
  "double harmonic": [0, 1, 4, 5, 7, 8, 11],
  "hungarian minor": [0, 2, 3, 6, 7, 8, 11],
  "dorian ♯4": [0, 2, 3, 6, 7, 9, 10],
};
export type Mode = keyof typeof SCALE_OF;
export const MODES = Object.keys(SCALE_OF) as Mode[];
export type Key = { root: number; mode: Mode };

/** Whether the chord of its first note is dark. */
export const isDark = (mode: Mode) => !SCALE_OF[mode].includes(4);

/** The notes of a key, from 0 for C to 11 for B. */
export const scaleOf = ({ root, mode }: Key) => SCALE_OF[mode].map((step) => (root + step) % 12);

export type Harmony = {
  /** Shared by every instrument. */
  key: Value<Key>;
  /** Sets where chords come from. A null chord falls back to the key's home chord. */
  setSource: (chordAt: ((step: number) => Chord | null) | null) => void;
  /**
   * The chord at a step, in 16ths from the start of the song. Future steps work
   * too, but the answer can change, so ask again each time and don't store it.
   */
  chordAt: (step: number) => Chord;
  /** Sets where the chords of the loop are in the song, whether they are heard or not. */
  setPlaces: (placeAt: (step: number) => ChordPlace | null) => void;
  placeAt: (step: number) => ChordPlace | null;
};

/** The chord every instrument plays over. */
export function createHarmony(first: Key = { root: 0, mode: "minor" }): Harmony {
  let source: ((step: number) => Chord | null) | null = null;
  let places: ((step: number) => ChordPlace | null) | null = null;
  const key = createValue(first);
  return {
    key,
    setSource(chordAt) {
      source = chordAt;
    },
    chordAt: (step) => source?.(step) ?? homeChord(key.get()),
    setPlaces(placeAt) {
      places = placeAt;
    },
    placeAt: (step) => places?.(step) ?? null,
  };
}

/** The chord of the key itself, which every instrument plays over when there are no others. */
export function homeChord({ root, mode }: Key): Chord {
  const [tones, suffix] = isDark(mode) ? [[0, 3, 7, 10], "m7"] : [[0, 4, 7, 11], "maj7"];
  return {
    ...{ root, bass: root, changesAt: null, name: NOTE_NAMES[root] + suffix },
    tones: tones.map((tone) => (root + tone) % 12),
    scale: scaleOf({ root, mode }),
  };
}
