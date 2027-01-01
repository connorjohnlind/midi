import type { CSSProperties } from "react";
import { TOKENS } from "../TOKENS.ts";

const { UI } = TOKENS.COLORS;
const { SIZE_XS, SIZE_SM, SIZE_MD, WEIGHT_SEMIBOLD, LINE_HEIGHT_TIGHT } = TOKENS.TYPOGRAPHY;
export const CHORD_CELL_HEIGHT = 42;
const SMALLEST = 9;
const DIMMED = 0.4;
const EDGE = `1px solid ${UI.BORDER_HOVER}`;

type CellLook = {
  hasDetail: boolean;
  isSelected: boolean;
  isLast?: boolean;
  isDimmed?: boolean;
  isMarked?: boolean;
  accent?: string;
};
const cell = ({ hasDetail, isSelected, isLast, isDimmed, isMarked, accent = UI.ACCENT }: CellLook): CSSProperties => ({
  boxSizing: "border-box",
  height: CHORD_CELL_HEIGHT,
  minWidth: 0,
  // Two lines leave room under them for the playhead.
  padding: hasDetail ? "2px 1px 4px" : "0 1px",
  overflow: "hidden",
  border: 0,
  borderLeft: EDGE,
  borderRight: isLast ? EDGE : 0,
  borderRadius: 0,
  ...(isMarked && { outline: `1px dashed ${isSelected ? accent : UI.TEXT_SECONDARY}`, outlineOffset: -3 }),
  background: isSelected ? `color-mix(in srgb, ${accent} 12%, transparent)` : "none",
  color: isSelected ? accent : UI.TEXT_PRIMARY,
  font: "inherit",
  fontWeight: WEIGHT_SEMIBOLD,
  lineHeight: LINE_HEIGHT_TIGHT,
  textAlign: "center",
  opacity: isDimmed ? DIMMED : 1,
  cursor: "pointer",
});

const name = (isTight: boolean): CSSProperties => ({
  display: "block",
  fontSize: isTight ? SIZE_SM : SIZE_MD,
  fontWeight: "inherit",
});
const detail = (isSelected: boolean, isTight: boolean): CSSProperties => ({
  display: "block",
  minHeight: 13,
  color: isSelected ? "inherit" : UI.TEXT_SECONDARY,
  fontSize: isTight ? SMALLEST : SIZE_XS,
});

export const styles = { cell, name, detail };
