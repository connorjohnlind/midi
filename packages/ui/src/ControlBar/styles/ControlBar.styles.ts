import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";

const { SPACING } = TOKENS;

const group: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: `var(--control-gap, ${SPACING.X3}px)`,
  minWidth: 0,
};

const bar = (isNarrow: boolean): CSSProperties => ({
  ...group,
  justifyContent: "space-between",
  // Less than between the controls, so the narrowest phones keep one line.
  ...(isNarrow && { gap: SPACING.X1 }),
});

const end: CSSProperties = { ...group, flexShrink: 0 };

const readout: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: SPACING.X3,
  minWidth: 0,
};

export const styles = { bar, end, group, readout };
