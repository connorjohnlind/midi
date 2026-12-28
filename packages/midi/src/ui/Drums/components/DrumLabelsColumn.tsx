import { isMissingRow } from "../utils/index.ts";
import { styles } from "../styles/Drums.styles.ts";
import type { DrumRow } from "../types.ts";

type DrumLabelsColumnProps = {
  activeRows: DrumRow[];
  expandedRows: boolean;
  hasMicrotiming: boolean;
  hasPageHeader: boolean;
  isRowHidden: (targetPage: number, rowKey: string) => boolean;
  orderedPageRows: DrumRow[][];
  pageIndex: number;
  stackedRows: ((index: number) => DrumRow[]) | null;
};

export const DrumLabelsColumn = ({
  activeRows,
  expandedRows,
  hasMicrotiming,
  hasPageHeader,
  isRowHidden,
  orderedPageRows,
  pageIndex,
  stackedRows,
}: DrumLabelsColumnProps) => {
  const renderLabels = (rows: DrumRow[], targetPage?: number, includeRevealState = false) => (
    <>
      {rows.map((row, rowIndex) => {
        const missing = isMissingRow(row);
        const rowHidden = includeRevealState && targetPage != null && isRowHidden(targetPage, row.rowKey);
        const open = !includeRevealState || expandedRows || !missing;
        return (
          <div key={`label-${row.rowKey}-${rowIndex}`} style={styles.rowAccordion(open)}>
            <div style={styles.rowAccordionInner(open)}>
              <div style={styles.labelRow(missing ? rowHidden : false, false, missing)}>
                <div style={styles.labelSpacer(hasMicrotiming)} />
                <div style={styles.labelTextSlot}>
                  <span style={styles.instrumentLabel(missing ? rowHidden : false, false, missing)}>
                    {row.instrument}
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );

  return (
    <div style={styles.labelsViewport}>
      <div style={styles.pageStack}>
        {orderedPageRows.map((rows, i) => (
          <div
            key={`labels-ghost-${i}`}
            style={styles.pageStackGhost}
            aria-hidden
            // @ts-expect-error inert is valid HTML; React types lag
            inert=""
          >
            {hasPageHeader && <div style={styles.pageHeaderSpacer} />}
            <div style={styles.pageContent}>{renderLabels(stackedRows ? stackedRows(i) : rows, i)}</div>
          </div>
        ))}
        <div key="labels-active" style={styles.pageStackActive}>
          {hasPageHeader && <div style={styles.labelsHeader} />}
          <div style={styles.pageContent}>{renderLabels(activeRows, pageIndex, true)}</div>
        </div>
      </div>
    </div>
  );
};

DrumLabelsColumn.displayName = "DrumLabelsColumn";
