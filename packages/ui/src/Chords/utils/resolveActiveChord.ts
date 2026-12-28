import type { MidiChordControls } from "../../types.ts";

export const ZERO_TIME_SELECTION_EPSILON = 0.0001;

export const resolveActiveChordIndex = (
  chords: MidiChordControls | null,
  activeTime: number,
  allowZeroSelection: boolean,
): number =>
  activeTime <= 0 && !allowZeroSelection
    ? -1
    : (chords?.segments.findIndex(
        (segment) => activeTime >= segment.time && activeTime < segment.time + segment.duration,
      ) ?? -1);
