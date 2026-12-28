import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { DEFAULT_TOTAL_STEPS, REVEAL_ANIMATION_MS } from "../CONSTANTS.ts";
import { getStepsPerLine, isMissingRow } from "../utils/index.ts";
import { STEP_HEIGHT_NORMAL, styles } from "../styles/Drums.styles.ts";
import { StepCell } from "../../StepRow/index.ts";
import type { DrumPage, DrumRow } from "../types.ts";
import { DrumStepCell } from "./DrumStepCell.tsx";
import { useIsNarrow } from "../../hooks/index.ts";

type DrumStepRowProps = {
  hasMicrotiming: boolean;
  hoveredHiddenRow: { page: number; rowKey: string } | null;
  includeRevealState: boolean;
  isRowHidden: (targetPage: number, rowKey: string) => boolean;
  isRowRevealing: (targetPage: number, rowKey: string) => boolean;
  isRowVisuallyMuted: (targetPage: number, rowKey: string) => boolean;
  page: DrumPage;
  pageDividers: Set<number>;
  pageIndex: number;
  referenceTotalSteps: number;
  registerStepBorder: (key: string, node: HTMLDivElement | null) => void;
  row: DrumRow;
  rowIndex: number;
  accentColor?: string;
};

export const DrumStepRow = ({
  hasMicrotiming,
  hoveredHiddenRow,
  includeRevealState,
  isRowHidden,
  isRowRevealing,
  isRowVisuallyMuted,
  page,
  pageDividers,
  pageIndex,
  referenceTotalSteps,
  registerStepBorder,
  row,
  rowIndex,
  accentColor,
}: DrumStepRowProps) => {
  const missing = isMissingRow(row);
  const rowHidden = includeRevealState && isRowHidden(pageIndex, row.rowKey);

  // When a row flips to hidden, keep the steps mounted for one animation cycle
  // so the fills can play their exit before the blank state takes over. The
  // transition is picked up during render (not in an effect) so the blank state
  // never flashes for a frame before the exit starts.
  const [exiting, setExiting] = useState(false);
  const prevHiddenRef = useRef(rowHidden);
  if (rowHidden !== prevHiddenRef.current) {
    prevHiddenRef.current = rowHidden;
    setExiting(rowHidden);
  }
  useEffect(() => {
    if (!exiting) return;
    const timer = window.setTimeout(() => setExiting(false), REVEAL_ANIMATION_MS);
    return () => window.clearTimeout(timer);
  }, [exiting]);

  // While exiting we still render the (fading) steps, so only treat the row as
  // visually hidden once the exit has finished.
  const displayHidden = rowHidden && !exiting;
  const rowHovered = displayHidden && hoveredHiddenRow?.page === pageIndex && hoveredHiddenRow.rowKey === row.rowKey;
  const revealOpacity = missing ? 0.25 : displayHidden ? (rowHovered ? 0.5 : 0.25) : 1;
  const showVariationDivider = row.variationCount > 1 && row.variationIndex > 0;
  const pageTotalSteps = page.totalSteps ?? DEFAULT_TOTAL_STEPS;

  const stepsPerLine = useIsNarrow() ? getStepsPerLine(pageDividers) : referenceTotalSteps;
  const lineCount = Math.ceil(
    (stepsPerLine < referenceTotalSteps ? pageTotalSteps : referenceTotalSteps) / stepsPerLine,
  );
  // Each line keeps every slot, so a short last line stays in its columns.
  const renderLines = (renderStep: (stepNum: number) => ReactNode) => (
    <div style={styles.stepLines}>
      {Array.from({ length: lineCount }, (_, line) => (
        <div key={line} style={styles.steps}>
          {Array.from({ length: stepsPerLine }, (_, i) => {
            const stepNum = line * stepsPerLine + i + 1;
            const showDivider =
              stepNum <= pageTotalSteps && pageDividers.has(stepNum) && stepNum !== (line + 1) * stepsPerLine;

            return (
              <Fragment key={stepNum}>
                {renderStep(stepNum)}
                {showDivider && <div style={styles.divider(hasMicrotiming, revealOpacity)} />}
              </Fragment>
            );
          })}
        </div>
      ))}
    </div>
  );

  if (displayHidden) {
    return (
      <div
        key={`row-hidden-${row.rowKey}-${rowIndex}`}
        style={styles.stepsRowContent(missing, rowHovered, showVariationDivider)}
      >
        {renderLines((stepNum) => (
          <div style={styles.stepColumn}>
            {hasMicrotiming && <div style={styles.microtimingLabel} />}
            <div style={styles.stepSlot}>
              <StepCell
                height={STEP_HEIGHT_NORMAL}
                opacity={revealOpacity}
                outlineColor={stepNum <= pageTotalSteps ? undefined : "transparent"}
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const rowMuted = isRowVisuallyMuted(pageIndex, row.rowKey);
  const rowRevealing = includeRevealState && isRowRevealing(pageIndex, row.rowKey);
  const revealPhase = rowRevealing ? "in" : exiting ? "out" : null;

  return (
    <div
      key={`row-visible-${row.rowKey}-${rowIndex}`}
      style={styles.stepsRowContent(false, false, showVariationDivider)}
    >
      {renderLines((stepNum) => (
        <DrumStepCell
          hasMicrotiming={hasMicrotiming}
          includeRevealState={includeRevealState}
          isWithinPage={stepNum <= pageTotalSteps}
          pageIndex={pageIndex}
          registerStepBorder={registerStepBorder}
          revealPhase={revealPhase}
          revealOpacity={revealOpacity}
          row={row}
          rowHidden={false}
          rowMuted={rowMuted}
          stepNum={stepNum}
          accentColor={accentColor}
        />
      ))}
    </div>
  );
};

DrumStepRow.displayName = "DrumStepRow";
