import type { ReactNode } from "react";

export type ControlBarProps = {
  /** The main buttons, on the left. */
  children: ReactNode;
  /** Text beside the buttons, such as the time. */
  readout?: ReactNode;
  /** The main choice, on the right beside the settings. */
  toggle?: ReactNode;
  /** Controls used less often: in the bar, or behind a button when it is narrow. */
  settings: ReactNode;
  /** Names the button that opens the settings. */
  settingsLabel: string;
  accentColor?: string;
};
