import type { CSSProperties } from "react";
import { TOKENS } from "../TOKENS.ts";
import type { StepLevel } from "./types.ts";

const { UI } = TOKENS.COLORS;
const RADIUS = 7;
const RADIUS_SMALL = 4;
const FILL_MS = 560;
const EMPTY_MS = 100;

/** The fill of each step level. */
export const getStepFills = (accentColor?: string): Record<StepLevel, string> =>
  accentColor
    ? {
        ghost: `color-mix(in srgb, ${accentColor} 24%, transparent)`,
        soft: `color-mix(in srgb, ${accentColor} 24%, transparent)`,
        normal: `color-mix(in srgb, ${accentColor} 48%, transparent)`,
        accent: accentColor,
        overdrive: `color-mix(in srgb, ${accentColor} 82%, white)`,
      }
    : {
        ghost: `rgba(${UI.ACCENT_RGB}, 0.25)`,
        soft: `rgba(${UI.ACCENT_RGB}, 0.25)`,
        normal: `rgba(${UI.ACCENT_RGB}, 0.48)`,
        accent: UI.ACCENT,
        overdrive: UI.ACCENT_HOVER,
      };

const radius = (isSmall: boolean) => (isSmall ? RADIUS_SMALL : RADIUS);

const outline = (
  isSmall: boolean,
  isGhost: boolean,
  height: number | string,
  color: string,
  opacity: number,
): CSSProperties => ({
  position: "relative",
  flexShrink: 0,
  width: isGhost ? height : "100%",
  height,
  borderRadius: radius(isSmall),
  outline: `1.5px solid ${color}`,
  outlineOffset: "-1.5px",
  transform: "scale(1)",
  transformOrigin: "center",
  transition: "outline-color 100ms ease, opacity 100ms ease",
  opacity,
});

const fill = (
  isSmall: boolean,
  background: string,
  shift?: string,
  transition: "none" | "empty" | "fill" = "fill",
): CSSProperties => {
  const ms = transition === "empty" ? EMPTY_MS : FILL_MS;
  return {
    position: "absolute",
    inset: 0,
    borderRadius: radius(isSmall),
    background,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transform: shift,
    transition: transition === "none" ? "none" : `background ${ms}ms ease, transform ${ms}ms ease`,
  };
};

const row = (columns: number, muted: boolean): CSSProperties => ({
  display: "grid",
  gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
  gap: "clamp(3px, 0.8vw, 4px)",
  opacity: muted ? 0.35 : 1,
});

export const styles = { fill, outline, row };
