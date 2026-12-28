import { TOKENS } from "../TOKENS.ts";
import { getStepFills, styles } from "./styles.ts";
import type { StepCellProps } from "./types.ts";

const { UI } = TOKENS.COLORS;
const DEFAULT_HEIGHT = 36;
const SMALL_HEIGHT = 24;

/** One step of a sequencer or drum machine. */
export const StepCell = ({
  level,
  muted = false,
  current = false,
  height = DEFAULT_HEIGHT,
  accentColor,
  shift,
  opacity = 1,
  outlineColor = muted && level ? UI.TEXT_SECONDARY : UI.BORDER,
  fillStyle,
  outlineRef,
  children,
}: StepCellProps) => {
  const isGhost = level === "ghost";
  const isSmall = isGhost || (typeof height === "number" && height <= SMALL_HEIGHT);
  const fills = getStepFills(accentColor);
  const background =
    muted || !level ? (current ? UI.SURFACE_RAISED : "transparent") : fills[current ? "accent" : level];

  return (
    <div ref={outlineRef} style={styles.outline(isSmall, isGhost, height, outlineColor, opacity)}>
      <div
        style={{
          ...styles.fill(isSmall, background, shift, current ? "none" : level ? "fill" : "empty"),
          ...fillStyle,
        }}
      >
        {children}
      </div>
    </div>
  );
};

StepCell.displayName = "StepCell";
