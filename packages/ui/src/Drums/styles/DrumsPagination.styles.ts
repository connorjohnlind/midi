import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";

const SPACING = TOKENS.SPACING;

const pagination: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: SPACING.X2,
  boxSizing: "border-box",
  paddingTop: SPACING.X3,
  paddingInline: 0,
  minWidth: 0,
  overflowX: "hidden",
  width: "100%",
};

const paginationStrip: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: SPACING.X2,
  flex: "1 1 auto",
  minWidth: 0,
  overflowX: "auto",
  overflowY: "hidden",
  scrollBehavior: "smooth",
  scrollbarWidth: "none",
  justifyContent: "flex-start",
  paddingInline: 0,
  paddingBlock: 1,
};

const paginationStripFit: CSSProperties = {
  ...paginationStrip,
  flex: "0 1 auto",
  maxWidth: "100%",
};

export const styles = {
  pagination,
  paginationStrip,
  paginationStripFit,
};
