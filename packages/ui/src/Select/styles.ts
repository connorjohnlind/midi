import type { CSSProperties } from "react";
import { TOKENS } from "../TOKENS.ts";

const { UI } = TOKENS.COLORS;
const { CONTROL, SPACING, TYPOGRAPHY } = TOKENS;
const ARROW = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0h10L5 6z' fill='${encodeURIComponent(UI.TEXT_SECONDARY)}'/%3E%3C/svg%3E")`;

const root: CSSProperties = {
  display: "grid",
  gap: SPACING.X1,
  minWidth: 0,
};

const label: CSSProperties = {
  color: UI.TEXT_SECONDARY,
  fontSize: TYPOGRAPHY.SIZE_SM,
  fontWeight: TYPOGRAPHY.WEIGHT_SEMIBOLD,
};

const select = (disabled?: boolean): CSSProperties => ({
  appearance: "none",
  width: "100%",
  minWidth: 0,
  height: CONTROL.SIZE,
  padding: `0 28px 0 ${SPACING.X3}px`,
  border: `1px solid ${UI.CARD_BORDER}`,
  borderRadius: CONTROL.BORDER_RADIUS,
  background: `${ARROW} no-repeat right 11px center ${UI.SURFACE}`,
  color: UI.TEXT_PRIMARY,
  fontFamily: "inherit",
  fontSize: CONTROL.FONT_SIZE,
  textOverflow: "ellipsis",
  opacity: disabled ? 0.45 : 1,
});

export const styles = { label, root, select };
