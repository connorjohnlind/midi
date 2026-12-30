import { useCallback, useLayoutEffect, useRef } from "react";
import { DrumsView } from "./components/index.ts";
import {
  useDrumKeyboard,
  useDrumLayout,
  useDrumMute,
  useDrumPageStatus,
  useDrumPagination,
  useDrumPlayback,
  useDrumPulseAnimation,
  useDrumReveal,
} from "./hooks/index.ts";
import type { DrumPlayer, DrumsProps } from "./types.ts";

export const Drums = ({
  pages,
  accentColor,
  reveal,
  expanded = false,
  playback: canPlayBack = true,
  createPlayer,
  onPlay,
}: DrumsProps) => {
  const playback = canPlayBack && !!createPlayer;
  const rootRef = useRef<HTMLDivElement>(null!);
  const drumPlayerRef = useRef<DrumPlayer | null>(null);
  const loopPlaybackRef = useRef(true);
  const mutePendingAnimationNameRef = useRef(`drums-mute-pending-${Math.random().toString(36).slice(2)}`);
  const { activeBtnRef, changePage, pageIndex, paginationStripRef } = useDrumPagination(pages.length, pages.length > 1);

  const {
    activeRows,
    expandedRows,
    hasMicrotiming,
    hasPageHeader,
    hasPagination,
    orderedPageRows,
    pageDividerSteps,
    pageLabels,
    referenceTotalSteps,
    setExpandedRows,
    showHeaderControls,
    showLayoutToggle,
    stackedRows,
  } = useDrumLayout(pages, pageIndex, expanded, playback, reveal);

  const { hideAllRows, hoveredHiddenRow, isRowHidden, isRowRevealing, revealAllRows, revealRow, setHoveredHiddenRow } =
    useDrumReveal(reveal);

  const {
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
  } = useDrumMute();

  const { clearPlaybackPulses, mutePlaybackPulses, registerStepBorder, startPlaybackPulses } = useDrumPulseAnimation();

  const { isPlaybackLoading, isPlayingPattern, loopPlayback, playActivePage, setLoopPlayback, stopPlayback } =
    useDrumPlayback({
      activeRows,
      createPlayer,
      onPlay,
      clearMuteVisualApplyTimer,
      clearPlaybackPulses,
      drumPlayerRef,
      getMutedRowKeysForPage,
      isRowMuted,
      loopPlaybackRef,
      mutedRowsByPage,
      mutePlaybackPulses,
      pageIndex,
      pages,
      playback,
      setVisuallyMutedRowsByPage,
      startPlaybackPulses,
    });

  const { allRowsMutedOnPage, hasHiddenRowsOnPage, hasMutableRowsOnPage } = useDrumPageStatus(
    activeRows,
    pageIndex,
    reveal,
    isRowHidden,
    isRowMuted,
  );

  const toggleRevealForPage = useCallback(() => {
    hasHiddenRowsOnPage ? revealAllRows(pageIndex, activeRows) : hideAllRows(pageIndex);
  }, [activeRows, hasHiddenRowsOnPage, hideAllRows, pageIndex, revealAllRows]);

  const { handleKeyDown, togglePlaybackForPage } = useDrumKeyboard({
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
  });

  useLayoutEffect(() => {
    if (isPlaybackLoading) {
      rootRef.current?.focus();
    }
  }, [isPlaybackLoading]);

  return (
    <DrumsView
      accentColor={accentColor}
      activeBtnRef={activeBtnRef}
      activeRows={activeRows}
      allRowsMutedOnPage={allRowsMutedOnPage}
      changePage={changePage}
      expandedRows={expandedRows}
      handleKeyDown={handleKeyDown}
      hasHiddenRowsOnPage={hasHiddenRowsOnPage}
      hasMicrotiming={hasMicrotiming}
      hasMutableRowsOnPage={hasMutableRowsOnPage}
      hasPageHeader={hasPageHeader}
      hasPagination={hasPagination}
      hasPendingMuteRows={hasPendingMuteRows}
      hoveredHiddenRow={hoveredHiddenRow}
      isPlaybackLoading={isPlaybackLoading}
      isPlayingPattern={isPlayingPattern}
      isRowHidden={isRowHidden}
      isRowRevealing={isRowRevealing}
      isRowMutePending={isRowMutePending}
      isRowMuted={isRowMuted}
      isRowVisuallyMuted={isRowVisuallyMuted}
      loopPlayback={loopPlayback}
      masterMuteHovered={masterMuteHovered}
      mutePendingAnimationName={mutePendingAnimationNameRef.current}
      onPlayToggle={togglePlaybackForPage}
      onRevealToggle={toggleRevealForPage}
      orderedPageRows={orderedPageRows}
      pageDividerSteps={pageDividerSteps}
      pageIndex={pageIndex}
      pageLabels={pageLabels}
      pages={pages}
      paginationStripRef={paginationStripRef}
      playback={playback}
      referenceTotalSteps={referenceTotalSteps}
      registerStepBorder={registerStepBorder}
      reveal={reveal}
      revealRow={revealRow}
      rootRef={rootRef}
      setExpandedRows={setExpandedRows}
      setHoveredHiddenRow={setHoveredHiddenRow}
      setLoopPlayback={setLoopPlayback}
      setMasterMuteHovered={setMasterMuteHovered}
      showHeaderControls={showHeaderControls}
      showLayoutToggle={showLayoutToggle}
      stackedRows={stackedRows}
      toggleAllRowsMuted={toggleAllRowsMuted}
      toggleRowMute={toggleRowMute}
    />
  );
};

Drums.displayName = "Drums";
