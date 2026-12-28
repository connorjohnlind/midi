import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";

const { UI } = TOKENS.COLORS;
const { CONTROL, SPACING } = TOKENS;

const root: CSSProperties = {
  position: "relative",
  display: "inline-flex",
  flexShrink: 0,
};

const panel: CSSProperties = {
  position: "absolute",
  top: `calc(100% + ${SPACING.X2}px)`,
  right: 0,
  // Above the content it opens over, such as piano keys and toggles.
  zIndex: 10,
  padding: SPACING.X4,
  background: UI.SURFACE,
  border: `1px solid ${UI.CARD_BORDER_HOVER}`,
  borderRadius: CONTROL.BORDER_RADIUS,
  boxShadow: `0 8px 24px ${UI.OVERLAY}`,
  cursor: "default",
};

export const styles = { panel, root };
