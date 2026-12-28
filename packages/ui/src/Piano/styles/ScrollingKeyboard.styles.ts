import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";

const { UI } = TOKENS.COLORS;

const root: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "var(--text-space)",
  minWidth: 0,
};

const scroller: CSSProperties = {
  overflowX: "auto",
  overflowY: "hidden",
  overscrollBehaviorX: "contain",
  marginInline: "calc(-1 * var(--page-gutter))",
};

const track = (minWidth: number): CSSProperties => ({
  width: "100%",
  minWidth,
});

const map: CSSProperties = {
  position: "relative",
  height: 6,
  borderRadius: 4,
  background: UI.SURFACE_HOVER,
  overflow: "hidden",
};

const mapWindow: CSSProperties = {
  position: "absolute",
  top: 0,
  bottom: 0,
  left: 0,
  width: "100%",
  borderRadius: 4,
  background: UI.BORDER_HOVER,
};

const mapKey = (position: number, accentColor: string): CSSProperties => ({
  position: "absolute",
  top: 1,
  bottom: 1,
  left: `calc(${position * 100}% - 2px)`,
  width: 4,
  borderRadius: 2,
  background: accentColor,
});

export const styles = { map, mapKey, mapWindow, root, scroller, track };
