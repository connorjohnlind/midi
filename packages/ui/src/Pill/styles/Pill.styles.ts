import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";
import { getAccentPalette } from "../../utils/accent.ts";

const { UI } = TOKENS.COLORS;
const { CONTROL, ANIMATION, TYPOGRAPHY } = TOKENS;

const BORDER_RADIUS = 20;
const BADGE_SIZE = 16;
const BADGE_FONT_SIZE = 9;
const FONT_SIZE_LABEL = CONTROL.FONT_SIZE - 1;
const FONT_SIZE_PREFIX = TYPOGRAPHY.SIZE_XS;
const PADDING = "4px 11px 6px";

const wrapper: CSSProperties = {
  position: "relative",
  display: "inline-flex",
};

const pill = (
  isActive: boolean,
  hovered: boolean,
  accentColor?: string,
  disabled?: boolean,
  interactive = true,
  isNarrow = false,
): CSSProperties => {
  const palette = getAccentPalette(accentColor);
  const hoveredInteractive = hovered && !disabled && interactive;
  return {
    display: "flex",
    alignItems: "center",
    minHeight: isNarrow && interactive ? CONTROL.SIZE - 2 : undefined,
    boxSizing: "border-box",
    borderRadius: BORDER_RADIUS,
    overflow: "hidden",
    border: `1px solid ${isActive ? palette.accentBorder : hoveredInteractive ? "rgba(255, 255, 255, 0.24)" : UI.CARD_BORDER}`,
    cursor: disabled ? "not-allowed" : interactive ? "pointer" : "default",
    opacity: disabled ? 0.45 : 1,
    transition: `border-color ${ANIMATION.SNAP}, opacity ${ANIMATION.SNAP}`,
    userSelect: "none",
  };
};

const prefix = (isActive: boolean, accentColor?: string): CSSProperties => {
  const palette = getAccentPalette(accentColor);
  return {
    padding: PADDING,
    background: isActive ? palette.accentBorder : UI.SURFACE,
    color: isActive ? palette.accent : UI.TEXT_SECONDARY,
    fontSize: FONT_SIZE_PREFIX,
    lineHeight: 1,
    fontWeight: TYPOGRAPHY.WEIGHT_BOLD,
    borderRight: `1px solid ${isActive ? "transparent" : UI.CARD_BORDER}`,
    transition: `background ${ANIMATION.SNAP}, color ${ANIMATION.SNAP}`,
    display: "flex",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 2,
    whiteSpace: "nowrap",
  };
};

const prefixSubscript: CSSProperties = {
  fontSize: 9,
  lineHeight: 1,
  transform: "translateY(0.22em)",
};

const label = (isActive: boolean, accentColor?: string): CSSProperties => {
  const palette = getAccentPalette(accentColor);
  return {
    padding: PADDING,
    background: isActive ? palette.accentBg : UI.SURFACE,
    color: isActive ? palette.accent : UI.TEXT_SECONDARY,
    fontSize: FONT_SIZE_LABEL,
    lineHeight: 1,
    fontWeight: TYPOGRAPHY.WEIGHT_SEMIBOLD,
    transition: `background ${ANIMATION.SNAP}, color ${ANIMATION.SNAP}`,
    display: "flex",
    alignItems: "center",
    alignSelf: "stretch",
    position: "relative",
    whiteSpace: "nowrap",
  };
};

const content = (loading: boolean): CSSProperties => ({
  display: "flex",
  alignItems: "center",
  gap: 2,
  opacity: loading ? 0 : 1,
});

const loadingOverlay: CSSProperties = {
  position: "absolute",
  inset: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  pointerEvents: "none",
};

const labelSubscript: CSSProperties = {
  fontSize: 9,
  lineHeight: 1,
  transform: "translateY(0.22em)",
};

const badge: CSSProperties = {
  position: "absolute",
  top: -6,
  right: -6,
  width: BADGE_SIZE,
  height: BADGE_SIZE,
  borderRadius: "50%",
  background: "#4a4a5a",
  color: UI.TEXT_PRIMARY,
  fontSize: BADGE_FONT_SIZE,
  fontWeight: TYPOGRAPHY.WEIGHT_BOLD,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  pointerEvents: "none",
  userSelect: "none",
  zIndex: 1,
};

export const styles = {
  wrapper,
  pill,
  prefix,
  prefixSubscript,
  label,
  content,
  loadingOverlay,
  labelSubscript,
  badge,
};
