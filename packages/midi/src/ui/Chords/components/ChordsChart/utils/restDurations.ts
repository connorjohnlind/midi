const EPSILON = 0.02;

export type RestKind = "whole" | "half" | "quarter" | "eighth" | "sixteenth";

const REST_DURATIONS: Array<{
  beats: number;
  kind: RestKind;
  dotted: boolean;
}> = [
  { beats: 4, kind: "whole", dotted: false },
  { beats: 3, kind: "half", dotted: true },
  { beats: 2, kind: "half", dotted: false },
  { beats: 1.5, kind: "quarter", dotted: true },
  { beats: 1, kind: "quarter", dotted: false },
  { beats: 0.75, kind: "eighth", dotted: true },
  { beats: 0.5, kind: "eighth", dotted: false },
  { beats: 0.375, kind: "sixteenth", dotted: true },
  { beats: 0.25, kind: "sixteenth", dotted: false },
];

export const restGlyphForBeats = (beats: number): { kind: RestKind; dotted: boolean } => {
  const match = REST_DURATIONS.find((entry) => Math.abs(entry.beats - beats) <= EPSILON);
  return match ?? { kind: "whole", dotted: false };
};
