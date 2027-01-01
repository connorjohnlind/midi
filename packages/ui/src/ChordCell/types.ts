import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ChordCellProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "name" | "children"> & {
  /** The large line, such as the root of the chord: Cm. */
  name: ReactNode;
  /** The small line under it, such as the rest of its name: 7/E♭. */
  detail?: string;
  isSelected?: boolean;
  /** Drawn faint, such as a chord past the end of the loop. */
  isDimmed?: boolean;
  /** Given a dashed edge, such as a note that isn't in its chord. */
  isMarked?: boolean;
  /** Closes the row with a line at the right. */
  isLast?: boolean;
  /** Smaller type, for many chords on a phone. */
  isTight?: boolean;
  accentColor?: string;
};
