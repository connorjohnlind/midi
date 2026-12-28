import type { Chord, Scale, ScaleName } from "./types.ts";
import { NOTE_NAMES, SCALE_DEFS } from "./CONSTANTS.ts";
import type { MidiPart } from "../types.ts";
import { noteToMidi, parseNotePitchClass } from "../../engine/intervals.ts";

export const isScaleName = (item: Chord | Scale | ScaleName): item is ScaleName => typeof item === "string";

export const isScale = (item: Chord | Scale | ScaleName): item is Scale =>
  typeof item === "object" && "intervals" in item;

// Pitch class (0–11) of a scale's tonic.
export const getScaleRootPitchClass = (scale: Scale | ScaleName): number | null =>
  parseNotePitchClass(isScaleName(scale) ? SCALE_DEFS[scale].root : scale.root);

export const expandScale = (scale: Scale | ScaleName, startOctave: number, octaves: number): string[] => {
  const root = isScaleName(scale) ? SCALE_DEFS[scale].root : scale.root;
  // ScaleName intervals are 1-based; Scale intervals are 0-based semitone offsets.
  const rawIntervals = isScaleName(scale) ? SCALE_DEFS[scale].intervals : scale.intervals;
  const oneBased = isScaleName(scale);
  const rootIdx = NOTE_NAMES.indexOf(root);
  const capOctave = startOctave + octaves;
  const notes = new Set<string>();
  for (let oct = startOctave - 1; oct <= capOctave; oct++) {
    for (const interval of rawIntervals) {
      const semitones = oneBased ? interval - 1 : interval;
      const total = rootIdx + semitones + oct * 12;
      const noteOct = Math.floor(total / 12);
      const noteIdx = total % 12;
      if (noteOct >= startOctave && noteOct < capOctave) {
        notes.add(NOTE_NAMES[noteIdx] + noteOct);
      } else if (noteOct === capOctave && noteIdx === 0) {
        notes.add("C" + noteOct);
      }
    }
  }
  return Array.from(notes);
};

export const resolveItemNotes = (
  item: Chord | Scale | ScaleName,
  startOctave: number,
  octaves: number,
): Set<string> => {
  const notes = isScaleName(item) || isScale(item) ? expandScale(item, startOctave, octaves) : item.notes;
  return new Set(notes);
};

/** A chord's notes in the shown parts: its lowest note is the bass. */
export const filterChordNotes = (notes: Set<string>, shown: MidiPart[]): Set<string> => {
  const lowest = Math.min(...[...notes].map(noteToMidi));
  return new Set([...notes].filter((note) => shown.includes(noteToMidi(note) === lowest ? "bass" : "chord")));
};

export const noteColor = (
  note: string,
  full: string,
  dim: string,
  bg: string,
  midiActiveNotes: Set<string>,
  midiAccentNotes: Set<string>,
  anchorNotes: Set<string>,
  otherNotes: Set<string>,
  hoverNotes: Set<string>,
  anchorRow: number | null,
): string => {
  if (midiAccentNotes.has(note)) return full;

  const inAnchor = anchorRow !== null && anchorNotes.has(note);
  const inOther = anchorRow !== null && otherNotes.has(note);

  // A note doubled across both selections (e.g. a chord tone that is also a
  // scale tone) is always the brightest — even while it is sounding from MIDI
  // playback — so the key matches its accented interval label.
  if (inAnchor && inOther) return full;

  if (midiActiveNotes.has(note)) return dim;
  if (anchorRow === null) return hoverNotes.has(note) ? dim : bg;
  if (inAnchor) return dim;
  return bg;
};

export const buildWhiteKeys = (totalWhite: number, startOctave: number): { note: string }[] => {
  const WHITE_NAMES = ["C", "D", "E", "F", "G", "A", "B"];
  return Array.from({ length: totalWhite }, (_, i) => {
    const noteIdx = i % 7;
    const octaveNum = Math.floor(i / 7) + startOctave;
    return { note: WHITE_NAMES[noteIdx] + octaveNum };
  });
};

export const buildBlackKeys = (
  totalWhite: number,
  startOctave: number,
  wPct: number,
): { note: string; leftPct: number }[] => {
  const BLACK_NAMES: (string | null)[] = ["C#", "D#", null, "F#", "G#", "A#", null];
  const HAS_BLACK_AFTER = [true, true, false, true, true, true, false];
  const result: { note: string; leftPct: number }[] = [];
  for (let i = 0; i < totalWhite; i++) {
    const noteIdx = i % 7;
    const octaveNum = Math.floor(i / 7) + startOctave;
    if (i < totalWhite - 1 && HAS_BLACK_AFTER[noteIdx]) {
      result.push({
        note: BLACK_NAMES[noteIdx]! + octaveNum,
        leftPct: (i + 0.7) * wPct,
      });
    }
  }
  return result;
};
