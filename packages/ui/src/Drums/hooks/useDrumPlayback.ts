import { useCallback, useEffect, useRef, useState } from "react";
import { PULSE_START_GRACE_MS } from "../CONSTANTS.ts";
import { resolvePlaybackBpm } from "../utils/index.ts";
import { buildPagePlayback } from "../utils/index.ts";
import type { PlaybackPulseContext, UseDrumPlaybackParams } from "../types.ts";
import { useDrumMuteSync } from "./useDrumMuteSync.ts";

export const useDrumPlayback = ({
  activeRows,
  createPlayer,
  clearMuteVisualApplyTimer,
  clearPlaybackPulses,
  drumPlayerRef,
  getMutedRowKeysForPage,
  isRowMuted,
  loopPlaybackRef,
  mutedRowsByPage,
  onPlay,
  pageIndex,
  pages,
  playback,
  setVisuallyMutedRowsByPage,
  startPlaybackPulses,
}: UseDrumPlaybackParams) => {
  const [loopPlayback, setLoopPlayback] = useState(true);
  const [isPlayingPattern, setIsPlayingPattern] = useState(false);
  const [isPlaybackLoading, setIsPlaybackLoading] = useState(false);
  const playbackRequestRef = useRef(0);
  const playbackPulseContextRef = useRef<PlaybackPulseContext | null>(null);

  const clearPlaybackPulseContext = useCallback(() => {
    playbackPulseContextRef.current = null;
  }, []);

  const stopPlayback = useCallback(() => {
    playbackRequestRef.current += 1;
    drumPlayerRef.current?.stop();
    setIsPlayingPattern(false);
    setIsPlaybackLoading(false);
    clearPlaybackPulseContext();
    clearPlaybackPulses();
  }, [clearPlaybackPulseContext, clearPlaybackPulses, drumPlayerRef]);

  const playActivePage = useCallback(() => {
    if (!playback || isPlaybackLoading) return;

    const player = drumPlayerRef.current;
    if (!player) return;

    onPlay?.(stopPlayback);
    const playbackBpm = resolvePlaybackBpm(pages, pageIndex);
    const { hits, duration } = buildPagePlayback(
      pages[pageIndex],
      activeRows,
      pageIndex,
      playbackBpm,
      isRowMuted,
      player.canPlay,
    );
    const request = playbackRequestRef.current + 1;
    playbackRequestRef.current = request;
    setIsPlaybackLoading(true);
    setVisuallyMutedRowsByPage(mutedRowsByPage);
    clearPlaybackPulseContext();
    clearPlaybackPulses();

    const loop = loopPlaybackRef.current;
    player.setMutedRows(getMutedRowKeysForPage(pageIndex));
    void (async () => {
      try {
        await player.load();
        if (playbackRequestRef.current !== request) return;
        const mutedRowKeys = getMutedRowKeysForPage(pageIndex);
        player.setMutedRows(mutedRowKeys);
        const { performanceTime } = await player.play(
          hits.filter((hit) => hit.audible),
          duration,
          { loop, mutedRowKeys },
        );
        if (playbackRequestRef.current !== request) return;
        setIsPlaybackLoading(false);
        setIsPlayingPattern(true);
        const pulseContext = {
          hits,
          duration,
          performanceTime: performanceTime - PULSE_START_GRACE_MS,
          loop,
        };
        playbackPulseContextRef.current = pulseContext;
        startPlaybackPulses(pulseContext.hits, pulseContext.duration, pulseContext.performanceTime, pulseContext.loop);
      } catch {
        if (playbackRequestRef.current === request) {
          setIsPlaybackLoading(false);
          clearPlaybackPulseContext();
          clearPlaybackPulses();
          setIsPlayingPattern(false);
        }
      }
    })();
  }, [
    activeRows,
    clearPlaybackPulseContext,
    clearPlaybackPulses,
    drumPlayerRef,
    getMutedRowKeysForPage,
    isPlaybackLoading,
    isRowMuted,
    loopPlaybackRef,
    mutedRowsByPage,
    onPlay,
    pageIndex,
    pages,
    playback,
    setVisuallyMutedRowsByPage,
    startPlaybackPulses,
    stopPlayback,
  ]);

  useEffect(() => {
    loopPlaybackRef.current = loopPlayback;
    if (!loopPlayback) {
      stopPlayback();
    }
  }, [loopPlayback, loopPlaybackRef, stopPlayback]);

  useDrumMuteSync({
    clearMuteVisualApplyTimer,
    drumPlayerRef,
    getMutedRowKeysForPage,
    isPlayingPattern,
    loopPlaybackRef,
    mutedRowsByPage,
    pageIndex,
    setVisuallyMutedRowsByPage,
  });

  useEffect(() => {
    if (!createPlayer) return;
    const player = createPlayer();
    player.setOnIdle(() => {
      clearPlaybackPulseContext();
      clearPlaybackPulses();
      setIsPlayingPattern(false);
      setIsPlaybackLoading(false);
    });
    drumPlayerRef.current = player;
    return () => {
      player.stop();
      player.setOnIdle(null);
      player.setHitFilter(null);
      clearMuteVisualApplyTimer();
      clearPlaybackPulseContext();
      clearPlaybackPulses();
      drumPlayerRef.current = null;
    };
  }, [createPlayer, clearMuteVisualApplyTimer, clearPlaybackPulseContext, clearPlaybackPulses, drumPlayerRef]);

  useEffect(() => {
    playbackRequestRef.current += 1;
    drumPlayerRef.current?.stop();
    setIsPlayingPattern(false);
    setIsPlaybackLoading(false);
    clearPlaybackPulseContext();
    clearPlaybackPulses();
  }, [clearPlaybackPulseContext, clearPlaybackPulses, drumPlayerRef, pageIndex]);

  const restartPlaybackPulses = useCallback(() => {
    if (!isPlayingPattern) return;
    const pulseContext = playbackPulseContextRef.current;
    if (!pulseContext) return;
    startPlaybackPulses(pulseContext.hits, pulseContext.duration, pulseContext.performanceTime, pulseContext.loop);
  }, [isPlayingPattern, startPlaybackPulses]);

  return {
    drumPlayerRef,
    isPlaybackLoading,
    isPlayingPattern,
    loopPlayback,
    loopPlaybackRef,
    playActivePage,
    restartPlaybackPulses,
    setLoopPlayback,
    stopPlayback,
  };
};
