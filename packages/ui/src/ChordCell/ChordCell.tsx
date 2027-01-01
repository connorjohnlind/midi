import { Fragment } from "react";
import { styles } from "./styles.ts";
import type { ChordCellProps } from "./types.ts";

/** A chord, or the note under one, with its name on two lines, or in the middle when it has only one. Every chord chart is a row of these. */
export const ChordCell = ({
  name,
  detail = "",
  isSelected = false,
  isDimmed,
  isMarked,
  isLast,
  isTight = false,
  accentColor,
  style,
  ...button
}: ChordCellProps) => (
  <button
    type="button"
    aria-pressed={isSelected}
    {...button}
    style={{
      ...styles.cell({ hasDetail: Boolean(detail), isSelected, isLast, isDimmed, isMarked, accent: accentColor }),
      ...style,
    }}
  >
    <strong style={styles.name(isTight)}>{name}</strong>
    {detail && (
      <small style={styles.detail(isSelected, isTight)}>
        {/* A long name breaks before its bass. */}
        {detail.split(/(?=\/)/).map((part, at) => (
          <Fragment key={at}>
            {at > 0 && <wbr />}
            {part}
          </Fragment>
        ))}
      </small>
    )}
  </button>
);
ChordCell.displayName = "ChordCell";
