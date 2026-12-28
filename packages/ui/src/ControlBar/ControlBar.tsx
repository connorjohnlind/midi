import { SlidersHorizontal } from "lucide-react";
import { useIsBarCompact, useIsNarrow } from "../hooks/index.ts";
import { Popover } from "../Popover/Popover.tsx";
import { styles } from "./styles/ControlBar.styles.ts";
import type { ControlBarProps } from "./types.ts";

/** The one-line row of controls that every player and instrument shares. */
export const ControlBar = ({ children, readout, toggle, settings, settingsLabel, accentColor }: ControlBarProps) => {
  const isNarrow = useIsNarrow();
  const isCompact = useIsBarCompact();

  return (
    <div style={styles.bar(isNarrow)}>
      <div style={styles.group}>
        {children}
        {readout && <div style={styles.readout}>{readout}</div>}
      </div>
      <div style={styles.end}>
        {toggle}
        {isCompact ? (
          <Popover label={settingsLabel} icon={<SlidersHorizontal size={15} />} accentColor={accentColor}>
            {settings}
          </Popover>
        ) : (
          settings
        )}
      </div>
    </div>
  );
};

ControlBar.displayName = "ControlBar";
