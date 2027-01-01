import { ChordCell } from "../ChordCell/index.ts";
import { styles } from "./styles.ts";
import type { ChordRowPlayheadProps, ChordRowProps } from "./types.ts";

/** Chords, or the notes under them, in a row: each as wide as it is long. A tap opens one. */
export const ChordRow = ({ ariaLabel, items, selected, onSelect, isTight, accentColor, children }: ChordRowProps) => (
  <div role="group" aria-label={ariaLabel} style={styles.row(items.map(({ share = 1 }) => share))}>
    {items.map(({ share: _share, label, hint, ...cell }, i) => (
      <ChordCell
        key={i}
        {...cell}
        {...{ isTight, accentColor }}
        aria-label={label}
        title={hint}
        isSelected={i === selected}
        isLast={i === items.length - 1}
        onClick={() => onSelect(i)}
      />
    ))}
    {children}
  </div>
);
ChordRow.displayName = "ChordRow";

/** A line under what sounds now, as far as it has come. It is drawn apart, so the row isn't drawn again for every frame. */
export const ChordRowPlayhead = ({ from, width }: ChordRowPlayheadProps) => (
  <i aria-hidden="true" style={styles.playhead(from, width)} />
);
ChordRowPlayhead.displayName = "ChordRowPlayhead";
