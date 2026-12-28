// Semitone offset from root (0–11) → chord degree label. Color tones default to
// 2 / 4 / 6; they re-spell as the upper extensions 9 / 11 / 13 depending on the
// chord's structure (see buildDegreeByPitchClass).
const INTERVAL_DEGREE_BASE: Record<number, string> = {
  0: "1",
  1: "♭9",
  2: "2",
  3: "♭3",
  4: "3",
  5: "4",
  6: "♭5",
  7: "5",
  8: "♯5",
  9: "6",
  10: "♭7",
  11: "7",
};

// Semitone offset from the scale tonic (0–11) → scale-degree label.
// Generic diatonic spelling: the degree falls out of the distance from the
// tonic, so a scale's quality is reflected automatically (a minor third reads
// ♭3, a flat seventh reads ♭7). This single map covers diatonic modes,
// pentatonics, and blues — e.g. minor pentatonic spells 1 ♭3 4 5 ♭7 and major
// pentatonic spells 1 2 3 5 6.
const INTERVAL_DEGREE_SCALE: Record<number, string> = {
  0: "1",
  1: "♭2",
  2: "2",
  3: "♭3",
  4: "3",
  5: "4",
  6: "♭5",
  7: "5",
  8: "♭6",
  9: "6",
  10: "♭7",
  11: "7",
};

const PITCH_CLASS: Record<string, number> = {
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

// Parse "C#4", "Db3", "G", "A#" → pitch class 0–11
export const parseNotePitchClass = (note: string): number | null => {
  const m = note.match(/^([A-G][#b♭]?)/);
  if (!m) return null;
  const token = m[1].replace("♭", "b");
  const pc = PITCH_CLASS[token];
  return pc !== undefined ? pc : null;
};

// Parse chord root from label ("Cmaj7" → 0, "Dm" → 2, "F#" → 6)
// Falls back to the first note's pitch class.
export const getChordRootPitchClass = (chord: { label: string; notes: string[] }): number | null => {
  const m = chord.label.match(/^([A-G][#b♭]?)/);
  if (m) {
    const token = m[1].replace("♭", "b");
    const pc = PITCH_CLASS[token];
    if (pc !== undefined) return pc;
  }
  const first = chord.notes[0];
  return first ? parseNotePitchClass(first) : null;
};

// Build a pitch-class → degree-label map for all 12 pitch classes, given the root
// pitch class and the chord's structure.
//
// Color tones re-spell as upper extensions when the chord is tertian: a 2 reads as
// a 9 and a 4 as an 11 once a third is present (so add9 / add11 chords label 9 / 11
// even without a seventh), while a 6 reads as a 13 only once a seventh is present.
// A true suspension (no third, no seventh) keeps 2 / 4. A seventh also forces the
// 9 / 11 spelling, covering voicings where the third is dropped (e.g. a rootless
// maj9). hasMinorThird: offset 8 spells ♭6 (minor-third chord like Am♯5); without
// it (a true augmented triad with a major third) it stays ♯5.
export const buildDegreeByPitchClass = (
  rootPc: number,
  hasSeventh: boolean,
  hasMinorThird: boolean,
  hasThird: boolean,
): Record<number, string> => {
  const extendUpper = hasThird || hasSeventh;
  const result: Record<number, string> = {};
  for (let i = 0; i < 12; i++) {
    const offset = (i - rootPc + 12) % 12;
    let label = INTERVAL_DEGREE_BASE[offset];
    if (offset === 2 && extendUpper) label = "9";
    if (offset === 5 && extendUpper) label = "11";
    if (offset === 9 && hasSeventh) label = "13";
    if (offset === 8 && hasMinorThird) label = "♭6";
    if (label !== undefined) result[i] = label;
  }
  return result;
};

// Build a pitch-class → scale-degree-label map for all 12 pitch classes,
// given the scale tonic's pitch class. Labels every pitch relative to the
// tonic; the caller restricts which pitches are actually shown to the scale's
// own notes.
export const buildScaleDegreeByPitchClass = (rootPc: number): Record<number, string> => {
  const result: Record<number, string> = {};
  for (let i = 0; i < 12; i++) {
    const offset = (i - rootPc + 12) % 12;
    const label = INTERVAL_DEGREE_SCALE[offset];
    if (label !== undefined) result[i] = label;
  }
  return result;
};

/** A note name such as "C#4" or "Db3" as a MIDI note number, where C4 is 60. */
export const noteToMidi = (note: string): number => {
  const match = note.match(/^([A-G][#b]?)(-?\d+)$/);
  if (!match) return 60;
  const accidental = match[1][1];
  const shift = accidental === "#" ? 1 : accidental === "b" ? -1 : 0;
  return (Number(match[2]) + 1) * 12 + PITCH_CLASS[match[1][0]] + shift;
};
