import type { MidiChordBar, MidiChordControls } from "../../../../types.ts";
import { restGlyphForBeats, type RestKind } from "./restDurations.ts";

export const MAX_BARS_PER_ROW = 4;
const MAX_BARS_PER_CROWDED_ROW = 2;
// The most chords a quarter of a phone's width fits.
const MAX_CHORDS_PER_NARROW_BAR = 2;
export const EPSILON = 1e-6;

const REST_UNITS = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.375, 0.25];
const MIN_REST_BEATS = 0.25;

export type ChartBar = MidiChordBar & {
  index: number;
};

export type ChartChord = {
  beat: number;
  dotted: boolean;
  index: number;
  segment: MidiChordControls["segments"][number];
  staccato: boolean;
  tiedFromPrevious: boolean;
  width: number;
};

export type PlacedChord = {
  beat: number;
  endBeat: number;
  index: number;
  segment: MidiChordControls["segments"][number];
};

export type ChartRest = {
  beat: number;
  beats: number;
  kind: RestKind;
  dotted: boolean;
};

export type ChartBarPattern = {
  bar: ChartBar;
  chords: ChartChord[];
  rests: ChartRest[];
  repeatOfPrevious: boolean;
  signature: string;
};

const createFallbackBars = (chords: MidiChordControls, duration: number): ChartBar[] => {
  const starts = chords.barTimes.filter((time) => time >= 0 && time < duration - EPSILON);
  const barStarts = starts.length > 0 ? starts : [0];

  return barStarts.map((time, index) => {
    const nextTime = barStarts[index + 1] ?? duration;
    return {
      index,
      beat: 1 + index * 4,
      beats: 4,
      time,
      duration: Math.max(0, nextTime - time),
    };
  });
};

const createChartBars = (chords: MidiChordControls, duration: number): ChartBar[] =>
  (chords.bars?.length ? chords.bars : createFallbackBars(chords, duration))
    .filter((bar) => bar.time < duration - EPSILON && bar.duration > EPSILON)
    .map((bar, index) => ({ ...bar, index }));

export const resolveSegmentBeat = (segment: MidiChordControls["segments"][number], bars: ChartBar[]): number => {
  if (segment.beat !== undefined) return segment.beat;

  const bar =
    bars.find(
      (candidate) =>
        segment.time >= candidate.time - EPSILON && segment.time < candidate.time + candidate.duration - EPSILON,
    ) ?? bars[bars.length - 1];

  if (!bar || bar.duration <= EPSILON) return 1;

  const elapsed = Math.max(0, segment.time - bar.time);
  return bar.beat + (elapsed / bar.duration) * bar.beats;
};

export const createChartRows = (chords: MidiChordControls, duration: number, barsPerRow: number): ChartBar[][] => {
  const bars = createChartBars(chords, duration);
  const rows: ChartBar[][] = [];

  for (let index = 0; index < bars.length; index += barsPerRow) {
    rows.push(bars.slice(index, index + barsPerRow));
  }

  return rows;
};

/** Bars per line on a phone: fewer when any bar holds many chords. */
export const getNarrowBarsPerRow = (chords: MidiChordControls): number => {
  const bars = createChartBars(chords, chords.duration);
  const crowded = bars.some(
    (bar) =>
      chords.segments.filter(
        (segment) => segment.time >= bar.time - EPSILON && segment.time < bar.time + bar.duration - EPSILON,
      ).length > MAX_CHORDS_PER_NARROW_BAR,
  );
  return crowded ? MAX_BARS_PER_CROWDED_ROW : MAX_BARS_PER_ROW;
};

export const createRowGridBeats = (bars: ChartBar[], rowBeatFrame: number): number[] => {
  const barBeats = bars.map((bar) => bar.beats);
  const remainingBeats = rowBeatFrame - barBeats.reduce((sum, beats) => sum + beats, 0);

  return remainingBeats > EPSILON ? [...barBeats, remainingBeats] : barBeats;
};

