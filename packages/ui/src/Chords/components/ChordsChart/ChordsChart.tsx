import { useMemo } from "react";
import type { ChordsChartProps } from "../../types.ts";
import { styles } from "../../styles/Chords.styles.ts";
import { RestGlyph, TieArc } from "./components/index.ts";
import {
  createBarPattern,
  createChartBars,
  createChartRows,
  createRowGridBeats,
  EPSILON,
  resolveSegmentBeat,
  splitNumeral,
} from "./utils/index.ts";
import { ChordCell } from "../../../ChordCell/index.ts";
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
  const isNarrow = useIsNarrow();

  const { chordRows, rowBeatFrame } = useMemo(() => {
    const bars = createChartBars(chords, chords.duration);
    const placedChordStarts = chords.segments
      .map((segment, index) => ({
        beat: resolveSegmentBeat(segment, bars),
        index,
        segment,
      }))
      .sort((a, b) => a.beat - b.beat || a.index - b.index);
    const finalBeat = Math.max(...bars.map((bar) => bar.beat + bar.beats), 1);
    const placedChords = placedChordStarts.map((chord, index) => {
      const beatDuration =
        chord.segment.beatDuration ?? Math.max(EPSILON, (placedChordStarts[index + 1]?.beat ?? finalBeat) - chord.beat);

      return {
        ...chord,
        endBeat: chord.beat + Math.max(beatDuration, EPSILON),
      };
    });

    let previousSignature = "";
    const patterns = bars.map((bar) => {
      const pattern = createBarPattern(bar, placedChords);
      const repeatOfPrevious = pattern.chords.length > 0 && pattern.signature === previousSignature;
      previousSignature = pattern.signature;
      return { ...pattern, repeatOfPrevious };
    });
    const chordRows = createChartRows(patterns, isNarrow);
    // Size the grid frame to the widest row's total beats (not the bars of a row *
    // widest bar). This makes the longest row stretch to the full available width —
    // aligning the chord chart with the full-width waveform above it — while a beat
    // stays the same fraction across rows, so bars still line up between rows.
    const rowBeatFrame = Math.max(...chordRows.map((row) => row.reduce((sum, { bar }) => sum + bar.beats, 0)), 1);

    return { chordRows, rowBeatFrame };
  }, [isNarrow, chords]);

  return (
    <div role="radiogroup" aria-label={ariaLabel} style={styles.root}>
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
          {rowBars.map(({ bar, chords: barChords, rests, repeatOfPrevious }, barIndex) => {
            const [repeated] = barChords;
            // The playhead is within this bar's own time window. A chord index can
            // appear in more than one bar (a chord tied across a bar line is drawn
            // again in the next bar, and a "%" repeat reuses the prior chord), so the
            // highlight must be scoped to the bar under the playhead rather than the
            // segment's full, multi-bar duration.
            const inActiveBar = activeTime >= bar.time - EPSILON && activeTime < bar.time + bar.duration - EPSILON;
            const items = [
              ...barChords.map((chord) => ({ ...chord, type: "chord" as const })),
              ...rests.map((rest) => ({ ...rest, type: "rest" as const })),
            ].sort((a, b) => a.beat - b.beat);

            return (
              <div key={bar.index} style={styles.bar(barIndex === rowBars.length - 1)}>
                {repeatOfPrevious && repeated ? (
                  <ChordCell
                    role="radio"
                    aria-pressed={undefined}
                    aria-checked={inActiveBar}
                    aria-label={`Repeat ${repeated.segment.numeral} bar`}
                    title={`Repeat ${repeated.segment.numeral}`}
                    name="%"
                    isSelected={inActiveBar}
                    accentColor={accentColor}
                    style={styles.item(bar.beats)}
                    onClick={() => onValueChange(String(repeated.index), bar.time)}
                  />
                ) : (
                  items.map((item, itemIndex) => {
                    const style = { ...styles.item(item.beats), ...(itemIndex > 0 && styles.midBar) };
                    if (item.type === "rest") {
                      const start = bar.time + ((item.beat - bar.beat) / bar.beats) * bar.duration;
                      const end = start + (item.beats / bar.beats) * bar.duration;
                      const isActive = allowSelection && activeTime >= start && activeTime < end;
                      return (
                        <span
                          key={`rest-${item.beat}`}
                          role="img"
                          aria-label={`${item.dotted ? "dotted " : ""}${item.kind} rest`}
                          style={{ ...styles.rest(isActive, accentColor), ...style }}
                        >
                          <RestGlyph kind={item.kind} dotted={item.dotted} />
                        </span>
                      );
                    }

                    const { index, segment, tiedFromPrevious } = item;
                    // While playing, only light the occurrence in the bar under the
                    // playhead; with no playhead (manual selection, source mode) fall
                    // back to index matching.
                    const isActive = String(index) === value && (activeTime <= 0 || inActiveBar);
                    const { name, detail } = splitNumeral(segment);
                    return (
                      <ChordCell
                        key={index}
                        role="radio"
                        aria-pressed={undefined}
                        aria-checked={isActive}
                        aria-label={`Play ${segment.numeral} chord${tiedFromPrevious ? ", tied" : ""}`}
                        title={segment.numeral}
                        name={
                          <>
                            {tiedFromPrevious && <TieArc />}
                            {name}
                          </>
                        }
                        detail={detail}
                        isSelected={isActive}
                        accentColor={accentColor}
                        style={style}
                        // A carried portion is drawn at its bar's downbeat, so
                        // clicking it should start the playhead there rather than
                        // at the chord's original strike in the previous bar.
                        onClick={() => onValueChange(String(index), tiedFromPrevious ? bar.time : undefined)}
                      />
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
