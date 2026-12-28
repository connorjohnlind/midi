import { useCallback, useRef, useState } from "react";
import { isMissingRow } from "../utils/index.ts";
import type { DrumRow } from "../types.ts";

type MutedRowsByPage = Record<number, Record<string, true>>;

export const useDrumMute = () => {
  const [mutedRowsByPage, setMutedRowsByPageState] = useState<MutedRowsByPage>({});
  const mutedRowsByPageRef = useRef<MutedRowsByPage>({});
  const [visuallyMutedRowsByPage, setVisuallyMutedRowsByPage] = useState<MutedRowsByPage>({});
  const [masterMuteHovered, setMasterMuteHovered] = useState(false);
  const muteVisualApplyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearMuteVisualApplyTimer = useCallback(() => {
    if (muteVisualApplyTimerRef.current == null) return;
    clearTimeout(muteVisualApplyTimerRef.current);
    muteVisualApplyTimerRef.current = null;
  }, []);

  const setMutedRowsByPage = useCallback((updater: (prev: MutedRowsByPage) => MutedRowsByPage) => {
    const next = updater(mutedRowsByPageRef.current);
    mutedRowsByPageRef.current = next;
    setMutedRowsByPageState(next);
  }, []);

  const getMutedRowKeysForPage = useCallback(
    (targetPage: number, rowsByPage = mutedRowsByPageRef.current): string[] =>
      Object.keys(rowsByPage[targetPage] ?? {}),
    [],
  );

  const isRowMuted = useCallback(
    (targetPage: number, rowKey: string): boolean => !!mutedRowsByPageRef.current[targetPage]?.[rowKey],
    [],
  );

  const isRowVisuallyMuted = useCallback(
    (targetPage: number, rowKey: string): boolean => !!visuallyMutedRowsByPage[targetPage]?.[rowKey],
    [visuallyMutedRowsByPage],
  );

  const isRowMutePending = useCallback(
    (targetPage: number, rowKey: string): boolean =>
      isRowMuted(targetPage, rowKey) !== isRowVisuallyMuted(targetPage, rowKey),
    [isRowMuted, isRowVisuallyMuted],
  );

  const hasPendingMuteRows = useCallback(
    (targetPage: number, rows: DrumRow[]): boolean =>
      rows.some((row) => !isMissingRow(row) && isRowMutePending(targetPage, row.rowKey)),
    [isRowMutePending],
  );

  const toggleRowMute = (targetPage: number, rowKey: string) => {
    setMutedRowsByPage((prev) => {
      const pageMuted = { ...(prev[targetPage] ?? {}) };
      if (pageMuted[rowKey]) {
        delete pageMuted[rowKey];
      } else {
        pageMuted[rowKey] = true;
      }
      return {
        ...prev,
        [targetPage]: pageMuted,
      };
    });
  };

  const toggleAllRowsMuted = (targetPage: number, rows: DrumRow[]) => {
    const mutableRows = rows.filter((row) => !isMissingRow(row));
    if (mutableRows.length === 0) return;

    setMutedRowsByPage((prev) => {
      const pageMuted = { ...(prev[targetPage] ?? {}) };
      const allMuted = mutableRows.every((row) => pageMuted[row.rowKey]);

      mutableRows.forEach((row) => {
        if (allMuted) {
          delete pageMuted[row.rowKey];
        } else {
          pageMuted[row.rowKey] = true;
        }
      });

      return {
        ...prev,
        [targetPage]: pageMuted,
      };
    });
  };

  return {
    clearMuteVisualApplyTimer,
    getMutedRowKeysForPage,
    hasPendingMuteRows,
    isRowMuted,
    isRowMutePending,
    isRowVisuallyMuted,
    masterMuteHovered,
    mutedRowsByPage,
    setMasterMuteHovered,
    setVisuallyMutedRowsByPage,
    toggleAllRowsMuted,
    toggleRowMute,
  };
};
