import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";
import { getAccentPalette } from "../../utils/accent.ts";
import type { ToggleProps, ToggleSize } from "../types.ts";

const { UI } = TOKENS.COLORS;
const { ANIMATION, CONTROL, TYPOGRAPHY } = TOKENS;

// A bare icon small enough to sit in a list row, where there is a mouse.
const ICON_SIZE_XS = 22;

const root = (fullWidth = false, multiRow = false): CSSProperties => ({
  display: fullWidth ? "flex" : "inline-flex",
  flexDirection: multiRow ? "column" : undefined,
  width: fullWidth ? "100%" : undefined,
  alignItems: multiRow ? "stretch" : "center",
  borderRadius: CONTROL.BORDER_RADIUS,
  position: "relative",
  // Undoes the first segment's -1px overlap, which would close up the gap before it.
  paddingLeft: !multiRow ? 1 : undefined,
});

const row = (fullWidth = false): CSSProperties => ({
  display: fullWidth ? "flex" : "inline-flex",
  width: fullWidth ? "100%" : undefined,
  alignItems: "center",
  borderRadius: "inherit",
});

const optionRadius = (columnIndex: number, rowIndex: number, rowLength: number, rowCount: number): CSSProperties => ({
  borderTopLeftRadius: rowIndex === 0 && columnIndex === 0 ? "inherit" : 0,
  borderTopRightRadius: rowIndex === 0 && columnIndex === rowLength - 1 ? "inherit" : 0,
  borderBottomLeftRadius: rowIndex === rowCount - 1 && columnIndex === 0 ? "inherit" : 0,
  borderBottomRightRadius: rowIndex === rowCount - 1 && columnIndex === rowLength - 1 ? "inherit" : 0,
});

const resolveBorderColor = (active: boolean, hovered: boolean, disabled: boolean, accentColor?: string): string => {
  const palette = getAccentPalette(accentColor);
  const hoveredInteractive = hovered && !disabled;

  return active ? palette.accentBorder : hoveredInteractive ? UI.CARD_BORDER_HOVER : UI.CARD_BORDER;
};

const multiRowOptionBorders = (
  columnIndex: number,
  rowIndex: number,
  rowLength: number,
  rowCount: number,
): CSSProperties => {
  return {
    borderTop: `1px solid ${UI.CARD_BORDER}`,
    borderRight: columnIndex === rowLength - 1 ? `1px solid ${UI.CARD_BORDER}` : "none",
    borderBottom: rowIndex === rowCount - 1 ? `1px solid ${UI.CARD_BORDER}` : "none",
    borderLeft: `1px solid ${UI.CARD_BORDER}`,
    marginLeft: 0,
  };
};

const optionBorderOverlay = (
  active: boolean,
  hovered: boolean,
  disabled: boolean,
  accentColor?: string,
): CSSProperties => ({
  position: "absolute",
  inset: 0,
  border: `1px solid ${resolveBorderColor(active, hovered, disabled, accentColor)}`,
  borderRadius: "inherit",
  boxSizing: "border-box",
  opacity: active || (hovered && !disabled) ? 1 : 0,
  pointerEvents: "none",
  zIndex: 3,
});

const paddingX = (size: ToggleSize, tight: boolean, uniformWidth: boolean, isNarrow: boolean): string => {
  // The narrowest phones need some of it to keep a control bar on one line.
  if (tight) return "clamp(9px, 9px + (100vw - 360px) * 0.09, 12px)";
  // Equal shares of a phone's width leave their own room around the text.
  if (isNarrow) return uniformWidth ? "8px" : "12px";
  return size === "compact" ? "14px" : "16px";
};

