import type { KeyboardEventHandler, ReactNode } from "react";

export type PanelProps = {
  children: ReactNode;
  accentColor?: string;
  ariaLabel?: string;
  /** Space on the left and right, in pixels. */
  paddingX?: number;
  borderless?: boolean;
  onFocus?: () => void;
  onKeyDown?: KeyboardEventHandler<HTMLElement>;
};
