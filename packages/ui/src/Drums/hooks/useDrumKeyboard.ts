import { useCallback, useEffect, type RefObject } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import type { DrumRow } from "../types.ts";

type UseDrumKeyboardParams = {
  activeRows: DrumRow[];
  changePage: (next: number) => void;
  hasMutableRowsOnPage: boolean;
  hasPagination: boolean;
  isPlaybackLoading: boolean;
  isPlayingPattern: boolean;
  pageIndex: number;
  playback: boolean;
  playActivePage: () => void;
  reveal?: boolean;
  rootRef: RefObject<HTMLDivElement>;
  setLoopPlayback: (loop: boolean | ((prev: boolean) => boolean)) => void;
  stopPlayback: () => void;
  toggleAllRowsMuted: (targetPage: number, rows: DrumRow[]) => void;
  toggleRevealForPage: () => void;
};

export const useDrumKeyboard = ({
  activeRows,
  changePage,
  hasMutableRowsOnPage,
  hasPagination,
  isPlaybackLoading,
  isPlayingPattern,
  pageIndex,
  playback,
  playActivePage,
  reveal,
  rootRef,
  setLoopPlayback,
  stopPlayback,
  toggleAllRowsMuted,
  toggleRevealForPage,
}: UseDrumKeyboardParams) => {
  const togglePlaybackForPage = useCallback(() => {
    isPlayingPattern ? stopPlayback() : playActivePage();
  }, [isPlayingPattern, playActivePage, stopPlayback]);

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === "r" || event.key === "R") {
      if (!reveal) return;
      event.preventDefault();
      toggleRevealForPage();
      return;
    }

    if (event.key === "m" || event.key === "M") {
      if (!playback || !hasMutableRowsOnPage) return;
      event.preventDefault();
      toggleAllRowsMuted(pageIndex, activeRows);
      return;
    }

    if (event.key === "l" || event.key === "L") {
      if (!playback) return;
      event.preventDefault();
      setLoopPlayback((prev) => !prev);
      return;
    }

    if (!hasPagination) return;

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      changePage(pageIndex - 1);
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      changePage(pageIndex + 1);
    }
  };

  useEffect(() => {
    if (!playback) return;

    const handleDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key !== " " && event.key !== "Spacebar") return;
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (!rootRef.current?.contains(target)) return;
      const tag = target.tagName.toLowerCase();
      if (tag === "input" || tag === "textarea" || target.isContentEditable) {
        return;
      }
      event.preventDefault();
      if (isPlaybackLoading) return;
      togglePlaybackForPage();
    };

    document.addEventListener("keydown", handleDocumentKeyDown);
    return () => {
      document.removeEventListener("keydown", handleDocumentKeyDown);
    };
  }, [isPlaybackLoading, playback, rootRef, togglePlaybackForPage]);

  return {
    handleKeyDown,
    togglePlaybackForPage,
  };
};