const option = (
  active: boolean,
  hovered: boolean,
  focused: boolean,
  disabled: boolean,
  size: ToggleSize,
  tight: boolean,
  uniformWidth: boolean,
  isNarrow: boolean,
  accentColor?: string,
  optionFlex?: CSSProperties["flex"],
): CSSProperties => {
  const palette = getAccentPalette(accentColor);
  const hoveredInteractive = hovered && !disabled;
  return {
    flex: optionFlex ?? (uniformWidth ? "1 1 0" : "0 0 auto"),
    minWidth: optionFlex !== undefined ? 0 : tight ? 0 : size === "compact" ? 42 : 72,
    overflow: optionFlex !== undefined ? "hidden" : undefined,
    boxSizing: "border-box",
    height: CONTROL.SIZE,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    padding: `0 ${paddingX(size, tight, uniformWidth, isNarrow)}`,
    border: `1px solid ${active ? palette.accentBorder : hoveredInteractive ? UI.CARD_BORDER_HOVER : UI.CARD_BORDER}`,
    // The -1 overlap fuses adjacent segmented borders, but it also makes
    // flexbox inflate/shift each item — which breaks exact proportional widths.
    // Drop it when an explicit per-option flex is supplied.
    marginLeft: optionFlex !== undefined ? 0 : -1,
    position: "relative",
    zIndex: active ? 2 : hoveredInteractive ? 1 : 0,
    background: active ? palette.accentBg : hoveredInteractive ? UI.SURFACE_HOVER : UI.SURFACE,
    color: active ? palette.accent : hoveredInteractive ? UI.TEXT_PRIMARY : UI.TEXT_SECONDARY,
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.45 : 1,
    transition: `background ${ANIMATION.SNAP}, border-color ${ANIMATION.SNAP}, color ${ANIMATION.SNAP}, opacity ${ANIMATION.SNAP}`,
    fontFamily: "inherit",
    fontSize: size === "default" ? TYPOGRAPHY.SIZE_BASE : tight ? TYPOGRAPHY.SIZE_XS : TYPOGRAPHY.SIZE_SM,
    fontWeight: TYPOGRAPHY.WEIGHT_SEMIBOLD,
    lineHeight: 1,
    userSelect: "none",
  };
};

const iconOption = (
  active: boolean,
  hovered: boolean,
  focused: boolean,
  disabled: boolean,
  size: NonNullable<ToggleProps["size"]>,
  iconOnly: boolean,
  isNarrow: boolean,
  accentColor?: string,
): CSSProperties => {
  const palette = getAccentPalette(accentColor);
  const dimension = size === "xs" && !isNarrow ? ICON_SIZE_XS : CONTROL.SIZE;
  const hoveredInteractive = hovered && !disabled;
  const focusedInteractive = focused && !disabled;
  return {
    width: dimension,
    height: dimension,
    minWidth: dimension,
    boxSizing: "border-box",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    margin: 0,
    border: iconOnly
      ? "none"
      : `1px solid ${
          active
            ? palette.accentBorder
            : hoveredInteractive || focusedInteractive
              ? UI.CARD_BORDER_HOVER
              : UI.CARD_BORDER
        }`,
    borderRadius: size === "xs" ? 5 : CONTROL.BORDER_RADIUS,
    background: iconOnly
      ? "transparent"
      : active
        ? palette.accentBg
        : hoveredInteractive
          ? UI.SURFACE_HOVER
          : UI.SURFACE,
    color: active ? palette.accent : hoveredInteractive ? UI.TEXT_PRIMARY : UI.TEXT_SECONDARY,
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.45 : 1,
    transition: `background ${ANIMATION.SNAP}, border-color ${ANIMATION.SNAP}, color ${ANIMATION.SNAP}, opacity ${ANIMATION.SNAP}`,
    fontFamily: "inherit",
    lineHeight: 0,
    flexShrink: 0,
    userSelect: "none",
    touchAction: "manipulation" as const,
  };
};

const content: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  minWidth: 0,
  overflow: "hidden",
  whiteSpace: "nowrap",
};

const label: CSSProperties = {
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  minWidth: 0,
  // Room for the tails of letters such as "y", which the clipping would cut.
  paddingBlock: 2,
};

export const styles = {
  root,
  row,
  option,
  optionRadius,
  multiRowOptionBorders,
  optionBorderOverlay,
  iconOption,
  content,
  label,
};