const chordSignature = (chord: ChartChord, barStart: number, barBeats: number): string =>
  [
    chord.segment.numeral,
    chord.segment.numeralSubscript ?? "",
    chord.segment.label,
    Math.round((chord.beat - barStart) * 1000) / 1000,
    Math.round((chord.width / 100) * barBeats * 1000) / 1000,
  ].join(":");

const barPatternSignature = (bar: ChartBar, chords: ChartChord[]): string =>
  [Math.round(bar.beats * 1000) / 1000, ...chords.map((chord) => chordSignature(chord, bar.beat, bar.beats))].join("|");

const decomposeGap = (gapStart: number, gapEnd: number): ChartRest[] => {
  const rests: ChartRest[] = [];
  let cursor = gapStart;

  while (gapEnd - cursor > MIN_REST_BEATS - EPSILON) {
    const remaining = gapEnd - cursor;
    const unit = REST_UNITS.find((beats) => beats <= remaining + EPSILON) ?? MIN_REST_BEATS;
    rests.push({ beat: cursor, beats: unit, ...restGlyphForBeats(unit) });
    cursor += unit;
  }

  return rests;
};

const computeBarRests = (bar: ChartBar, overlapping: PlacedChord[]): ChartRest[] => {
  const barStart = bar.beat;
  const barEnd = bar.beat + bar.beats;
  const covered = overlapping
    .map((chord): [number, number] => [Math.max(chord.beat, barStart), Math.min(chord.endBeat, barEnd)])
    .sort((a, b) => a[0] - b[0]);

  const rests: ChartRest[] = [];
  let cursor = barStart;
  for (const [start, end] of covered) {
    if (start - cursor > EPSILON) {
      const fullBar = Math.abs(cursor - barStart) <= EPSILON && Math.abs(start - barEnd) <= EPSILON;
      rests.push(
        ...(fullBar
          ? [
              {
                beat: barStart,
                beats: bar.beats,
                kind: "whole" as const,
                dotted: false,
              },
            ]
          : decomposeGap(cursor, start)),
      );
    }
    cursor = Math.max(cursor, end);
  }
  if (barEnd - cursor > EPSILON) {
    const fullBar = Math.abs(cursor - barStart) <= EPSILON;
    rests.push(
      ...(fullBar
        ? [
            {
              beat: barStart,
              beats: bar.beats,
              kind: "whole" as const,
              dotted: false,
            },
          ]
        : decomposeGap(cursor, barEnd)),
    );
  }

  return rests;
};

export const createBarPattern = (
  bar: ChartBar,
  placedChords: PlacedChord[],
): Omit<ChartBarPattern, "repeatOfPrevious"> => {
  const barStart = bar.beat;
  const barEnd = bar.beat + bar.beats;
  const overlapping = placedChords.filter(
    (chord) => chord.endBeat > barStart + EPSILON && chord.beat < barEnd - EPSILON,
  );
  const hasDownbeatChord = overlapping.some((chord) => Math.abs(chord.beat - barStart) <= EPSILON);
  const carriedChord = hasDownbeatChord ? undefined : overlapping.filter((chord) => chord.beat < barStart).at(-1);
  const barChords = [
    ...(carriedChord ? [{ ...carriedChord, beat: barStart, tiedFromPrevious: true }] : []),
    ...overlapping
      .filter((chord) => chord.beat >= barStart - EPSILON)
      .map((chord) => ({ ...chord, tiedFromPrevious: false })),
  ].sort((a, b) => a.beat - b.beat || a.index - b.index);

  const equalShare = barChords.length > 0 ? bar.beats / barChords.length : bar.beats;

  const chartChords = barChords.map((chord) => {
    const effective = Math.min(chord.endBeat, barEnd) - Math.max(chord.beat, barStart);
    return {
      beat: chord.beat,
      dotted: effective > equalShare + EPSILON,
      staccato: effective < equalShare - EPSILON,
      index: chord.index,
      segment: chord.segment,
      tiedFromPrevious: chord.tiedFromPrevious,
      width: bar.beats > EPSILON ? (effective / bar.beats) * 100 : 0,
    };
  });

  return {
    bar,
    chords: chartChords,
    rests: computeBarRests(bar, overlapping),
    signature: barPatternSignature(bar, chartChords),
  };
};
