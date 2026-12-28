import type { DrumPage, DrumRow } from "../types.ts";
import { getPageMetaText } from "../utils/index.ts";
import { styles } from "../styles/Drums.styles.ts";
import { DrumMuteButton } from "./DrumMuteButton.tsx";
import { DrumPageControls } from "./DrumPageControls.tsx";
import { DrumPlayButton } from "./DrumPlayButton.tsx";
import { useIsNarrow } from "../../hooks/index.ts";

type DrumPageHeaderProps = {
  accentColor?: string;
  activeRows: DrumRow[];
  allRowsMutedOnPage: boolean;
  disabled?: boolean;
  expandedRows: boolean;
  hasHiddenRowsOnPage: boolean;
  hasMutableRowsOnPage: boolean;
  hasPendingMuteRows: (targetPage: number, rows: DrumRow[]) => boolean;
  isPlaybackLoading: boolean;
  isPlayingPattern: boolean;
  loopPlayback: boolean;
  mutePendingAnimationName: string;
  onPlayToggle: () => void;
  onRevealToggle: () => void;
  page: DrumPage;
  pageIndex: number;
  playback: boolean;
  reveal?: boolean;
  setExpandedRows: (expanded: boolean) => void;
  setLoopPlayback: (loop: boolean) => void;
  setMasterMuteHovered: (hovered: boolean) => void;
  showHeaderControls: boolean;
  showLayoutToggle: boolean;
  toggleAllRowsMuted: (targetPage: number, rows: DrumRow[]) => void;
};

export const DrumPageHeader = ({
  accentColor,
  activeRows,
  allRowsMutedOnPage,
  disabled,
  expandedRows,
  hasHiddenRowsOnPage,
  hasMutableRowsOnPage,
  hasPendingMuteRows,
  isPlaybackLoading,
  isPlayingPattern,
  loopPlayback,
  mutePendingAnimationName,
  onPlayToggle,
  onRevealToggle,
  page,
  pageIndex,
  playback,
  reveal,
  setExpandedRows,
  setLoopPlayback,
  setMasterMuteHovered,
  showHeaderControls,
  showLayoutToggle,
  toggleAllRowsMuted,
}: DrumPageHeaderProps) => {
  const isNarrow = useIsNarrow();
  const meta = getPageMetaText(page);
  const text = (page.label || meta) && (
    <div style={styles.pageHeaderText(isNarrow)}>
      {page.label && <span style={styles.pageHeaderLabel}>{page.label}</span>}
      {meta && <span style={styles.pageHeaderMeta}>{meta}</span>}
    </div>
  );

  return (
    <div style={styles.pageHeader(isNarrow)}>
      <div style={styles.pageHeaderMain}>
        {playback && (
          <div style={styles.pageHeaderButtons}>
            <DrumPlayButton
              accentColor={accentColor}
              disabled={disabled}
              isPlaybackLoading={isPlaybackLoading}
              isPlayingPattern={isPlayingPattern}
              onPlayToggle={onPlayToggle}
            />
            {hasMutableRowsOnPage && (
              <DrumMuteButton
                accentColor={accentColor}
                activeRows={activeRows}
                allRowsMutedOnPage={allRowsMutedOnPage}
                disabled={disabled}
                hasPendingMuteRows={hasPendingMuteRows}
                mutePendingAnimationName={mutePendingAnimationName}
                pageIndex={pageIndex}
                setMasterMuteHovered={setMasterMuteHovered}
                toggleAllRowsMuted={toggleAllRowsMuted}
              />
            )}
          </div>
        )}
        {!isNarrow && text}
      </div>
      {showHeaderControls && (
        <DrumPageControls
          accentColor={accentColor}
          disabled={disabled}
          expandedRows={expandedRows}
          hasHiddenRowsOnPage={hasHiddenRowsOnPage}
          loopPlayback={loopPlayback}
          onRevealToggle={onRevealToggle}
          playback={playback}
          reveal={reveal}
          setExpandedRows={setExpandedRows}
          setLoopPlayback={setLoopPlayback}
          showLayoutToggle={showLayoutToggle}
        />
      )}
      {isNarrow && text}
    </div>
  );
};

DrumPageHeader.displayName = "DrumPageHeader";
