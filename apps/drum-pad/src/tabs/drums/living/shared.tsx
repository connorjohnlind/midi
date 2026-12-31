import type { PointerEvent } from "react";

/** Follows a finger or a mouse over a drawing. Both run from 0 to 1, and y grows upward. */
export const dragOn = (move: (at: { x: number; y: number; isFirst: boolean }) => void) => {
  const at = (event: PointerEvent<HTMLElement>, isFirst: boolean) => {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    move({ x: clamp((event.clientX - left) / width), y: clamp(1 - (event.clientY - top) / height), isFirst });
  };
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      event.currentTarget.setPointerCapture(event.pointerId);
      at(event, true);
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) at(event, false);
    },
  };
};

type SliderProps = {
  label: string;
  text: string;
  /** What the two ends mean. */
  ends: [string, string];
  value: number;
  start: number;
  onChange: (value: number) => void;
};
export const Slider = ({ label, text, ends, value, start, onChange }: SliderProps) => (
  <div className="slider">
    <strong>{label}</strong>
    <input
      type="range"
      min={0}
      max={1}
      step={0.01}
      value={value}
      aria-label={label}
      aria-valuetext={text}
      style={{ "--fill": `${value * 100}%` } as React.CSSProperties}
      onChange={(event) => onChange(Number(event.target.value))}
    />
    <button type="button" disabled={value === start} aria-label={`Reset ${label}`} onClick={() => onChange(start)}>
      {text}
    </button>
    <div>
      <span>{ends[0]}</span>
      <span>{ends[1]}</span>
    </div>
  </div>
);
