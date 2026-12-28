import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";
import {
  HEADER_MARGIN_BOTTOM,
  MICROTIMING_LABEL_HEIGHT,
  PAGE_HEADER_HEIGHT,
  ROW_TOTAL_HEIGHT,
} from "./styleConstants.ts";

const iconOverlaySlash: CSSProperties = {
  display: "block",
  pointerEvents: "none",
  position: "absolute",
  inset: 0,
  transform: "scaleX(-1)",
};

const iconOverlayWrap: CSSProperties = {
  position: "relative",
  display: "inline-flex",
};

const rowRevealIconStatic: CSSProperties = {
  display: "block",
  pointerEvents: "none",
};

const rowLayoutToggleChevron = (open: boolean): CSSProperties => ({
  display: "block",
  // Right chevron when collapsed, rotated down when expanded — the standard
  // disclosure direction. Uses the Expander component's chevron timing (0.33s).
  transform: open ? "rotate(90deg)" : "rotate(0deg)",
  transition: `transform 0.33s ${TOKENS.ANIMATION.EASING}`,
  pointerEvents: "none",
});

const rowRevealIcon = (hovered: boolean, color: string): CSSProperties => ({
  color,
  opacity: hovered ? 1 : 0.65,
  transition: "opacity 100ms ease, color 100ms ease",
  pointerEvents: "none",
});

const rowRevealLayer = (hasPageHeader: boolean): CSSProperties => ({
  position: "absolute",
  left: -12,
  right: 0,
  top: hasPageHeader ? `calc(${PAGE_HEADER_HEIGHT} + ${HEADER_MARGIN_BOTTOM}px)` : 0,
  // Flex column of per-row accordion slots that mirror the rows, so the reveal
  // buttons track the expand/collapse animation instead of staying put.
  display: "flex",
  flexDirection: "column",
  pointerEvents: "none",
  zIndex: 2,
});

const rowRevealSlot: CSSProperties = {
  position: "relative",
  height: ROW_TOTAL_HEIGHT,
};

const rowRevealTarget = (hasMicrotiming: boolean): CSSProperties => ({
  position: "absolute",
  inset: 0,
  border: "none",
  background: "transparent",
  padding: 0,
  margin: 0,
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  transform: hasMicrotiming ? `translateY(calc(${MICROTIMING_LABEL_HEIGHT} / 2))` : undefined,
  pointerEvents: "auto",
});

export const styles = {
  iconOverlaySlash,
  iconOverlayWrap,
  rowLayoutToggleChevron,
  rowRevealIcon,
  rowRevealIconStatic,
  rowRevealLayer,
  rowRevealSlot,
  rowRevealTarget,
};
