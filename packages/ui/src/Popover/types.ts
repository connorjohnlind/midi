import type { ReactNode } from "react";

export type PopoverProps = {
  /** Names the button and the panel it opens. */
  label: string;
  icon: ReactNode;
  children: ReactNode;
  accentColor?: string;
};
