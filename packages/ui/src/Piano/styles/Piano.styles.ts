import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";

const KEY_BORDER = "rgba(255,255,255,0.06)";
const PLAY_RANGE_EDGE_WIDTH = 4;
const PILL_ROW_PADDING = 12;
const PILL_ROW_PADDING_NARROW = 8;
const LABEL_MAX_WIDTH_NARROW = 96;

const { UI } = TOKENS.COLORS;
const { TYPOGRAPHY } = TOKENS;

export const WHITE_KEY_BG = UI.SURFACE_RAISED;
export const BLACK_KEY_BG = "#0a0a10";

const container: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: `var(--section-space, ${TOKENS.SPACING.X3}px)`,
  width: "100%",
};

const knobsRow = (hasToggle: boolean): CSSProperties => ({
  display: "flex",
  alignItems: "center",
  gap: TOKENS.SPACING.X3,
  // Sets the knobs apart from the toggle on their right.
  marginRight: hasToggle ? TOKENS.SPACING.X3 : 0,
});

const knobsPanel: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(3, 60px)",
  gap: TOKENS.SPACING.X4,
};

const keyboard = (borderless?: boolean): CSSProperties => ({
  position: "relative",
  display: "flex",
  userSelect: "none",
  borderRadius: 6,
  overflow: "hidden",
  border: borderless ? "none" : `1px solid ${UI.BORDER}`,
});

// One shared CSS grid for header + all body rows so every column has a consistent
// width across rows. No grid columnGap: the spacing between columns is applied
// per-cell (columnCell marginLeft) so the row-label column can sit flush against
// the first column while columns stay spaced from each other.
const table = (colCount: number, hasRowLabels: boolean, isNarrow: boolean): CSSProperties => ({
  display: "grid",
  // Phones start the pills beside the labels, so long rows can wrap, and break
  // a long label over two lines.
  gridTemplateColumns: isNarrow
    ? `${hasRowLabels ? `fit-content(${LABEL_MAX_WIDTH_NARROW}px) ` : ""}repeat(${colCount}, minmax(0, 1fr))`
    : `${hasRowLabels ? "auto " : ""}repeat(${colCount}, auto)`,
  justifyContent: isNarrow ? "stretch" : "center",
  paddingTop: isNarrow ? 0 : 4,
  paddingInline: isNarrow ? 0 : 4,
  // The first and last rows line up with the gaps around the table.
  marginBlock: isNarrow ? -PILL_ROW_PADDING_NARROW : 0,
});

// Collapsed wrappers — children become direct grid items in the parent grid.
const tableHeader: CSSProperties = { display: "contents" };
const columnsRow: CSSProperties = { display: "contents" };
const sectionRow: CSSProperties = { display: "contents" };

// No explicit width: the grid's first column is `auto`, so it sizes to the widest
// label across all rows (cells never wrap). The row divider lives on the pill cells
// only — the label cell carries no border. The header cell is an empty spacer with
// no vertical padding so the header row collapses to its text height.
const sectionLabelCell = (isNarrow: boolean, isHeader = false, showDivider = false): CSSProperties => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-start",
  paddingRight: isNarrow ? 12 : 24,
  paddingTop: isHeader ? 0 : isNarrow ? PILL_ROW_PADDING_NARROW : PILL_ROW_PADDING,
  paddingBottom: isHeader ? 0 : isNarrow ? PILL_ROW_PADDING_NARROW : PILL_ROW_PADDING,
  boxSizing: "border-box",
  // On a phone the line runs under the label too, from margin to margin.
  borderBottom: isNarrow && showDivider ? `1px solid ${UI.BORDER}` : "none",
  whiteSpace: isNarrow ? "normal" : "nowrap",
});

const sectionLabel: CSSProperties = {
  fontSize: 10,
  fontWeight: 600,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: UI.TEXT_SECONDARY,
  textAlign: "left",
};

// The header cell holds only the column label, so it drops the vertical padding
// (and pill gap) to collapse the header row to its text height. Non-first columns
// add a small left margin (the inter-column gap); the first column sits flush
// against the row-label column.
const columnCell = (isNarrow: boolean, showDivider: boolean, isHeader = false, isFirst = false): CSSProperties => ({
  display: "flex",
  flexDirection: "column",
  gap: isHeader ? 0 : 6,
  paddingTop: isHeader ? 0 : isNarrow ? PILL_ROW_PADDING_NARROW : PILL_ROW_PADDING,
  paddingBottom: isHeader ? 0 : isNarrow ? PILL_ROW_PADDING_NARROW : PILL_ROW_PADDING,
  marginLeft: isFirst ? 0 : 20,
  minWidth: 0,
  borderBottom: showDivider ? `1px solid ${UI.BORDER}` : "none",
});

const columnLabel: CSSProperties = {
  fontSize: 10,
  fontWeight: 600,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: UI.TEXT_SECONDARY,
  textAlign: "center",
  paddingBottom: 10,
};

const pillsRow = (isNarrow: boolean, align?: "left" | "right"): CSSProperties => ({
  display: "flex",
  gap: 6,
  flexWrap: "wrap",
  justifyContent: align === "left" || isNarrow ? "flex-start" : align === "right" ? "flex-end" : "center",
});

const whiteKey = (bg: string): CSSProperties => ({
  position: "relative",
  flex: 1,
  height: 120,
  background: bg,
  borderRight: `1px solid ${KEY_BORDER}`,
});

const blackKey = (bg: string, leftPct: number, widthPct: number): CSSProperties => ({
  position: "absolute",
  left: `${leftPct}%`,
  top: 0,
  width: `${widthPct}%`,
  height: 72,
  background: bg,
  borderRadius: "0 0 4px 4px",
  zIndex: 1,
});

// A thicker bar in the key-border color, centered on the border line between
// two white keys, so the edge of a play range reads as a heavier key border.
const playRangeEdge = (boundaryPct: number): CSSProperties => ({
  position: "absolute",
  left: `calc(${boundaryPct}% - ${PLAY_RANGE_EDGE_WIDTH / 2}px)`,
  top: 0,
  bottom: 0,
  width: PLAY_RANGE_EDGE_WIDTH,
  background: KEY_BORDER,
  pointerEvents: "none",
  // Above the white keys, below the black keys (zIndex 1).
  zIndex: 0,
});

const keyLabel = (isBlack: boolean, isAccent: boolean, visible: boolean): CSSProperties => ({
  position: "absolute",
  bottom: isBlack ? 4 : 6,
  left: 0,
  right: 0,
  textAlign: "center",
  fontSize: 10,
  lineHeight: 1,
  fontWeight: TYPOGRAPHY.WEIGHT_BOLD,
  color: isAccent ? UI.TEXT_MUTED : UI.TEXT_PRIMARY,
  opacity: visible ? 1 : 0,
  pointerEvents: "none",
  userSelect: "none",
  zIndex: 2,
});

export const styles = {
  container,
  knobsPanel,
  knobsRow,
  keyboard,
  table,
  tableHeader,
  sectionRow,
  sectionLabelCell,
  sectionLabel,
  columnsRow,
  columnCell,
  columnLabel,
  pillsRow,
  whiteKey,
  blackKey,
  playRangeEdge,
  keyLabel,
};
