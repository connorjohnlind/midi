/** The layers of a song, each of which can be switched off. */
export type MidiPart = "bass" | "chord" | "melody";

export type MidiPartControls = {
  /** The parts this song has notes for. */
  available: MidiPart[];
  /** The parts that are switched on: seen on the keys and heard. */
  shown: MidiPart[];
  onShownChange: (parts: MidiPart[]) => void;
};

/** A note of a song, timed in seconds. */
export type MidiNote = {
  pitch: string;
  time: number;
  duration: number;
  velocity?: number;
  role?: MidiPart;
};

export type MidiChordSegment = {
  label: string;
  numeral: string;
  numeralSubscript?: string;
  beat?: number;
  beatDuration?: number;
  time: number;
  duration: number;
  notes: MidiNote[];
};

export type MidiChordBar = {
  beat: number;
  beats: number;
  time: number;
  duration: number;
};

export type MidiChordFeel = {
  swing: boolean;
};

export type MidiChordTrack = {
  segments: MidiChordSegment[];
  barTimes: number[];
  bars?: MidiChordBar[];
  feel?: MidiChordFeel;
  duration: number;
};

export type MidiChordControls = MidiChordTrack & {
  onPlayChord: (notes: MidiNote[]) => void;
  onSeek: (time: number) => void;
  onStopAndSeek: (time: number) => void;
  onSelectChord?: (selection: { index: number; segment: MidiChordSegment }) => void;
  onDisableRestartOnResume: () => void;
};
