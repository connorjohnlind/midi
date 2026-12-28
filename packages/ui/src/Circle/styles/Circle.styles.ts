import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";
import { getAccentPalette } from "../../utils/accent.ts";

const { UI } = TOKENS.COLORS;
const { ANIMATION, TYPOGRAPHY } = TOKENS;

const container: CSSProperties = {
  width: "100%",
  minWidth: 240,
  aspectRatio: "1 / 1",
  position: "relative",
  margin: 0,
  padding: 0,
};

const ring: CSSProperties = {
  position: "absolute",
  inset: "12%",
  borderRadius: "50%",
  border: `1px solid ${UI.CARD_BORDER}`,
  background:
    "radial-gradient(circle, rgba(255,255,255,0.045) 0 1px, transparent 1px 100%), linear-gradient(135deg, rgba(255,255,255,0.035), rgba(255,255,255,0.005))",
  boxShadow: "inset 0 0 48px rgba(0, 0, 0, 0.32)",
};

const innerRing: CSSProperties = {
  position: "absolute",
  inset: "31%",
  borderRadius: "50%",
  border: `1px solid ${UI.BORDER}`,
  background: UI.SURFACE,
};

const centerLabel: CSSProperties = {
  position: "absolute",
  inset: "36%",
  borderRadius: "50%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: UI.TEXT_SECONDARY,
  fontSize: TYPOGRAPHY.SIZE_SM,
  fontWeight: TYPOGRAPHY.WEIGHT_BOLD,
  letterSpacing: TYPOGRAPHY.LETTER_SPACING_WIDE,
  lineHeight: TYPOGRAPHY.LINE_HEIGHT_TIGHT,
  padding: "0 12px",
  textAlign: "center",
  textTransform: "uppercase",
  pointerEvents: "none",
  userSelect: "none",
};

const button = (selected: boolean, interactive: boolean, x: string, y: string, accentColor?: string): CSSProperties => {
  const palette = getAccentPalette(accentColor);

  return {
    position: "absolute",
    left: x,
    top: y,
    transform: "translate(-50%, -50%)",
    width: "clamp(42px, 15%, 58px)",
    height: "clamp(42px, 15%, 58px)",
    borderRadius: "50%",
    border: `1px solid ${selected ? palette.accentBorderStrong : interactive ? UI.CARD_BORDER_HOVER : UI.CARD_BORDER}`,
    background: selected
      ? `linear-gradient(${palette.accentBg}, ${palette.accentBg}), ${UI.SURFACE}`
      : interactive
        ? UI.SURFACE_HOVER
        : UI.SURFACE,
    color: selected ? palette.accent : interactive ? UI.TEXT_PRIMARY : UI.TEXT_SECONDARY,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "inherit",
    fontSize: TOKENS.TYPOGRAPHY.SIZE_MD,
    fontWeight: TOKENS.TYPOGRAPHY.WEIGHT_BOLD,
    lineHeight: 1,
    padding: 0,
    boxShadow: selected ? `inset 0 0 0 1px ${palette.accentBorder}` : "0 10px 24px rgba(0, 0, 0, 0.22)",
    transition: `background ${ANIMATION.SNAP}, border-color ${ANIMATION.SNAP}, box-shadow ${ANIMATION.SNAP}, color ${ANIMATION.SNAP}, transform ${ANIMATION.SNAP}`,
    touchAction: "manipulation",
  };
};

export const styles = {
  button,
  centerLabel,
  container,
  innerRing,
  ring,
};
