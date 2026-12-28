import { StepCell } from "./StepCell.tsx";
import { styles } from "./styles.ts";
import type { StepRowProps } from "./types.ts";

/** A line of steps with a moving playhead. */
export const StepRow = ({
  label,
  steps,
  current = null,
  columns = steps.length,
  height,
  muted = false,
  accentColor,
}: StepRowProps) => (
  <div
    role="img"
    aria-label={`${label}: ${steps.filter(Boolean).length} of ${steps.length} steps`}
    style={styles.row(columns, muted)}
  >
    {steps.map((level, i) => (
      <StepCell key={i} level={level ?? undefined} current={i === current} height={height} accentColor={accentColor} />
    ))}
  </div>
);

StepRow.displayName = "StepRow";
