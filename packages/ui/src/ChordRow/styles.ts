import type { CSSProperties } from "react";
import { CHORD_CELL_HEIGHT } from "../ChordCell/index.ts";
import { TOKENS } from "../TOKENS.ts";

const LINE = 2;

const row = (shares: number[]): CSSProperties => ({
  position: "relative",
  display: "grid",
  gridTemplateColumns: shares.map((share) => `minmax(0, ${share}fr)`).join(" "),
});

const playhead = (from: number, width: number): CSSProperties => ({
  position: "absolute",
  top: CHORD_CELL_HEIGHT - LINE,
  left: `${from * 100}%`,
  width: `${width * 100}%`,
  height: LINE,
  background: TOKENS.COLORS.UI.TEXT_PRIMARY,
  pointerEvents: "none",
});

export const styles = { row, playhead };
