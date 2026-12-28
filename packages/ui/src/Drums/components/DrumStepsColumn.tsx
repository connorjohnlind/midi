import { styles } from "../styles/Drums.styles.ts";
import type { RefObject } from "react";
import { isMissingRow } from "../utils/index.ts";
import type { DrumPage, DrumRow } from "../types.ts";
import { DrumPageHeader } from "./DrumPageHeader.tsx";
import { DrumRevealLayer } from "./DrumRevealLayer.tsx";
import { DrumStepRow } from "./DrumStepRow.tsx";

type DrumStepsColumnProps = {
  accentColor?: string;
  activeRows: DrumRow[];
  allRowsMutedOnPage: boolean;
  expandedRows: boolean;
  hasHiddenRowsOnPage: boolean;
  hasMicrotiming: boolean;
  hasMutableRowsOnPage: boolean;
  hasPageHeader: boolean;
  hasPendingMuteRows: (targetPage: number, rows: DrumRow[]) => boolean;
  hoveredHiddenRow: { page: number; rowKey: string } | null;
  isPlaybackLoading: boolean;
  isPlayingPattern: boolean;
  isRowHidden: (targetPage: number, rowKey: string) => boolean;
  isRowRevealing: (targetPage: number, rowKey: string) => boolean;
  isRowVisuallyMuted: (targetPage: number, rowKey: string) => boolean;
  loopPlayback: boolean;
  mutePendingAnimationName: string;
  onPlayToggle: () => void;
  onRevealToggle: () => void;
  orderedPageRows: DrumRow[][];
  pageDividerSteps: Set<number>[];
  pageIndex: number;
  pages: DrumPage[];
  playback: boolean;
  referenceTotalSteps: number;
  registerStepBorder: (key: string, node: HTMLDivElement | null) => void;
  reveal?: boolean;
  revealRow: (targetPage: number, rowKey: string) => void;
  rootRef: RefObject<HTMLDivElement>;
  setExpandedRows: (expanded: boolean) => void;
  setLoopPlayback: (loop: boolean) => void;
  setHoveredHiddenRow: (row: { page: number; rowKey: string } | null) => void;
  setMasterMuteHovered: (hovered: boolean) => void;
  showHeaderControls: boolean;
  showLayoutToggle: boolean;
  stackedRows: ((index: number) => DrumRow[]) | null;
  toggleAllRowsMuted: (targetPage: number, rows: DrumRow[]) => void;
};

