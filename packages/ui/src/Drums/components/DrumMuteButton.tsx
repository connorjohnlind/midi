import { Volume2, VolumeX } from "lucide-react";
import { Button } from "../../Button/Button.tsx";
import { TEXT } from "../TEXT.ts";
import { styles } from "../styles/Drums.styles.ts";
import type { DrumRow } from "../types.ts";
import { useIsNarrow } from "../../hooks/index.ts";

type DrumMuteButtonProps = {
  accentColor?: string;
  activeRows: DrumRow[];
  allRowsMutedOnPage: boolean;
  disabled?: boolean;
  hasPendingMuteRows: (targetPage: number, rows: DrumRow[]) => boolean;
  mutePendingAnimationName: string;
  pageIndex: number;
  setMasterMuteHovered: (hovered: boolean) => void;
  toggleAllRowsMuted: (targetPage: number, rows: DrumRow[]) => void;
};

export const DrumMuteButton = ({
  accentColor,
  activeRows,
  allRowsMutedOnPage,
  disabled = false,
  hasPendingMuteRows,
  mutePendingAnimationName,
  pageIndex,
  setMasterMuteHovered,
  toggleAllRowsMuted,
}: DrumMuteButtonProps) => {
  const isNarrow = useIsNarrow();

  return (
    <Button
      mode="icon"
      variant="ghost"
      style={styles.touchTarget(isNarrow)}
      accentColor={accentColor}
      active={!disabled && allRowsMutedOnPage}
      onClick={disabled ? undefined : () => toggleAllRowsMuted(pageIndex, activeRows)}
      onMouseEnter={disabled ? undefined : () => setMasterMuteHovered(true)}
      onMouseLeave={disabled ? undefined : () => setMasterMuteHovered(false)}
      disabled={disabled}
      type="button"
      aria-label={allRowsMutedOnPage ? TEXT.UNMUTE_ALL_ROWS : TEXT.MUTE_ALL_ROWS}
      title={allRowsMutedOnPage ? TEXT.UNMUTE_ALL_ROWS : TEXT.MUTE_ALL_ROWS}
      data-test={disabled ? undefined : "drums-mute-all-toggle"}
    >
      {allRowsMutedOnPage ? (
        <VolumeX
          size={16}
          style={styles.rowMuteIcon(!disabled && hasPendingMuteRows(pageIndex, activeRows), mutePendingAnimationName)}
        />
      ) : (
        <Volume2
          size={16}
          style={styles.rowMuteIcon(!disabled && hasPendingMuteRows(pageIndex, activeRows), mutePendingAnimationName)}
        />
      )}
    </Button>
  );
};

DrumMuteButton.displayName = "DrumMuteButton";
