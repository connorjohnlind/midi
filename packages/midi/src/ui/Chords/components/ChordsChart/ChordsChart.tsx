import { useMemo, useState } from "react";
import type { ChordsChartProps } from "../../types.ts";
import { styles } from "../../styles/Chords.styles.ts";
import { RestGlyph, TieArc } from "./components/index.ts";
import {
  createBarPattern,
  createChartRows,
  createRowGridBeats,
  getNarrowBarsPerRow,
  MAX_BARS_PER_ROW,
  EPSILON,
  resolveSegmentBeat,
} from "./utils/index.ts";
import { createChordLabel } from "./utils/index.ts";
import { hoverProps } from "../../../utils/hover.ts";
import { useIsNarrow } from "../../../hooks/index.ts";

export const ChordsChart = ({
  chords,
  activeTime,
  allowSelection,
  value,
  onValueChange,
  accentColor,
  ariaLabel,
}: ChordsChartProps) => {
  const [hoveredValue, setHoveredValue] = useState<string | null>(null);

  const isNarrow = useIsNarrow();
  const barsPerRow = isNarrow ? getNarrowBarsPerRow(chords) : MAX_BARS_PER_ROW;

  const { chordRows, rowBeatFrame } = useMemo(() => {
    const rows = createChartRows(chords, chords.duration, barsPerRow);
    const bars = rows.flat();
    const playableBars = bars.filter((bar) => bar.duration > EPSILON);
    // Size the grid frame to the widest row's total beats (not MAX_BARS_PER_ROW *
    // widest bar). This makes the longest row stretch to the full available width —
    // aligning the chord chart with the full-width waveform above it — while a beat
    // stays the same fraction across rows, so bars still line up between rows.
    const rowBeatFrame = Math.max(...rows.map((row) => row.reduce((sum, bar) => sum + bar.beats, 0)), 1);

    const placedChordStarts = chords.segments
      .map((segment, index) => ({
        beat: resolveSegmentBeat(segment, playableBars),
        index,
        segment,
      }))
      .sort((a, b) => a.beat - b.beat || a.index - b.index);
    const finalBeat = Math.max(...playableBars.map((bar) => bar.beat + bar.beats), 1);
    const placedChords = placedChordStarts.map((chord, index) => {
      const beatDuration =
        chord.segment.beatDuration ?? Math.max(EPSILON, (placedChordStarts[index + 1]?.beat ?? finalBeat) - chord.beat);

      return {
        ...chord,
        endBeat: chord.beat + Math.max(beatDuration, EPSILON),
      };
    });

    let previousSignature = "";
    // Index of the first chord in the most recent real (non-repeat) bar, so a "%"
    // can point hover/highlight at the actual chord it repeats — including a chain
    // of consecutive "%" bars, which all resolve back to the same origin.
    let repeatOriginIndex = -1;
    const chordRows = rows.map((row) =>
      row.map((bar) => {
        if (bar.duration <= EPSILON) {
          return {
            bar,
            chords: [],
            rests: [],
            repeatOfPrevious: false,
            repeatOriginIndex: -1,
            signature: "",
          };
        }

        const pattern = createBarPattern(bar, placedChords);
        const repeatOfPrevious = pattern.chords.length > 0 && pattern.signature === previousSignature;
        previousSignature = pattern.signature;
        if (!repeatOfPrevious) {
          repeatOriginIndex = pattern.chords[0]?.index ?? -1;
        }

        return { ...pattern, repeatOfPrevious, repeatOriginIndex };
      }),
    );

    return { chordRows, rowBeatFrame };
  }, [barsPerRow, chords]);

  return (
    <div role="radiogroup" aria-label={ariaLabel} style={styles.root(isNarrow)}>
      {chords.feel?.swing && <div style={styles.feel}>Swing</div>}
      {chordRows.map((rowBars, rowIndex) => (
        <div
          key={rowIndex}
          style={styles.row(
            createRowGridBeats(
              rowBars.map(({ bar }) => bar),
              rowBeatFrame,
            ),
          )}
        >
          {rowBars.map(({ bar, chords: barChords, rests: barRests, repeatOfPrevious, repeatOriginIndex }, barIndex) => {
            const empty = bar.duration <= EPSILON;
            const repeatChord = barChords[0];
            const repeatValue = repeatChord === undefined ? "" : String(repeatChord.index);
            // Hover/highlight a "%" off the chord it repeats so it behaves like a
            // tied extension, which shares its origin chord's index.
            const repeatOriginValue = String(repeatOriginIndex);
            const repeatHovered = hoveredValue === repeatOriginValue;
            // The playhead is within this bar's own time window. A chord index can
            // appear in more than one bar (a chord tied across a bar line is drawn
            // again in the next bar, and a "%" repeat reuses the prior chord), so the
            // highlight must be scoped to the bar under the playhead rather than the
            // segment's full, multi-bar duration.
            const inActiveBar = activeTime >= bar.time - EPSILON && activeTime < bar.time + bar.duration - EPSILON;
            const items = [
              ...barChords.map((chord) => ({
                beat: chord.beat,
                node: chord,
                type: "chord" as const,
              })),
              ...barRests.map((rest) => ({
                beat: rest.beat,
                node: rest,
                type: "rest" as const,
              })),
            ].sort((a, b) => a.beat - b.beat);

            return (
              <div key={`${rowIndex}-${barIndex}-${bar.index}`} style={styles.bar(empty)}>
                {!empty && <span aria-hidden="true" style={styles.barLine(0)} />}
                {!empty && barIndex === rowBars.length - 1 && <span aria-hidden="true" style={styles.barLine(100)} />}
                {repeatOfPrevious && repeatChord ? (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={inActiveBar}
                    aria-label={`Repeat ${repeatChord.segment.numeral} bar`}
                    title={`Repeat ${repeatChord.segment.numeral}`}
                    onClick={() => onValueChange(repeatValue, bar.time)}
                    {...hoverProps((hovered) => setHoveredValue(hovered ? repeatOriginValue : null))}
                    style={styles.repeat(inActiveBar, repeatHovered, isNarrow, accentColor)}
                  >
                    %
                  </button>
                ) : (
                  items.map((item) => {
                    if (item.type === "rest") {
                      const rest = item.node;
                      const restTime = bar.time + ((rest.beat - bar.beat) / bar.beats) * bar.duration;
                      const restDuration = (rest.beats / bar.beats) * bar.duration;
                      const restActive =
                        allowSelection && activeTime >= restTime && activeTime < restTime + restDuration;

                      return (
                        <span
                          key={`rest-${rest.beat}`}
                          aria-label={`${rest.dotted ? "dotted " : ""}${rest.kind} rest`}
                          style={styles.rest(restActive, accentColor)}
                        >
                          <RestGlyph kind={rest.kind} dotted={rest.dotted} />
                        </span>
                      );
                    }

                    const { dotted, index, segment, staccato, tiedFromPrevious } = item.node;
                    const optionValue = String(index);
                    // While playing, only light the occurrence in the bar under the
                    // playhead; with no playhead (manual selection, source mode) fall
                    // back to index matching.
                    const active = optionValue === value && (activeTime <= 0 || inActiveBar);

                    return (
                      <button
                        key={optionValue}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        aria-label={`Play ${segment.numeral} chord${tiedFromPrevious ? ", tied" : ""}`}
                        title={segment.numeral}
                        onClick={() =>
                          onValueChange(
                            optionValue,
                            // A carried portion is drawn at its bar's downbeat, so
                            // clicking it should start the playhead there rather than
                            // at the chord's original strike in the previous bar.
                            tiedFromPrevious ? bar.time : undefined,
                          )
                        }
                        {...hoverProps((hovered) => setHoveredValue(hovered ? optionValue : null))}
                        style={styles.chord(active, hoveredValue === optionValue, isNarrow, accentColor)}
                      >
                        {staccato && <span aria-hidden="true" style={styles.staccato(isNarrow)} />}
                        {tiedFromPrevious && <TieArc />}
                        <span style={styles.label}>{createChordLabel(segment, styles.subscript)}</span>
                        {dotted && <span aria-hidden="true" style={styles.dot} />}
                      </button>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

ChordsChart.displayName = "ChordsChart";
