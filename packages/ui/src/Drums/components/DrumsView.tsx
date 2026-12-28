import { Panel } from "../../Panel/Panel.tsx";
import { getRowLines, isInteractiveKeyboardTarget } from "../utils/index.ts";
import { TEXT } from "../TEXT.ts";
import { DRUMS_LAYOUT_CSS, STEP_REVEAL_KEYFRAMES_CSS } from "../styles/styleConstants.ts";
import { styles } from "../styles/Drums.styles.ts";
import type { DrumsViewProps } from "../types.ts";
import { DrumLabelsColumn } from "./DrumLabelsColumn.tsx";
import { DrumMuteColumn } from "./DrumMuteColumn.tsx";
import { DrumsPagination } from "./DrumsPagination.tsx";
import { DrumStepsColumn } from "./DrumStepsColumn.tsx";
import { useIsNarrow } from "../../hooks/index.ts";

export const DrumsView = ({
  accentColor,
  activeBtnRef,
  activeRows,
  allRowsMutedOnPage,
  changePage,
  expandedRows,
  handleKeyDown,
  hasHiddenRowsOnPage,
  hasMicrotiming,
  hasMutableRowsOnPage,
  hasPageHeader,
  hasPagination,
  hasPendingMuteRows,
  hoveredHiddenRow,
  isPlaybackLoading,
  isPlayingPattern,
  isRowHidden,
  isRowRevealing,
  isRowMutePending,
  isRowMuted,
  isRowVisuallyMuted,
  loopPlayback,
  masterMuteHovered,
  mutePendingAnimationName,
  onPlayToggle,
  onRevealToggle,
  orderedPageRows,
  pageDividerSteps,
  pageIndex,
  pageLabels,
  pages,
  paginationStripRef,
  playback,
  referenceTotalSteps,
  registerStepBorder,
  reveal,
  revealRow,
  rootRef,
  setExpandedRows,
  setHoveredHiddenRow,
  setLoopPlayback,
  setMasterMuteHovered,
  showHeaderControls,
  showLayoutToggle,
  stackedRows,
  toggleAllRowsMuted,
  toggleRowMute,
}: DrumsViewProps) => {
  const isNarrow = useIsNarrow();
  const rowLines = isNarrow ? getRowLines(pages, pageDividerSteps) : 1;

  return (
    <Panel accentColor={accentColor} onKeyDown={handleKeyDown} ariaLabel={TEXT.DRUM_PAGES_LABEL} paddingX={18}>
      <div
        ref={rootRef}
        tabIndex={-1}
        style={styles.root}
        onPointerDownCapture={(event) => {
          if (event.target instanceof HTMLElement && !isInteractiveKeyboardTarget(event.target)) {
            rootRef.current?.focus({ preventScroll: true });
          }
        }}
        data-test="drums-root"
        data-drums-root="true"
      >
        <style>
          {`${DRUMS_LAYOUT_CSS}
${STEP_REVEAL_KEYFRAMES_CSS}
@keyframes ${mutePendingAnimationName}{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.32;transform:scale(.86)}}`}
        </style>
        <div
          style={styles.contentWrapper(isNarrow, rowLines)}
          data-drums-layout-scope="true"
          data-drums-wrapped={isNarrow}
          data-drums-microtiming={hasMicrotiming}
        >
          <div style={styles.contentRow}>
            <DrumLabelsColumn
              activeRows={activeRows}
              expandedRows={expandedRows}
              hasMicrotiming={hasMicrotiming}
              hasPageHeader={hasPageHeader}
              isRowHidden={isRowHidden}
              orderedPageRows={orderedPageRows}
              pageIndex={pageIndex}
              stackedRows={stackedRows}
            />
            <DrumStepsColumn
              accentColor={accentColor}
              activeRows={activeRows}
              allRowsMutedOnPage={allRowsMutedOnPage}
              expandedRows={expandedRows}
              hasHiddenRowsOnPage={hasHiddenRowsOnPage}
              hasMicrotiming={hasMicrotiming}
              hasMutableRowsOnPage={hasMutableRowsOnPage}
              hasPageHeader={hasPageHeader}
              hasPendingMuteRows={hasPendingMuteRows}
              hoveredHiddenRow={hoveredHiddenRow}
              isPlaybackLoading={isPlaybackLoading}
              isPlayingPattern={isPlayingPattern}
              isRowHidden={isRowHidden}
              isRowRevealing={isRowRevealing}
              isRowVisuallyMuted={isRowVisuallyMuted}
              loopPlayback={loopPlayback}
              mutePendingAnimationName={mutePendingAnimationName}
              onPlayToggle={onPlayToggle}
              onRevealToggle={onRevealToggle}
              orderedPageRows={orderedPageRows}
              pageDividerSteps={pageDividerSteps}
              pageIndex={pageIndex}
              pages={pages}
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
            />
            <DrumMuteColumn
              accentColor={accentColor}
              activeRows={activeRows}
              expandedRows={expandedRows}
              hasMicrotiming={hasMicrotiming}
              hasPageHeader={hasPageHeader}
              isRowMutePending={isRowMutePending}
              isRowMuted={isRowMuted}
              masterMuteHovered={masterMuteHovered}
              mutePendingAnimationName={mutePendingAnimationName}
              orderedPageRows={orderedPageRows}
              pageIndex={pageIndex}
              stackedRows={stackedRows}
              toggleRowMute={toggleRowMute}
            />
          </div>
          {hasPagination && (
            <DrumsPagination
              accentColor={accentColor}
              activeBtnRef={activeBtnRef}
              changePage={changePage}
              pageIndex={pageIndex}
              pageLabels={pageLabels}
              paginationStripRef={paginationStripRef}
            />
          )}
        </div>
      </div>
    </Panel>
  );
};

DrumsView.displayName = "DrumsView";
