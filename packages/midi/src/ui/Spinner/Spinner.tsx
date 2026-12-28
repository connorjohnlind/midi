import type { SpinnerProps } from "./types.ts";
import { SPINNER_KEYFRAMES, styles } from "./styles/Spinner.styles.ts";

export const Spinner = ({ size = 14, accentColor, label = "Loading", decorative = false, style }: SpinnerProps) => (
  <span
    role={decorative ? undefined : "status"}
    aria-hidden={decorative ? true : undefined}
    aria-label={decorative ? undefined : label}
    style={styles.spinner(size, accentColor, style)}
  >
    <style>{SPINNER_KEYFRAMES}</style>
  </span>
);

Spinner.displayName = "Spinner";
