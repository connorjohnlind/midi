import type { CSSProperties } from "react";
import { TOKENS } from "../../TOKENS.ts";
import { getAccentPalette } from "../../utils/accent.ts";
import type { ButtonProps } from "../types.ts";

const PADDING = "8px 14px";

const { UI } = TOKENS.COLORS;
const { CONTROL, ANIMATION } = TOKENS;

export const styles = {
  button: (
    mode: NonNullable<ButtonProps["mode"]>,
    variant: NonNullable<ButtonProps["variant"]>,
    hovered: boolean,
    focused: boolean,
    active: boolean,
    accentColor?: string,
    disabled?: boolean,
  ): CSSProperties => {
    const palette = getAccentPalette(accentColor);
    const hoveredInteractive = hovered && !disabled;
    const focusedInteractive = focused && !disabled;
    const visuallyInteractive = hoveredInteractive || focusedInteractive;
    if (mode === "icon") {
      return {
        width: CONTROL.SIZE,
        height: CONTROL.SIZE,
        minWidth: CONTROL.SIZE,
        background: active ? palette.accentBg : hoveredInteractive ? UI.SURFACE_HOVER : UI.SURFACE,
        border: `1px solid ${
          active ? palette.accentBorder : visuallyInteractive ? UI.CARD_BORDER_HOVER : UI.CARD_BORDER
        }`,
        borderRadius: CONTROL.BORDER_RADIUS,
        color: active ? palette.accent : hoveredInteractive ? UI.TEXT_PRIMARY : UI.TEXT_SECONDARY,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 15,
        fontWeight: 600,
        padding: 0,
        margin: 0,
        lineHeight: 1,
        cursor: disabled ? "not-allowed" : "pointer",
        fontFamily: "inherit",
        flexShrink: 0,
        position: "relative",
        opacity: disabled ? 0.45 : 1,
        transition: `background ${ANIMATION.SNAP}, border-color ${ANIMATION.SNAP}, color ${ANIMATION.SNAP}, opacity ${ANIMATION.SNAP}`,
        touchAction: "manipulation" as const,
      };
    }

    if (mode === "pagination") {
      return {
        minWidth: CONTROL.SIZE,
        height: CONTROL.SIZE,
        padding: `0 ${TOKENS.SPACING.X2}px`,
        background: active ? palette.accentBg : hoveredInteractive ? UI.SURFACE_HOVER : UI.SURFACE,
        border: `1px solid ${
          active ? palette.accentBorder : visuallyInteractive ? UI.CARD_BORDER_HOVER : UI.CARD_BORDER
        }`,
        borderRadius: CONTROL.BORDER_RADIUS,
        color: active ? palette.accent : visuallyInteractive ? UI.TEXT_PRIMARY : UI.TEXT_SECONDARY,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 14,
        fontWeight: 600,
        cursor: disabled ? "not-allowed" : "pointer",
        fontFamily: "inherit",
        lineHeight: 1,
        whiteSpace: "nowrap",
        flexShrink: 0,
        position: "relative",
        opacity: disabled ? 0.45 : 1,
        transition: `background ${ANIMATION.SNAP}, border-color ${ANIMATION.SNAP}, color ${ANIMATION.SNAP}, opacity ${ANIMATION.SNAP}`,
        touchAction: "manipulation" as const,
      };
    }

    const isPrimary = variant === "primary";
    return {
      background: isPrimary
        ? hoveredInteractive
          ? `color-mix(in srgb, ${palette.accent} 85%, transparent)`
          : `color-mix(in srgb, ${palette.accent} 70%, transparent)`
        : hoveredInteractive
          ? UI.SURFACE_HOVER
          : "transparent",
      border: isPrimary
        ? "none"
        : `1px solid ${
            focusedInteractive
              ? palette.accentBorderStrong
              : visuallyInteractive
                ? UI.CARD_BORDER_HOVER
                : UI.CARD_BORDER
          }`,
      borderRadius: CONTROL.BORDER_RADIUS,
      padding: PADDING,
      minHeight: CONTROL.SIZE,
      color: UI.TEXT_PRIMARY,
      fontSize: CONTROL.FONT_SIZE,
      cursor: disabled ? "not-allowed" : "pointer",
      fontFamily: "inherit",
      flexShrink: 0,
      position: "relative",
      opacity: disabled ? 0.5 : 1,
      transition: `background ${ANIMATION.FAST}, border-color ${ANIMATION.FAST}, color ${ANIMATION.FAST}, opacity ${ANIMATION.FAST}`,
    };
  },

  content: (hidden = false): CSSProperties => ({
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    opacity: hidden ? 0 : 1,
  }),

  loadingOverlay: {
    position: "absolute",
    inset: 0,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
  } as CSSProperties,
};
