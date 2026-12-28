import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";

export const SPINNER_KEYFRAMES = "@keyframes midi-spinner-spin{to{transform:rotate(360deg)}}";

export const styles = {
  spinner: (size: number, accentColor?: string, style?: CSSProperties): CSSProperties => ({
    width: size,
    height: size,
    boxSizing: "border-box",
    display: "inline-block",
    borderRadius: "50%",
    border: `2px solid ${TOKENS.COLORS.UI.CARD_BORDER}`,
    borderTopColor: accentColor ?? TOKENS.COLORS.UI.ACCENT,
    opacity: 0.95,
    animation: "midi-spinner-spin 640ms linear infinite",
    ...style,
  }),
};
