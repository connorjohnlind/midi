import { type KeyboardEvent, type PointerEvent, useRef } from "react";
import { getAccentPalette } from "../utils/accent.ts";
import { Cap } from "./Cap.tsx";
import type { KnobProps } from "./types.ts";
import { styles } from "./styles/Knob.styles.ts";
import { DEFAULT_SIZE, DRAG_SCALE, KEY_STEP, PIXELS_PER_TURN } from "./CONSTANTS.ts";

/** Drag up or down, or use the arrow keys. A double-tap resets it. */
export const Knob = (props: KnobProps) => {
  const { centerLabel, label, hint, value, size = DEFAULT_SIZE, accentColor, showLabel = true } = props;
  const startY = useRef(0);
  const startVal = useRef(0);
  const palette = getAccentPalette(accentColor);

  const set = (next: number) => props.onChange?.(Math.round(Math.max(0, Math.min(1, next)) * 100) / 100);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    startY.current = e.clientY;
    startVal.current = value;
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.buttons === 0) return;
    const moved = startY.current - e.clientY;
    if (!props.onTurn) {
      set(startVal.current + moved / DRAG_SCALE);
      return;
    }
    const steps = Math.trunc(moved / PIXELS_PER_TURN);
    if (!steps) return;
    startY.current -= steps * PIXELS_PER_TURN;
    props.onTurn(steps);
  };

  const onDoubleClick = () => {
    if (props.onTurn) props.onReset?.();
    else if (props.start !== undefined) set(props.start);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const steps = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!steps) return;
    e.preventDefault();
    if (props.onTurn) props.onTurn(steps);
    else set(value + steps * KEY_STEP);
  };

  return (
    <div
      style={styles.container}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      tabIndex={0}
      role="slider"
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      aria-valuetext={hint ?? centerLabel}
      aria-label={label}
      title={label}
    >
      <Cap value={value} size={size} text={centerLabel} color={palette.accentHover} />
      {showLabel && <span style={styles.label}>{label}</span>}
      {hint !== undefined && <span style={styles.hint}>{hint}</span>}
    </div>
  );
};

Knob.displayName = "Knob";
