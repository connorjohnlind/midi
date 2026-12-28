import type { MidiChordControls } from "../types.ts";

export type ChordsChartProps = {
  accentColor?: string;
  activeTime: number;
  allowSelection: boolean;
  ariaLabel?: string;
  chords: MidiChordControls;
  onValueChange: (value: string, seekTime?: number) => void;
  value: string;
};

export type ChordsProps = {
  accentColor?: string;
  ariaLabel?: string;
  chords: MidiChordControls | null;
  playback: { activePlaying: boolean; activeTime: number };
  returnToStartActive: boolean;
};
