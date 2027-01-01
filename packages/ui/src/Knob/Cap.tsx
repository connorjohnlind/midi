import { useId } from "react";
import { TOKENS } from "../TOKENS.ts";
import { START_DEG, SWEEP_DEG } from "./CONSTANTS.ts";
import { styles } from "./styles/Knob.styles.ts";

const { UI } = TOKENS.COLORS;

/** It is drawn on a square of this size, and scales from there. */
const BOX = 64;
const CENTER = BOX / 2;
const LIGHTS = 25;
const LIGHT = { from: 28, to: 31.5, width: 2 };
const CAP_RADIUS = 24;
const MARK = { from: 18.5, to: 23 };
/** Longer text is drawn smaller, so that it stays on the cap. */
const TEXT = { short: 15, long: 11.5, most: 3 };

const line = (deg: number, from: number, to: number) => {
  const [x, y] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return { x1: CENTER + x * from, y1: CENTER + y * from, x2: CENTER + x * to, y2: CENTER + y * to };
};

type CapProps = { value: number; size: number; text?: string; color: string };
/** A solid cap with a mark at its edge, in a ring of lights. */
export const Cap = ({ value, size, text, color }: CapProps) => {
  const shade = useId();
  // A value above 0 always lights more than the first.
  const lit = value > 0 ? Math.max(2, Math.round(value * (LIGHTS - 1)) + 1) : 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${BOX} ${BOX}`}>
      <linearGradient id={shade} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3a3a46" />
        <stop offset="1" stopColor="#1e1e26" />
      </linearGradient>
      {Array.from({ length: LIGHTS }, (_, i) => (
        <line
          key={i}
          {...line(START_DEG + (i / (LIGHTS - 1)) * SWEEP_DEG, LIGHT.from, LIGHT.to)}
          stroke={i < lit ? color : "#33333d"}
          strokeWidth={LIGHT.width}
          strokeLinecap="round"
        />
      ))}
      <circle cx={CENTER} cy={CENTER} r={CAP_RADIUS} fill={`url(#${shade})`} stroke="#4a4a57" strokeWidth={1} />
      <line
        {...line(START_DEG + value * SWEEP_DEG, MARK.from, MARK.to)}
        stroke={UI.TEXT_PRIMARY}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      {text && (
        <text
          x={CENTER}
          y={CENTER}
          style={{
            ...styles.centerLabel,
            fill: UI.TEXT_PRIMARY,
            fontSize: text.length > TEXT.most ? TEXT.long : TEXT.short,
          }}
        >
          {text}
        </text>
      )}
    </svg>
  );
};
