import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";

const { UI } = TOKENS.COLORS;

const container: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 5,
  cursor: "ns-resize",
  userSelect: "none",
  WebkitUserSelect: "none",
  WebkitTouchCallout: "none",
  touchAction: "none",
};

const label: CSSProperties = {
  fontSize: 10,
  fontWeight: 600,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: UI.TEXT_SECONDARY,
};

const hint: CSSProperties = {
  marginTop: -3,
  minHeight: 14,
  fontSize: 10,
  lineHeight: 1.4,
  textAlign: "center",
  color: UI.TEXT_SECONDARY,
};

const centerLabel: CSSProperties = {
  fill: UI.TEXT_SECONDARY,
  fontSize: 12,
  fontWeight: 700,
  lineHeight: 1,
  pointerEvents: "none",
  textAnchor: "middle",
  dominantBaseline: "central",
  userSelect: "none",
};

export const styles = {
  centerLabel,
  container,
  hint,
  label,
};