export const DrumStepsColumn = ({
  accentColor,
  activeRows,
  allRowsMutedOnPage,
  expandedRows,
  hasHiddenRowsOnPage,
  hasMicrotiming,
  hasMutableRowsOnPage,
  hasPageHeader,
  hasPendingMuteRows,
  hoveredHiddenRow,
  isPlaybackLoading,
  isPlayingPattern,
  isRowHidden,
  isRowRevealing,
  isRowVisuallyMuted,
  loopPlayback,
  mutePendingAnimationName,
  onPlayToggle,
  onRevealToggle,
  orderedPageRows,
  pageDividerSteps,
  pageIndex,
  pages,
  playback,
  referenceTotalSteps,
  registerStepBorder,
  reveal,
  revealRow,
  rootRef,
  setExpandedRows,
  setLoopPlayback,
  setHoveredHiddenRow,
  setMasterMuteHovered,
  showHeaderControls,
  showLayoutToggle,
  stackedRows,
  toggleAllRowsMuted,
}: DrumStepsColumnProps) => {
  const renderPage = (index: number, rows: DrumRow[], includeRevealState = false) => {
    const page = pages[index];
    if (!page) return null;
    const pageDividers = pageDividerSteps[index] ?? new Set<number>();

    return rows.map((row, rowIndex) => {
      const open = !includeRevealState || expandedRows || !isMissingRow(row);
      const stepRow = (
        <DrumStepRow
          hasMicrotiming={hasMicrotiming}
          hoveredHiddenRow={hoveredHiddenRow}
          includeRevealState={includeRevealState}
          isRowHidden={isRowHidden}
          isRowRevealing={isRowRevealing}
          isRowVisuallyMuted={isRowVisuallyMuted}
          page={page}
          pageDividers={pageDividers}
          pageIndex={index}
          referenceTotalSteps={referenceTotalSteps}
          registerStepBorder={registerStepBorder}
          row={row}
          rowIndex={rowIndex}
          accentColor={accentColor}
        />
      );

      // Ghost rows render at full height; only the active page animates open.
      if (!includeRevealState) {
        return <div key={`${row.rowKey}-${rowIndex}`}>{stepRow}</div>;
      }

      return (
        <div key={`${row.rowKey}-${rowIndex}`} style={styles.rowAccordion(open)}>
          <div style={styles.rowAccordionInner(open)}>{stepRow}</div>
        </div>
      );
    });
  };

  return (
    <div style={styles.stepsColumn}>
      <div style={styles.pageStack}>
        {pages.map((page, i) => (
          <div
            key={`steps-ghost-${i}`}
            style={styles.pageStackGhost}
            aria-hidden
            // @ts-expect-error inert is valid HTML; React types lag
            inert=""
          >
            {hasPageHeader && (
              <DrumPageHeader
                accentColor={accentColor}
                activeRows={activeRows}
                allRowsMutedOnPage={false}
                disabled
                expandedRows={expandedRows}
                hasHiddenRowsOnPage={hasHiddenRowsOnPage}
                hasMutableRowsOnPage={hasMutableRowsOnPage}
                hasPendingMuteRows={hasPendingMuteRows}
                isPlaybackLoading={false}
                isPlayingPattern={false}
                loopPlayback
                mutePendingAnimationName={mutePendingAnimationName}
                onPlayToggle={() => undefined}
                onRevealToggle={() => undefined}
                page={page}
                pageIndex={i}
                playback={playback}
                reveal={reveal}
                setExpandedRows={() => undefined}
                setLoopPlayback={() => undefined}
                setMasterMuteHovered={() => undefined}
                showHeaderControls={showHeaderControls}
                showLayoutToggle={showLayoutToggle}
                toggleAllRowsMuted={() => undefined}
              />
            )}
            <div style={styles.pageViewport}>
              <div style={styles.pageContent}>
                {renderPage(i, stackedRows ? stackedRows(i) : (orderedPageRows[i] ?? []))}
              </div>
            </div>
            {page.notes && <div style={styles.pageNotes}>{page.notes}</div>}
          </div>
        ))}
        <div key="steps-active" style={styles.pageStackActive}>
          {hasPageHeader && pages[pageIndex] && (
            <DrumPageHeader
              accentColor={accentColor}
              activeRows={activeRows}
              allRowsMutedOnPage={allRowsMutedOnPage}
              expandedRows={expandedRows}
              hasHiddenRowsOnPage={hasHiddenRowsOnPage}
              hasMutableRowsOnPage={hasMutableRowsOnPage}
              hasPendingMuteRows={hasPendingMuteRows}
              isPlaybackLoading={isPlaybackLoading}
              isPlayingPattern={isPlayingPattern}
              loopPlayback={loopPlayback}
              mutePendingAnimationName={mutePendingAnimationName}
              onPlayToggle={onPlayToggle}
              onRevealToggle={onRevealToggle}
              page={pages[pageIndex]}
              pageIndex={pageIndex}
              playback={playback}
              reveal={reveal}
              setExpandedRows={setExpandedRows}
              setLoopPlayback={setLoopPlayback}
              setMasterMuteHovered={setMasterMuteHovered}
              showHeaderControls={showHeaderControls}
              showLayoutToggle={showLayoutToggle}
              toggleAllRowsMuted={toggleAllRowsMuted}
            />
          )}
          <div style={styles.pageViewport}>
            <div style={styles.pageContent}>{renderPage(pageIndex, activeRows, true)}</div>
          </div>
          {pages[pageIndex]?.notes && <div style={styles.pageNotes}>{pages[pageIndex]?.notes}</div>}
        </div>
      </div>
      {reveal && (
        <DrumRevealLayer
          accentColor={accentColor}
          activeRows={activeRows}
          expandedRows={expandedRows}
          hasMicrotiming={hasMicrotiming}
          hasPageHeader={hasPageHeader}
          hoveredHiddenRow={hoveredHiddenRow}
          isRowHidden={isRowHidden}
          pageIndex={pageIndex}
          revealRow={revealRow}
          rootRef={rootRef}
          setHoveredHiddenRow={setHoveredHiddenRow}
        />
      )}
    </div>
  );
};

DrumStepsColumn.displayName = "DrumStepsColumn";
