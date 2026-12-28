import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";
import { ROW_TOTAL_HEIGHT } from "./styleConstants.ts";
import { MUTE_HOVER_COLOR } from "./drumsPalette.ts";

const ANIMATION = TOKENS.ANIMATION;

const rowMuteControlRow: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  alignItems: "center",
  height: ROW_TOTAL_HEIGHT,
  opacity: 1,
  transition: `opacity ${ANIMATION.FAST}`,
};

const rowMuteIcon = (pending = false, pendingAnimationName?: string): CSSProperties => ({
  display: "block",
  pointerEvents: "none",
  animation: pending && pendingAnimationName ? `${pendingAnimationName} 520ms ease-in-out infinite` : undefined,
});

// The icon, not the space around it, meets the side margin.
const rowMuteIconNarrow: CSSProperties = {
  marginLeft: 18,
};

/** Grows a drum machine button to touch size on an upright phone. */
const touchTarget = (isNarrow: boolean): CSSProperties | undefined =>
  isNarrow
    ? {
        width: TOKENS.CONTROL.TOUCH_SIZE,
        height: TOKENS.CONTROL.TOUCH_SIZE,
        minWidth: TOKENS.CONTROL.TOUCH_SIZE,
      }
    : undefined;

const rowMuteToggle = (isNarrow: boolean, highlighted = false): CSSProperties => {
  const style: CSSProperties = isNarrow
    ? {
        width: "100%",
        height: TOKENS.CONTROL.TOUCH_SIZE,
        marginLeft: 0,
      }
    : { marginLeft: 3 };
  if (highlighted) {
    style.color = MUTE_HOVER_COLOR;
  }
  return style;
};

export const styles = {
  rowMuteControlRow,
  rowMuteIcon,
  rowMuteIconNarrow,
  rowMuteToggle,
  touchTarget,
};
