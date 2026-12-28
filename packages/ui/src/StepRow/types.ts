import type { CSSProperties, ReactNode, Ref } from "react";

/** How strongly a step plays, from quietest to loudest. */
export type StepLevel = "ghost" | "soft" | "normal" | "accent" | "overdrive";

export type StepCellProps = {
  /** The step's fill. Leave it out for an empty step. */
  level?: StepLevel;
  /** Draws the step's outline only, in a stronger color. */
  muted?: boolean;
  /** Whether the step is sounding now. */
  current?: boolean;
  height?: number | string;
  accentColor?: string;
  /** Moves the fill, for a step played early or late. */
  shift?: string;
  opacity?: number;
  outlineColor?: string;
  /** Extra styles for the fill, such as an animation. */
  fillStyle?: CSSProperties;
  outlineRef?: Ref<HTMLDivElement>;
  /** A short label inside the step. */
  children?: ReactNode;
};

export type StepRowProps = {
  /** What the row plays, read aloud. */
  label: string;
  steps: (StepLevel | null)[];
  /** The step sounding now, counted from 0. */
  current?: number | null;
  /** How many steps fill the width, so rows of different lengths line up. */
  columns?: number;
  height?: number;
  muted?: boolean;
  accentColor?: string;
};
