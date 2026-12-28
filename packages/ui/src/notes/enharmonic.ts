export type KeySig = { tonic: string; scale: string };

const NOTE_TO_PC: Record<string, number> = {
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
};

// Semitones from the tonic to the relative major, per diatonic mode.
// majorTonicPc = (tonicPc - offset) mod 12.
const MODE_OFFSET_TO_RELATIVE_MAJOR: Record<string, number> = {
  ionian: 0,
  dorian: 2,
  phrygian: 4,
  lydian: 5,
  mixolydian: 7,
  aeolian: 9,
  minor: 9,
  locrian: 11,
  harmonicminor: 9,
  melodicminor: 9,
};

// Signed circle-of-fifths position for each pitch class (negative = flats).
// Derived from the relative major's tonic: flat-side keys have flats,
// sharp-side keys have sharps.
const PC_TO_FIFTHS: Record<number, number> = {
  0: 0, // C
  1: -5, // Db
  2: 2, // D
  3: -3, // Eb
  4: 4, // E
  5: -1, // F
  6: 6, // F#
  7: 1, // G
  8: -4, // Ab
  9: 3, // A
  10: -2, // Bb
  11: 5, // B
};

const normalizeScale = (scale: string): string => scale.toLowerCase().replace(/[^a-z]/g, "");

const parseTonicPc = (tonic: string): number => {
  const pc = NOTE_TO_PC[tonic];
  return pc !== undefined ? pc : 0;
};

// Determine whether a key should use flat or sharp spellings.
// Uses the relative major's circle-of-fifths position, with the literal
// tonic spelling as override (e.g. "G#" → sharp, "Ab" → flat).
export const chordSide = (key: KeySig): "sharp" | "flat" => {
  const tonicPc = parseTonicPc(key.tonic);
  const offset = MODE_OFFSET_TO_RELATIVE_MAJOR[normalizeScale(key.scale)] ?? 0;
  const majorTonicPc = (((tonicPc - offset) % 12) + 12) % 12;
  const fifths = PC_TO_FIFTHS[majorTonicPc] ?? 0;

  if (key.tonic.includes("b")) return "flat";
  if (key.tonic.includes("#")) return "sharp";
  return fifths < 0 ? "flat" : "sharp";
};
