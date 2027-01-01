import { type KeyboardEvent, type PointerEvent, useRef } from "react";
import { TOKENS } from "../TOKENS.ts";
import { getAccentPalette } from "../utils/accent.ts";
import { Cap } from "./Cap.tsx";
import type { KnobProps } from "./types.ts";
import { styles } from "./styles/Knob.styles.ts";
import {
  DEFAULT_SIZE,
  DRAG_SCALE,
  KEY_STEP,
  PIXELS_PER_TURN,
  START_DEG,
  STROKE_WIDTH,
  SWEEP_DEG,
} from "./CONSTANTS.ts";

const { UI } = TOKENS.COLORS;

const toXY = (cx: number, cy: number, r: number, deg: number) => ({
  x: cx + r * Math.cos((deg * Math.PI) / 180),
  y: cy + r * Math.sin((deg * Math.PI) / 180),
});

/** Drag up or down, or use the arrow keys. A double-tap resets it. */
export const Knob = (props: KnobProps) => {
  const { centerLabel, label, hint, value, size = DEFAULT_SIZE, accentColor, showLabel = true, look = "ring" } = props;
  const startY = useRef(0);
  const startVal = useRef(0);
  const palette = getAccentPalette(accentColor);

  const cx = size / 2;
  const cy = size / 2;
  // The ring fills the size, so a knob lines up with the buttons beside it.
  const r = (size - STROKE_WIDTH) / 2;

  const startPt = toXY(cx, cy, r, START_DEG);
  const endPt = toXY(cx, cy, r, START_DEG + SWEEP_DEG);
  const bgPath = `M ${startPt.x} ${startPt.y} A ${r} ${r} 0 1 1 ${endPt.x} ${endPt.y}`;

  const valueDeg = value * SWEEP_DEG;
  const valPt = toXY(cx, cy, r, START_DEG + valueDeg);
  const largeArc = valueDeg > 180 ? 1 : 0;
  const valuePath =
    value > 0.01 ? `M ${startPt.x} ${startPt.y} A ${r} ${r} 0 ${largeArc} 1 ${valPt.x} ${valPt.y}` : null;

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
      {look === "cap" ? (
        <Cap value={value} size={size} text={centerLabel} color={palette.accentHover} />
      ) : (
        <svg width={size} height={size} style={{ overflow: "visible" }}>
          <path d={bgPath} fill="none" stroke={UI.SURFACE_HOVER} strokeWidth={STROKE_WIDTH} strokeLinecap="round" />
          {valuePath && (
            <path
              d={valuePath}
              fill="none"
              stroke={palette.accentHover}
              strokeWidth={STROKE_WIDTH}
              strokeLinecap="round"
            />
          )}
          {centerLabel && (
            <text x={cx} y={cy} style={styles.centerLabel}>
              {centerLabel}
            </text>
          )}
        </svg>
      )}
      {showLabel && <span style={styles.label}>{label}</span>}
      {hint !== undefined && <span style={styles.hint}>{hint}</span>}
    </div>
  );
};

Knob.displayName = "Knob";
