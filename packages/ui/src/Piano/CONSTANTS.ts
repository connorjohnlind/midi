import type { ScaleDef, ScaleName } from "./types.ts";
import type { MidiPart } from "../types.ts";

export const DEFAULT_OCTAVES = 4;
export const DEFAULT_START_OCTAVE = 2;
export const DEFAULT_VELOCITY = 0.75;
// Shorter loads show no spinner, so it never flashes.
export const LOADING_DELAY_MS = 100;

// Phones scroll the keyboard sideways rather than let keys get narrower.
export const MIN_WHITE_KEY_WIDTH = 24;
// How long the keyboard stays where a finger left it during playback.
export const SCROLL_PAUSE_MS = 4000;

// When a note is immediately re-struck (another note of the same pitch + layer
// begins where this one ends), its highlight is released this many seconds
// early so the eye sees a distinct re-articulation instead of one held note.
export const RELEASE_GAP_SECONDS = 0.12;
// Floor on a trimmed note's lit time, so very short re-struck notes still flash.
export const MIN_LIT_SECONDS = 0.05;

export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const WHITE_NAMES = ["C", "D", "E", "F", "G", "A", "B"];
export const BLACK_NAMES: (string | null)[] = ["C#", "D#", null, "F#", "G#", "A#", null];
export const HAS_BLACK_AFTER = [true, true, false, true, true, true, false];

export const SCALE_DEFS: Record<ScaleName, ScaleDef> = {
  "Am Pentatonic": { root: "A", intervals: [1, 4, 6, 8, 11] },
  "Am Dorian": { root: "A", intervals: [1, 3, 4, 6, 8, 10, 11] },
  "C Major": { root: "C", intervals: [1, 3, 5, 6, 8, 10, 12] },
  "A Minor": { root: "A", intervals: [1, 3, 4, 6, 8, 9, 11] },
  "G Major Pentatonic": { root: "G", intervals: [1, 3, 5, 8, 10] },
  "D Blues": { root: "D", intervals: [1, 4, 6, 7, 8, 11] },
};

// Ordered as they usually sit on the keyboard, low to high.
export const MIDI_PARTS: MidiPart[] = ["bass", "chord", "melody"];
