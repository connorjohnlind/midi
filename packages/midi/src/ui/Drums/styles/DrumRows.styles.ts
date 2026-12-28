import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";
import {
  MICROTIMING_LABEL_HEIGHT,
  ROW_LINE_GAP,
  ROW_TOTAL_HEIGHT,
  STEP_HEIGHT_NORMAL,
  STEP_HIDE_ANIMATION_NAME,
  STEP_REVEAL_ANIMATION_NAME,
} from "./styleConstants.ts";

const UI = TOKENS.COLORS.UI;
const ANIMATION = TOKENS.ANIMATION;

const innerLabel: CSSProperties = {
  fontSize: 9,
  fontWeight: 800,
  fontFamily: 'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
  color: UI.TEXT_PRIMARY,
  lineHeight: 1,
  letterSpacing: 0,
  fontVariantNumeric: "tabular-nums",
  userSelect: "none",
};

const labelTextSlot: CSSProperties = {
  height: STEP_HEIGHT_NORMAL,
  width: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-start",
  flexShrink: 0,
};

const microtimingLabel: CSSProperties = {
  fontSize: 7,
  fontWeight: 700,
  color: UI.TEXT_SECONDARY,
  lineHeight: "10px",
  height: MICROTIMING_LABEL_HEIGHT,
  letterSpacing: 0,
  whiteSpace: "nowrap",
  flexShrink: 0,
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "center",
};

const stepColumn: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  flex: 1,
  minWidth: 0,
};

const steps: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 4,
  width: "100%",
  minWidth: 0,
};

const stepLines: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: ROW_LINE_GAP,
  flex: 1,
  minWidth: 0,
};

const stepSlot: CSSProperties = {
  width: "100%",
  height: STEP_HEIGHT_NORMAL,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const divider = (hasMicrotiming: boolean, opacity = 1): CSSProperties => ({
  width: 1,
  height: STEP_HEIGHT_NORMAL,
  background: UI.BORDER,
  flexShrink: 0,
  margin: "0 4px",
  marginTop: hasMicrotiming ? MICROTIMING_LABEL_HEIGHT : 0,
  opacity,
  transition: "opacity 100ms ease",
});

const instrumentLabel = (hidden = false, hovered = false, missing = false): CSSProperties => ({
  width: 26,
  fontSize: 11,
  lineHeight: 1,
  fontWeight: 600,
  color: hidden ? (hovered ? UI.TEXT_PRIMARY : UI.TEXT_MUTED) : missing ? UI.TEXT_MUTED : UI.TEXT_SECONDARY,
  flexShrink: 0,
  fontVariantNumeric: "tabular-nums",
  transition: `color ${ANIMATION.FAST}`,
});

const labelRow = (hidden = false, hovered = false, missing = false): CSSProperties => ({
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  height: ROW_TOTAL_HEIGHT,
  opacity: hidden ? (hovered ? 0.46 : 0.22) : missing ? 0.35 : 1,
  transition: `opacity ${ANIMATION.FAST}`,
});

const labelSpacer = (hasMicrotiming: boolean): CSSProperties => ({
  height: hasMicrotiming ? MICROTIMING_LABEL_HEIGHT : 0,
  width: "100%",
  flexShrink: 0,
});

const stepsRowContent = (
  hidden = false,
  hovered = false,
  variationDivider = false,
  missing = false,
): CSSProperties => ({
  display: "flex",
  alignItems: "center",
  height: ROW_TOTAL_HEIGHT,
  opacity: hidden ? (hovered ? 0.46 : 0.22) : missing ? 0.35 : 1,
  backgroundImage: variationDivider ? `linear-gradient(${UI.BORDER}, ${UI.BORDER})` : "none",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "0 6px",
  backgroundSize: "100% 1px",
  transition: `opacity ${ANIMATION.FAST}`,
});

const stepRevealEntrance: CSSProperties = {
  // `both` holds the `from` frame until the first paint and the `to` frame
  // after, so the freshly mounted fill never flashes its final state before
  // (or after) the pop animation.
  animation: `${STEP_REVEAL_ANIMATION_NAME} ${ANIMATION.SLIDE} ${ANIMATION.EASING} both`,
};

const stepRevealExit: CSSProperties = {
  animation: `${STEP_HIDE_ANIMATION_NAME} ${ANIMATION.SLIDE} ${ANIMATION.EASING} both`,
};

export const styles = {
  divider,
  innerLabel,
  instrumentLabel,
  labelRow,
  labelSpacer,
  labelTextSlot,
  microtimingLabel,
  stepColumn,
  stepRevealEntrance,
  stepRevealExit,
  stepLines,
  steps,
  stepsRowContent,
  stepSlot,
};
