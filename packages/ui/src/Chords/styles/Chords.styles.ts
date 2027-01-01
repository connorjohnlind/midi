import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";
import { getAccentPalette } from "../../utils/accent.ts";

const { UI } = TOKENS.COLORS;
const { ANIMATION, SPACING, TYPOGRAPHY } = TOKENS;

const root: CSSProperties = {
  gridColumn: "1 / -1",
  display: "flex",
  flexDirection: "column",
  gap: SPACING.X1,
  width: "100%",
  minWidth: 0,
  // The few songs with a bar too full for a phone scroll sideways.
  overflowX: "auto",
};

const feel: CSSProperties = {
  alignSelf: "flex-end",
  color: UI.TEXT_SECONDARY,
  fontFamily: "inherit",
  fontSize: TYPOGRAPHY.SIZE_XS,
  fontWeight: TYPOGRAPHY.WEIGHT_SEMIBOLD,
  lineHeight: 1,
};

/** As wide as its beats, but never too narrow for its chords. */
const row = (barBeats: number[]): CSSProperties => ({
  display: "grid",
  gridTemplateColumns: barBeats.map((beats) => `minmax(min-content, ${Math.max(1, beats)}fr)`).join(" "),
  width: "100%",
  minWidth: 0,
});

const bar = (isLast: boolean): CSSProperties => ({
  display: "flex",
  borderRight: isLast ? `1px solid ${UI.BORDER_HOVER}` : undefined,
});

/** As wide as it is long, but never too narrow for its text. */
const item = (beats: number): CSSProperties => ({ flex: `${beats} 1 0`, minWidth: "max-content" });

/** Lighter than the line that starts a bar. */
const midBar: CSSProperties = { borderLeftColor: UI.BORDER };

const rest = (isActive: boolean, accentColor?: string): CSSProperties => {
  const palette = getAccentPalette(accentColor);
  return {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderLeft: `1px solid ${UI.BORDER_HOVER}`,
    background: isActive ? palette.accentBg : "none",
    color: isActive ? palette.accent : UI.TEXT_SECONDARY,
    transition: `color ${ANIMATION.SNAP}`,
  };
};

// Tie arc leading into a chord carried across the barline.
const tie: CSSProperties = {
  marginRight: 1,
  verticalAlign: "middle",
};

export const styles = { root, feel, row, bar, item, midBar, rest, tie };
