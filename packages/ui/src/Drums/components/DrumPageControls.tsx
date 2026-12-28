import { ChevronRight, Eye, EyeOff } from "lucide-react";
import { Toggle } from "../../Toggle/Toggle.tsx";
import { TEXT } from "../TEXT.ts";
import { styles } from "../styles/Drums.styles.ts";
import { OneShotIcon } from "./OneShotIcon.tsx";
import { useIsNarrow } from "../../hooks/index.ts";

type DrumPageControlsProps = {
  accentColor?: string;
  disabled?: boolean;
  expandedRows: boolean;
  hasHiddenRowsOnPage: boolean;
  loopPlayback: boolean;
  onRevealToggle: () => void;
  playback: boolean;
  reveal?: boolean;
  setExpandedRows: (expanded: boolean) => void;
  setLoopPlayback: (loop: boolean) => void;
  showLayoutToggle: boolean;
};

export const DrumPageControls = ({
  accentColor,
  disabled = false,
  expandedRows,
  hasHiddenRowsOnPage,
  loopPlayback,
  onRevealToggle,
  playback,
  reveal,
  setExpandedRows,
  setLoopPlayback,
  showLayoutToggle,
}: DrumPageControlsProps) => {
  const isNarrow = useIsNarrow();

  return (
    <div style={styles.pageHeaderControls}>
      {playback && (
        <Toggle
          mode="icon"
          size="compact"
          style={styles.touchTarget(isNarrow)}
          accentColor={accentColor}
          value={disabled ? "off" : loopPlayback ? "off" : "on"}
          offValue="off"
          onValueChange={(value) => {
            if (!disabled) setLoopPlayback(value !== "on");
          }}
          options={[
            {
              value: "on",
              icon: <OneShotIcon size={14} />,
              ariaLabel: disabled || loopPlayback ? TEXT.ENABLE_ONE_SHOT_PLAYBACK : TEXT.DISABLE_ONE_SHOT_PLAYBACK,
              disabled,
            },
          ]}
          data-test={disabled ? undefined : "drums-loop-toggle"}
        />
      )}
      {reveal && (
        <Toggle
          mode="icon"
          size="compact"
          style={styles.touchTarget(isNarrow)}
          accentColor={accentColor}
          value={disabled || hasHiddenRowsOnPage ? "off" : "on"}
          offValue="off"
          onValueChange={() => {
            if (!disabled) onRevealToggle();
          }}
          options={[
            {
              value: "on",
              icon: hasHiddenRowsOnPage ? (
                <EyeOff size={14} style={styles.rowRevealIconStatic} />
              ) : (
                <Eye size={14} style={styles.rowRevealIconStatic} />
              ),
              ariaLabel: hasHiddenRowsOnPage ? TEXT.REVEAL_ALL_ROWS : TEXT.HIDE_ALL_ROWS,
              disabled,
            },
          ]}
          data-test={disabled ? undefined : "drums-row-reveal-toggle"}
        />
      )}
      {showLayoutToggle && (
        <Toggle
          mode="icon"
          size="compact"
          style={styles.touchTarget(isNarrow)}
          accentColor={accentColor}
          value={!disabled && expandedRows ? "on" : "off"}
          offValue="off"
          onValueChange={(value) => {
            if (!disabled) setExpandedRows(value === "on");
          }}
          options={[
            {
              value: "on",
              icon: <ChevronRight size={14} style={styles.rowLayoutToggleChevron(expandedRows)} />,
              ariaLabel: expandedRows ? TEXT.COMPRESS_INSTRUMENT_ROWS : TEXT.EXPAND_INSTRUMENT_ROWS,
              disabled,
            },
          ]}
          data-test={disabled ? undefined : "drums-row-layout-toggle"}
        />
      )}
    </div>
  );
};

DrumPageControls.displayName = "DrumPageControls";
