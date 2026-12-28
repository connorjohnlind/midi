import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";
import { HEADER_MARGIN_BOTTOM, MUTE_COLUMN_WIDTH, PAGE_HEADER_HEIGHT } from "./styleConstants.ts";

const UI = TOKENS.COLORS.UI;
const TYPOGRAPHY = TOKENS.TYPOGRAPHY;
const ANIMATION = TOKENS.ANIMATION;

// Per-row accordion used to expand/collapse instrument rows, mirroring the
// Expander component's grid-template-rows reveal. Applied identically in all
// three columns (labels, steps, mute) so the rows stay aligned while animating.
const rowAccordion = (open: boolean): CSSProperties => ({
  display: "grid",
  gridTemplateRows: open ? "1fr" : "0fr",
  transition: `grid-template-rows 0.33s ${ANIMATION.EASING}`,
});

// How far past an open row a step can grow when it plays.
const ROW_PULSE_ROOM = 24;

// Clips a row while it folds. An open row leaves room for its steps to pulse.
const rowAccordionInner = (open: boolean): CSSProperties => ({
  overflow: open ? "visible" : "hidden",
  clipPath: open ? `inset(-${ROW_PULSE_ROOM}px)` : "inset(0px)",
  minWidth: 0,
  minHeight: 0,
  opacity: open ? 1 : 0,
  transition: `opacity 0.33s ${ANIMATION.EASING}, clip-path 0.33s ${ANIMATION.EASING}`,
});

const LABELS_COLUMN_WIDTH = 26;
const MUTE_COLUMN_WIDTH_DESKTOP = 18;
const PAGE_HEADER_HEIGHT_DESKTOP = TOKENS.CONTROL.SIZE;
const PAGE_HEADER_TITLE_HEIGHT = 18;
const PAGE_HEADER_LINE_GAP = TOKENS.SPACING.X4;
const MUTE_COLUMN_WIDTH_NARROW = 36;

const PAGE_HEADER_HEIGHT_NARROW = TOKENS.CONTROL.TOUCH_SIZE + PAGE_HEADER_LINE_GAP + PAGE_HEADER_TITLE_HEIGHT;
const CONTENT_COLUMN_GAP = 4;
// The toolbar bleeds this far past the content columns so its space at the
// sides matches the space above it. The rows keep the card's 18px padding.
const TOOLBAR_EDGE_BLEED = 6;

const toolbarBleed = (isNarrow: boolean) => (isNarrow ? 0 : TOOLBAR_EDGE_BLEED);

const container: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  width: "100%",
  minWidth: 0,
  position: "relative",
  userSelect: "none",
};

const root: CSSProperties = {
  ...container,
  outline: "none",
};

const contentRow: CSSProperties = {
  display: "grid",
  gridTemplateColumns: `${LABELS_COLUMN_WIDTH}px minmax(0, 1fr) ${MUTE_COLUMN_WIDTH}`,
  columnGap: CONTENT_COLUMN_GAP,
  width: "100%",
  alignItems: "start",
  position: "relative",
};

const contentWrapper = (
  isNarrow: boolean,
  rowLines: number,
): CSSProperties & Record<`--${string}`, string | number> => ({
  display: "flex",
  flexDirection: "column",
  minHeight: 0,
  "--drums-row-lines": rowLines,
  "--drums-page-header-height": `${isNarrow ? PAGE_HEADER_HEIGHT_NARROW : PAGE_HEADER_HEIGHT_DESKTOP}px`,
  "--drums-mute-column-width": `${isNarrow ? MUTE_COLUMN_WIDTH_NARROW : MUTE_COLUMN_WIDTH_DESKTOP}px`,
});

const labelsHeader: CSSProperties = {
  height: PAGE_HEADER_HEIGHT,
  marginBottom: HEADER_MARGIN_BOTTOM,
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-start",
};

const labelsViewport: CSSProperties = {
  width: "100%",
  overflow: "hidden",
  position: "relative",
};

const muteControlsViewport: CSSProperties = {
  width: "100%",
  overflow: "hidden",
  position: "relative",
};

