import { getMicrotimingShift, getStepLabel, resolveSteps } from "../utils/index.ts";
import { getStepBorderColor, STEP_HEIGHT_GHOST, STEP_HEIGHT_NORMAL, styles } from "../styles/Drums.styles.ts";
import { StepCell } from "../../StepRow/index.ts";
import type { DrumRow } from "../types.ts";

type DrumStepCellProps = {
  hasMicrotiming: boolean;
  includeRevealState: boolean;
  isWithinPage: boolean;
  pageIndex: number;
  registerStepBorder: (key: string, node: HTMLDivElement | null) => void;
  revealPhase: "in" | "out" | null;
  revealOpacity: number;
  row: DrumRow;
  rowHidden: boolean;
  rowMuted: boolean;
  stepNum: number;
  accentColor?: string;
};

export const DrumStepCell = ({
  hasMicrotiming,
  includeRevealState,
  isWithinPage,
  pageIndex,
  registerStepBorder,
  revealPhase,
  revealOpacity,
  row,
  rowHidden,
  rowMuted,
  stepNum,
  accentColor,
}: DrumStepCellProps) => {
  const stepMap = resolveSteps(row.steps ?? []);
  const def = stepMap.get(stepNum);
  const velocity = def?.velocity ?? "normal";
  const isMute = !!def?.mute;
  const isActive = !!def && isWithinPage;
  const isGhost = isActive && velocity === "ghost";
  const label = def ? getStepLabel(def) : "";
  const microtiming = isWithinPage ? def?.microtiming : undefined;
  const shown = isActive && !rowHidden;
  const silent = rowMuted || isMute;

  return (
    <div style={styles.stepColumn}>
      {hasMicrotiming && <div style={styles.microtimingLabel}>{rowHidden ? "" : (microtiming ?? "")}</div>}
      <div style={styles.stepSlot}>
        <StepCell
          level={isActive ? velocity : undefined}
          muted={rowHidden || silent}
          height={isGhost ? STEP_HEIGHT_GHOST : STEP_HEIGHT_NORMAL}
          accentColor={accentColor}
          opacity={revealOpacity}
          outlineColor={isWithinPage ? getStepBorderColor(shown, !rowHidden && silent) : "transparent"}
          shift={getMicrotimingShift(microtiming)}
          fillStyle={
            isActive && revealPhase ? styles[revealPhase === "in" ? "stepRevealEntrance" : "stepRevealExit"] : undefined
          }
          outlineRef={
            includeRevealState ? (node) => registerStepBorder(`${pageIndex}:${row.rowKey}:${stepNum}`, node) : undefined
          }
        >
          {label && !rowHidden && <span style={styles.innerLabel}>{label}</span>}
        </StepCell>
      </div>
    </div>
  );
};

DrumStepCell.displayName = "DrumStepCell";
