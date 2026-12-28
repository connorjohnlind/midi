import { Play, Square } from "lucide-react";
import { Button } from "../../Button/Button.tsx";
import { TEXT } from "../TEXT.ts";
import { styles } from "../styles/Drums.styles.ts";
import { useIsNarrow } from "../../hooks/index.ts";

type DrumPlayButtonProps = {
  accentColor?: string;
  disabled?: boolean;
  isPlaybackLoading: boolean;
  isPlayingPattern: boolean;
  onPlayToggle: () => void;
};

export const DrumPlayButton = ({
  accentColor,
  disabled = false,
  isPlaybackLoading,
  isPlayingPattern,
  onPlayToggle,
}: DrumPlayButtonProps) => {
  const isNarrow = useIsNarrow();

  return (
    <Button
      mode="icon"
      variant="ghost"
      style={styles.touchTarget(isNarrow)}
      active={!disabled && isPlayingPattern}
      accentColor={accentColor}
      loading={!disabled && isPlaybackLoading}
      loadingDelay={100}
      loadingLabel={TEXT.LOADING_DRUM_SAMPLES}
      onClick={disabled ? undefined : onPlayToggle}
      disabled={disabled}
      type="button"
      aria-label={
        disabled
          ? TEXT.PLAY_DRUM_PAGE
          : isPlaybackLoading
            ? TEXT.LOADING_DRUM_SAMPLES
            : isPlayingPattern
              ? TEXT.STOP_DRUM_PAGE
              : TEXT.PLAY_DRUM_PAGE
      }
      title={
        disabled
          ? undefined
          : isPlaybackLoading
            ? TEXT.LOADING_DRUM_SAMPLES
            : isPlayingPattern
              ? TEXT.STOP_DRUM_PAGE
              : TEXT.PLAY_DRUM_PAGE
      }
      data-test={disabled ? undefined : "drums-play-toggle"}
    >
      {!disabled && isPlayingPattern ? (
        <Square size={12} style={styles.rowRevealIconStatic} />
      ) : (
        <Play size={14} style={styles.rowRevealIconStatic} />
      )}
    </Button>
  );
};

DrumPlayButton.displayName = "DrumPlayButton";
