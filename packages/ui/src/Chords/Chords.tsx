import { useEffect, useState } from "react";
import type { ChordsProps } from "./types.ts";
import { ChordsChart } from "./components/index.ts";
import { resolveActiveChordIndex, ZERO_TIME_SELECTION_EPSILON } from "./utils/index.ts";

export const Chords = ({ accentColor, ariaLabel = "Chords", chords, playback, returnToStartActive }: ChordsProps) => {
  const [allowZeroSelection, setAllowZeroSelection] = useState(false);
  const { activePlaying, activeTime } = playback;

  useEffect(() => {
    if (activeTime > 0 && !allowZeroSelection) setAllowZeroSelection(true);
  }, [activeTime, allowZeroSelection]);

  // Returning the playhead to the very start (e.g. restart) clears the
  // zero-time selection so nothing is highlighted at time 0. Explicit chord
  // selections seek to ZERO_TIME_SELECTION_EPSILON instead, so they survive.
  useEffect(() => {
    if (activeTime <= 0) setAllowZeroSelection(false);
  }, [activeTime]);

  useEffect(() => {
    if (!returnToStartActive) return;
    setAllowZeroSelection(false);
  }, [returnToStartActive]);

  const activeIndex = resolveActiveChordIndex(chords, activeTime, allowZeroSelection);

  const handleValueChange = (value: string, seekTimeOverride?: number) => {
    if (!chords) return;
    const segment = chords.segments[Number(value)];
    if (!segment) return;
    const targetTime = seekTimeOverride ?? segment.time;
    const seekTime = targetTime === 0 ? ZERO_TIME_SELECTION_EPSILON : targetTime;
    if (targetTime === 0) setAllowZeroSelection(true);
    chords.onSeek(seekTime);
    chords.onSelectChord?.({
      index: Number(value),
      segment,
    });
    // Resume from the picked chord on the next play instead of jumping
    // back to the loop start.
    chords.onDisableRestartOnResume();
    // While playing, the seek restarts playback at the chord, so the
    // chord is already heard; only fire the one-shot preview when paused.
    if (!activePlaying) chords.onPlayChord(segment.notes);
  };

  if (!chords || chords.segments.length === 0) return null;
  if (chords.duration <= 0) return null;

  return (
    <ChordsChart
      chords={chords}
      activeTime={activeTime}
      allowSelection={allowZeroSelection}
      accentColor={accentColor}
      ariaLabel={ariaLabel}
      value={String(activeIndex)}
      onValueChange={handleValueChange}
    />
  );
};

Chords.displayName = "Chords";
