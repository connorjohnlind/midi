import { StepCell, type StepLevel } from "@connorjohnlind/ui";
import "./stepGrid.css";

export type Step = {
  level?: StepLevel;
  /** For screen readers, when it can be tapped. */
  label?: string;
  /** Marks a step written by hand. */
  hasDot?: boolean;
  /** Marks where the line starts over. */
  isStart?: boolean;
};

type StepGridProps = {
  label: string;
  steps: Step[];
  /** The step that plays now, or null. */
  current: number | null;
  muted?: boolean;
  onTap?: (step: number) => void;
};

/** Small squares, 16 to a row, however many steps there are. */
export const StepGrid = ({ label, steps, current, muted = false, onTap }: StepGridProps) => {
  const Square = onTap ? "button" : "div";
  return (
    <div className="step-grid" role={onTap ? "group" : "img"} aria-label={label} style={{ opacity: muted ? 0.4 : 1 }}>
      {steps.map(({ level, label: name, hasDot, isStart }, step) => (
        <Square
          key={step}
          className={isStart ? "step start" : "step"}
          {...(onTap && {
            type: "button",
            "aria-label": name,
            "aria-pressed": level !== undefined,
            onClick: () => onTap(step),
          })}
        >
          <StepCell level={level} current={step === current} height="100%">
            {hasDot && <i />}
          </StepCell>
        </Square>
      ))}
    </div>
  );
};
