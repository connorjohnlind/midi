import { type FocusEvent, useState } from "react";
import { useIsNarrow } from "../hooks/index.ts";
import { hoverProps } from "../utils/hover.ts";
import { styles } from "./styles.ts";
import type { PanelProps } from "./types.ts";

/** The focusable box around an instrument, which takes its keyboard shortcuts. */
export const Panel = ({
  children,
  accentColor,
  ariaLabel,
  paddingX = 12,
  borderless = false,
  onFocus,
  onKeyDown,
}: PanelProps) => {
  const isNarrow = useIsNarrow();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const handleBlur = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  };

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      tabIndex={0}
      style={{
        ...styles.panel(hovered, focused, paddingX, borderless, accentColor),
        ...(isNarrow && !borderless && styles.flat),
      }}
      {...hoverProps(setHovered)}
      onFocus={() => {
        setFocused(true);
        onFocus?.();
      }}
      onBlur={handleBlur}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>
  );
};

Panel.displayName = "Panel";
