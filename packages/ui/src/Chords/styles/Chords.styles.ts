import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";
import { getAccentPalette } from "../../utils/accent.ts";

const { UI } = TOKENS.COLORS;
const { ANIMATION, TYPOGRAPHY } = TOKENS;

const CHORD_HEIGHT = 20;
const BAR_LINE_HEIGHT = 18;
const CHORD_HEIGHT_NARROW = 32;
const chordHeight = (isNarrow: boolean) => (isNarrow ? CHORD_HEIGHT_NARROW : CHORD_HEIGHT);

// The tap targets are taller than the bar lines, so on a phone the rows reach
// into the gaps around them and the bar lines keep the shared gap.
const root = (isNarrow: boolean): CSSProperties => ({
  gridColumn: "1 / -1",
  marginBlock: isNarrow ? (BAR_LINE_HEIGHT - CHORD_HEIGHT_NARROW) / 2 : 0,
  display: "flex",
  flexDirection: "column",
  gap: "var(--card-gap, 4px)",
  width: "100%",
  minWidth: 0,
});

const feel: CSSProperties = {
  alignSelf: "flex-end",
  color: UI.TEXT_SECONDARY,
  fontFamily: "inherit",
  fontSize: TYPOGRAPHY.SIZE_XS,
  fontWeight: TYPOGRAPHY.WEIGHT_SEMIBOLD,
  lineHeight: 1,
};

const row = (barBeats: number[]): CSSProperties => ({
  display: "grid",
  gridTemplateColumns: barBeats.map((beats) => `${Math.max(1, beats)}fr`).join(" "),
  width: "100%",
  minWidth: 0,
});

const bar = (empty: boolean): CSSProperties => ({
  position: "relative",
  minHeight: 18,
  boxSizing: "border-box",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-evenly",
  opacity: empty ? 0.45 : 1,
  overflow: "visible",
});

const barLine = (left: number): CSSProperties => ({
  position: "absolute",
  left: `${left}%`,
  top: "50%",
  transform: "translateY(-50%)",
  height: BAR_LINE_HEIGHT,
  width: 1,
  background: UI.CARD_BORDER,
  opacity: 0.95,
  pointerEvents: "none",
  zIndex: 0,
});

const chord = (active: boolean, hovered: boolean, isNarrow: boolean, accentColor?: string): CSSProperties => {
  const palette = getAccentPalette(accentColor);
  const interactive = hovered;

  return {
    position: "relative",
    height: chordHeight(isNarrow),
    display: "inline-flex",
    alignItems: "center",
    padding: isNarrow ? "0 6px" : "0 2px",
    border: 0,
    borderRadius: 3,
    background: "transparent",
    color: active ? palette.accent : interactive ? UI.TEXT_PRIMARY : UI.TEXT_SECONDARY,
    cursor: "pointer",
    fontFamily: 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif',
    fontSize: isNarrow ? TYPOGRAPHY.SIZE_LG : TYPOGRAPHY.SIZE_SM,
    fontWeight: active || interactive ? TYPOGRAPHY.WEIGHT_BOLD : TYPOGRAPHY.WEIGHT_SEMIBOLD,
    lineHeight: 1,
    textDecoration: "none",
    transition: `color ${ANIMATION.SNAP}`,
    userSelect: "none",
  };
};

const repeat = (active: boolean, hovered: boolean, isNarrow: boolean, accentColor?: string): CSSProperties => {
  const palette = getAccentPalette(accentColor);
  const interactive = hovered;

  return {
    position: "absolute",
    inset: 0,
    height: chordHeight(isNarrow),
    margin: "auto",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: 0,
    background: "transparent",
    color: active ? palette.accent : interactive ? UI.TEXT_PRIMARY : UI.CARD_BORDER,
    cursor: "pointer",
    fontFamily: "inherit",
    fontSize: TYPOGRAPHY.SIZE_MD,
    fontWeight: active || interactive ? TYPOGRAPHY.WEIGHT_SEMIBOLD : TYPOGRAPHY.WEIGHT_NORMAL,
    lineHeight: 1,
    textDecoration: "none",
    transition: `color ${ANIMATION.SNAP}`,
    userSelect: "none",
    zIndex: 1,
  };
};

const rest = (active: boolean, accentColor?: string): CSSProperties => {
  const palette = getAccentPalette(accentColor);
  return {
    display: "inline-flex",
    alignItems: "center",
    color: active ? palette.accent : UI.CARD_BORDER,
    transition: `color ${ANIMATION.SNAP}`,
    verticalAlign: "middle",
  };
};

const label: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  height: "100%",
  whiteSpace: "nowrap",
};

// Staccato dot above a short chord; anchored to the button's relative position.
const staccato = (isNarrow: boolean): CSSProperties => ({
  position: "absolute",
  top: (chordHeight(isNarrow) - CHORD_HEIGHT) / 2,
  left: "50%",
  transform: "translateX(-50%)",
  width: 3,
  height: 3,
  borderRadius: "50%",
  backgroundColor: "currentColor",
  pointerEvents: "none",
});

// Augmentation dot for dotted-duration chords; inherits the chord's color.
const dot: CSSProperties = {
  alignSelf: "center",
  width: 3,
  height: 3,
  marginLeft: 2,
  borderRadius: "50%",
  backgroundColor: "currentColor",
  flex: "0 0 auto",
};

// Tie arc leading into a chord carried across the barline.
const tie: CSSProperties = {
  alignSelf: "center",
  marginRight: 1,
  flex: "0 0 auto",
};

const subscript: CSSProperties = {
  display: "inline-block",
  flex: "0 0 auto",
  fontSize: "0.72em",
  lineHeight: 1,
  position: "relative",
  top: "0.14em",
  verticalAlign: "baseline",
};

export const styles = {
  root,
  feel,
  row,
  bar,
  barLine,
  chord,
  repeat,
  rest,
  label,
  dot,
  staccato,
  tie,
  subscript,
};
