import type { MidiNote, MidiPartControls } from "../types.ts";

export type Chord = {
  label: string;
  labelSubscript?: string;
  notes: string[];
  numeral?: string;
  numeralSubscript?: string;
};

export type ScaleName = "Am Pentatonic" | "Am Dorian" | "C Major" | "A Minor" | "G Major Pentatonic" | "D Blues";

export type Scale = {
  label: string;
  root: string;
  intervals: number[];
  labelSubscript?: string;
};

export type PianoColumn = {
  id: string;
  label: string;
  align?: "left" | "right";
};

export type PianoSectionRow = {
  id: string;
  label: string;
  cells: Record<string, (Chord | Scale | ScaleName)[]>;
};

export type PianoMidiPlayback = {
  notes: MidiNote[];
  time: number;
  loading?: boolean;
  playing?: boolean;
  onToggle?: () => void;
};

export type PianoSelection = {
  row: number;
  column: number;
  item: number;
};

export type PianoAudioControls = {
  volume: number;
  drive: number;
  tone: number;
  attack: number;
  decay: number;
  reverb: number;
  onVolumeChange: (value: number) => void;
  onDriveChange: (value: number) => void;
  onToneChange: (value: number) => void;
  onAttackChange: (value: number) => void;
  onDecayChange: (value: number) => void;
  onReverbChange: (value: number) => void;
};

/** Plays the notes of a pill: a sampler, or a MIDI output. Levels run from 0 to 1. */
export type PianoPlayer = {
  load: () => Promise<void>;
  /** Called during the press itself, because browsers may refuse to start sound after a wait for `load`. */
  resume?: () => void;
  play: (notes: string[], velocity?: number) => void;
  stop: () => void;
  dispose: () => void;
  setVolume: (value: number) => void;
  setDrive: (value: number) => void;
  setTone: (value: number) => void;
  setAttack: (value: number) => void;
  setDecay: (value: number) => void;
  setReverb: (value: number) => void;
  setMuted: (muted: boolean) => void;
};

/** A span of keys, from one white key to another, such as C3 to C5. */
export type PianoKeyRange = {
  start: string;
  end: string;
};

export type PianoProps = {
  columns?: PianoColumn[];
  rows?: PianoSectionRow[];
  octaves?: number;
  startOctave?: number;
  /** Mark the edges of these keys, such as the playable range of a smaller controller. */
  playRange?: PianoKeyRange;
  accentColor?: string;
  /** Makes what plays the notes. Leave it out for a silent keyboard. */
  createPlayer?: () => PianoPlayer;
  /**
   * Called during each press that is about to make sound, before anything loads. `stop` ends the
   * sound or the wait for it, and is safe to call at any later time.
   */
  onPlay?: (stop: () => void) => void;
  borderless?: boolean;
  audioControls?: PianoAudioControls;
  activeChordSelection?: PianoSelection | null;
  /** Spell pill labels with flats. Display only: notes, keys and audio stay sharp-spelled. */
  useFlats?: boolean;
  midiPlayback?: PianoMidiPlayback;
  /** Switches for the song's bass, chords and melody. */
  parts?: MidiPartControls;
  onChordSelectionChange?: (selection: PianoSelection | null) => void;
  preloadTrigger?: number;
  showControls?: boolean;
};

export type ScaleDef = {
  root: string;
  intervals: number[];
};

/** Part of the keyboard, as fractions of its width. */
export type KeySpan = { start: number; end: number };
