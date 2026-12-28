import type { CSSProperties } from "react";
import { TOKENS } from "../TOKENS.ts";
import { getAccentPalette } from "../utils/accent.ts";

const BORDER_RADIUS = 12;
const PADDING = 12;
const { ANIMATION } = TOKENS;
const { UI } = TOKENS.COLORS;

const panel = (
  hovered: boolean,
  focused: boolean,
  paddingX: number,
  borderless: boolean,
  accentColor?: string,
): CSSProperties => ({
  padding: borderless ? 0 : `${PADDING}px ${paddingX}px`,
  background: UI.SURFACE,
  border: `1px solid ${
    borderless
      ? "transparent"
      : focused
        ? getAccentPalette(accentColor).accentBorderStrong
        : hovered
          ? UI.CARD_BORDER_HOVER
          : UI.CARD_BORDER
  }`,
  borderRadius: borderless ? 0 : BORDER_RADIUS,
  transition: `border-color ${ANIMATION.BASE}`,
  color: "inherit",
  cursor: focused ? "default" : "pointer",
  outline: "none",
  width: "100%",
  minWidth: 0,
  boxSizing: "border-box",
});

// An upright phone has no room for boxes: a panel becomes a section above a line.
const flat: CSSProperties = {
  background: "transparent",
  border: "none",
  borderBottom: `1px solid ${UI.BORDER}`,
  borderRadius: 0,
  padding: "var(--section-space) 0",
  overflow: "visible",
};

export const styles = { flat, panel };
