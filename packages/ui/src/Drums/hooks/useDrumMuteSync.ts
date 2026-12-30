import { useEffect, type MutableRefObject } from "react";
import type { DrumPlayer } from "../types.ts";

type UseDrumMuteSyncParams = {
  clearMuteVisualApplyTimer: () => void;
  drumPlayerRef: MutableRefObject<DrumPlayer | null>;
  getMutedRowKeysForPage: (targetPage: number, rowsByPage?: Record<number, Record<string, true>>) => string[];
  isPlayingPattern: boolean;
  loopPlaybackRef: MutableRefObject<boolean>;
  mutedRowsByPage: Record<number, Record<string, true>>;
  mutePlaybackPulses: (mutedRowKeys: readonly string[], applyTime: number) => void;
  pageIndex: number;
  setVisuallyMutedRowsByPage: (rowsByPage: Record<number, Record<string, true>>) => void;
};

export const useDrumMuteSync = ({
  clearMuteVisualApplyTimer,
  drumPlayerRef,
  getMutedRowKeysForPage,
  isPlayingPattern,
  loopPlaybackRef,
  mutedRowsByPage,
  mutePlaybackPulses,
  pageIndex,
  setVisuallyMutedRowsByPage,
}: UseDrumMuteSyncParams) => {
  useEffect(() => {
    clearMuteVisualApplyTimer();

    if (!isPlayingPattern) {
      drumPlayerRef.current?.setMutedRows(getMutedRowKeysForPage(pageIndex, mutedRowsByPage));
      setVisuallyMutedRowsByPage(mutedRowsByPage);
      return;
    }

    const player = drumPlayerRef.current;
    if (!player) return;

    const mutedRowKeys = getMutedRowKeysForPage(pageIndex, mutedRowsByPage);
    const { performanceTime } = player.setMutedRows(mutedRowKeys, { alignToNextCycle: loopPlaybackRef.current });
    mutePlaybackPulses(mutedRowKeys, performanceTime);
    const applyDelay = Math.max(0, performanceTime - performance.now());
    const timer = setTimeout(() => {
      setVisuallyMutedRowsByPage(mutedRowsByPage);
    }, applyDelay);

    return () => clearTimeout(timer);
  }, [
    clearMuteVisualApplyTimer,
    drumPlayerRef,
    getMutedRowKeysForPage,
    isPlayingPattern,
    loopPlaybackRef,
    mutedRowsByPage,
    mutePlaybackPulses,
    pageIndex,
    setVisuallyMutedRowsByPage,
  ]);
};