const muteHeader: CSSProperties = {
  height: PAGE_HEADER_HEIGHT,
  marginBottom: HEADER_MARGIN_BOTTOM,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const pageContent: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 0,
  width: "100%",
};

// Phones wrap the title onto its own line under the buttons.
const pageHeader = (isNarrow: boolean): CSSProperties => ({
  display: "flex",
  flexWrap: isNarrow ? "wrap" : "nowrap",
  rowGap: isNarrow ? PAGE_HEADER_LINE_GAP : undefined,
  alignItems: "center",
  justifyContent: "space-between",
  height: PAGE_HEADER_HEIGHT,
  paddingLeft: 0,
  marginBottom: HEADER_MARGIN_BOTTOM,
  // Bleed the toolbar over the (empty) labels and mute column header areas, plus
  // a little past the content edge, so it sits at a slightly tighter inset than
  // the rows below.
  marginLeft: -(LABELS_COLUMN_WIDTH + CONTENT_COLUMN_GAP + toolbarBleed(isNarrow)),
  marginRight: `calc(-1 * (${MUTE_COLUMN_WIDTH} + ${CONTENT_COLUMN_GAP + toolbarBleed(isNarrow)}px))`,
  // The toolbar bleeds over the mute column; keep it above so its right-most
  // control (the layout toggle) stays fully clickable instead of being covered
  // by the mute column that paints later in the grid.
  position: "relative",
  zIndex: 1,
});

const pageHeaderControls: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: TOKENS.SPACING.X2,
  flexShrink: 0,
};

const pageHeaderLabel: CSSProperties = {
  fontSize: TYPOGRAPHY.SIZE_BASE,
  lineHeight: "18px",
  color: UI.TEXT_SECONDARY,
  display: "inline-flex",
  alignItems: "center",
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  userSelect: "none",
};

const pageHeaderMain: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: TOKENS.SPACING.X3,
  minWidth: 0,
};

const pageHeaderButtons: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: TOKENS.SPACING.X2,
  flexShrink: 0,
};

const pageHeaderText = (isNarrow: boolean): CSSProperties => ({
  display: "flex",
  alignItems: "baseline",
  gap: 6,
  minWidth: 0,
  ...(isNarrow ? { flexBasis: "100%" } : {}),
});

const pageHeaderMeta: CSSProperties = {
  fontSize: 11,
  color: UI.TEXT_SECONDARY,
  opacity: 0.7,
  lineHeight: 1,
  whiteSpace: "nowrap",
  flexShrink: 0,
};

const pageHeaderSpacer: CSSProperties = {
  height: PAGE_HEADER_HEIGHT,
  marginBottom: HEADER_MARGIN_BOTTOM,
  flexShrink: 0,
};

const pageNotes: CSSProperties = {
  paddingTop: 4,
  paddingBottom: "var(--card-gap, 4px)",
  paddingLeft: 0,
  color: UI.TEXT_SECONDARY,
  fontSize: 12.5,
  lineHeight: 1.55,
};

const pageStack: CSSProperties = {
  display: "grid",
  width: "100%",
  minWidth: 0,
};

const pageStackActive: CSSProperties = {
  gridColumn: 1,
  gridRow: 1,
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
};

const pageStackGhost: CSSProperties = {
  ...pageStackActive,
  visibility: "hidden",
  pointerEvents: "none",
};

const pageViewport: CSSProperties = {
  width: "100%",
  paddingLeft: 0,
  boxSizing: "border-box",
  position: "relative",
};

const stepsColumn: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
  position: "relative",
};

export const styles = {
  container,
  contentRow,
  contentWrapper,
  labelsHeader,
  labelsViewport,
  muteControlsViewport,
  muteHeader,
  pageContent,
  pageHeader,
  pageHeaderButtons,
  pageHeaderControls,
  pageHeaderLabel,
  pageHeaderMain,
  pageHeaderMeta,
  pageHeaderSpacer,
  pageHeaderText,
  pageNotes,
  pageStack,
  pageStackActive,
  pageStackGhost,
  pageViewport,
  root,
  rowAccordion,
  rowAccordionInner,
  stepsColumn,
};
