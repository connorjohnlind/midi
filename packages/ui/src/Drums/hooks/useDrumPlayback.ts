import { useCallback, useEffect, useRef, useState } from "react";
import { resolvePlaybackBpm } from "../utils/index.ts";
import { buildPagePlayback } from "../utils/index.ts";
import type { UseDrumPlaybackParams } from "../types.ts";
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
  mutePlaybackPulses,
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

  const stopPlayback = useCallback(() => {
    playbackRequestRef.current += 1;
    drumPlayerRef.current?.stop();
    setIsPlayingPattern(false);
    setIsPlaybackLoading(false);
    clearPlaybackPulses();
  }, [clearPlaybackPulses, drumPlayerRef]);

  const playActivePage = useCallback(() => {
    if (!playback || isPlaybackLoading) return;

    const player = drumPlayerRef.current;
    if (!player) return;

    onPlay?.(stopPlayback);
    const request = playbackRequestRef.current + 1;
    playbackRequestRef.current = request;
    setIsPlaybackLoading(true);
    setVisuallyMutedRowsByPage(mutedRowsByPage);
    clearPlaybackPulses();

    const loop = loopPlaybackRef.current;
    player.setMutedRows(getMutedRowKeysForPage(pageIndex));
    void (async () => {
      try {
        await player.load();
        if (playbackRequestRef.current !== request) return;
        const playbackBpm = resolvePlaybackBpm(pages, pageIndex);
        const { hits, duration } = buildPagePlayback(
          pages[pageIndex],
          activeRows,
          pageIndex,
          playbackBpm,
          isRowMuted,
          player.canPlay,
        );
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
        startPlaybackPulses({
          hits,
          duration,
          performanceTime,
          loop,
          mutedRowKeys,
          getStartTime: player.getStartTime,
        });
      } catch {
        if (playbackRequestRef.current === request) {
          setIsPlaybackLoading(false);
          clearPlaybackPulses();
          setIsPlayingPattern(false);
        }
      }
    })();
  }, [
    activeRows,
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
    mutePlaybackPulses,
    pageIndex,
    setVisuallyMutedRowsByPage,
  });

  useEffect(() => {
    if (!createPlayer) return;
    const player = createPlayer();
    player.setOnIdle(() => {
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
      clearPlaybackPulses();
      drumPlayerRef.current = null;
    };
  }, [createPlayer, clearMuteVisualApplyTimer, clearPlaybackPulses, drumPlayerRef]);

  useEffect(() => {
    playbackRequestRef.current += 1;
    drumPlayerRef.current?.stop();
    setIsPlayingPattern(false);
    setIsPlaybackLoading(false);
    clearPlaybackPulses();
  }, [clearPlaybackPulses, drumPlayerRef, pageIndex]);

  return {
    drumPlayerRef,
    isPlaybackLoading,
    isPlayingPattern,
    loopPlayback,
    loopPlaybackRef,
    playActivePage,
    setLoopPlayback,
    stopPlayback,
  };
};
