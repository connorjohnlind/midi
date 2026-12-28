import { EyeOff } from "lucide-react";
import type { RefObject } from "react";
import { isMissingRow } from "../utils/index.ts";
import { TEXT } from "../TEXT.ts";
import { getRevealIconColor, styles } from "../styles/Drums.styles.ts";
import type { DrumRow } from "../types.ts";

type DrumRevealLayerProps = {
  accentColor?: string;
  activeRows: DrumRow[];
  expandedRows: boolean;
  hasMicrotiming: boolean;
  hasPageHeader: boolean;
  hoveredHiddenRow: { page: number; rowKey: string } | null;
  isRowHidden: (targetPage: number, rowKey: string) => boolean;
  pageIndex: number;
  revealRow: (targetPage: number, rowKey: string) => void;
  rootRef: RefObject<HTMLDivElement>;
  setHoveredHiddenRow: (row: { page: number; rowKey: string } | null) => void;
};

export const DrumRevealLayer = ({
  accentColor,
  activeRows,
  expandedRows,
  hasMicrotiming,
  hasPageHeader,
  hoveredHiddenRow,
  isRowHidden,
  pageIndex,
  revealRow,
  rootRef,
  setHoveredHiddenRow,
}: DrumRevealLayerProps) => (
  <div style={styles.rowRevealLayer(hasPageHeader)}>
    {activeRows.map((row, rowIndex) => {
      const missing = isMissingRow(row);
      // Mirror the rows' accordion so the buttons shift with the animation.
      const open = expandedRows || !missing;
      const hiddenRow = !missing && isRowHidden(pageIndex, row.rowKey);
      const isHovered = hoveredHiddenRow?.page === pageIndex && hoveredHiddenRow.rowKey === row.rowKey;

      return (
        <div key={`reveal-${row.rowKey}-${rowIndex}`} style={styles.rowAccordion(open)}>
          <div style={styles.rowAccordionInner(open)}>
            <div style={styles.rowRevealSlot}>
              {hiddenRow && (
                <button
                  type="button"
                  style={styles.rowRevealTarget(hasMicrotiming)}
                  onMouseEnter={() =>
                    setHoveredHiddenRow({
                      page: pageIndex,
                      rowKey: row.rowKey,
                    })
                  }
                  onMouseLeave={() => setHoveredHiddenRow(null)}
                  onClick={() => {
                    revealRow(pageIndex, row.rowKey);
                    rootRef.current?.focus({ preventScroll: true });
                  }}
                  aria-label={TEXT.createRevealRowLabel(row.instrument)}
                  title={TEXT.createRevealRowLabel(row.instrument)}
                  data-test={`drums-row-reveal-${rowIndex}`}
                >
                  <EyeOff
                    size={18}
                    style={styles.rowRevealIcon(isHovered, getRevealIconColor(isHovered, accentColor))}
                  />
                </button>
              )}
            </div>
          </div>
        </div>
      );
    })}
  </div>
);

DrumRevealLayer.displayName = "DrumRevealLayer";
