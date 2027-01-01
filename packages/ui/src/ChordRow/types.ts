import type { ReactNode } from "react";
import type { ChordCellProps } from "../ChordCell/index.ts";

export type ChordRowItem = Pick<ChordCellProps, "name" | "detail" | "isDimmed" | "isMarked"> & {
  /** What it says to a screen reader. Without it, both lines. */
  label?: string;
  /** What shows under a pointer that rests on it. */
  hint?: string;
  /** How much of the width it takes, compared to the others. 1 without it. */
  share?: number;
};

export type ChordRowProps = {
  ariaLabel: string;
  items: ChordRowItem[];
  /** The one that is open, or null. */
  selected: number | null;
  onSelect: (index: number) => void;
  /** Smaller type, for many chords on a phone. */
  isTight?: boolean;
  accentColor?: string;
  /** Anything that lies over the row, such as a handle or the playhead. */
  children?: ReactNode;
};

export type ChordRowPlayheadProps = {
  /** Where what sounds starts, and how far it has come, as parts of the width from 0 to 1. */
  from: number;
  width: number;
};
