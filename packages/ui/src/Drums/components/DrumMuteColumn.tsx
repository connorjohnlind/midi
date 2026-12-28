import { Volume2, VolumeX } from "lucide-react";
import { Toggle } from "../../Toggle/Toggle.tsx";
import { isMissingRow } from "../utils/index.ts";
import { TEXT } from "../TEXT.ts";
import { styles } from "../styles/Drums.styles.ts";
import type { DrumRow } from "../types.ts";
import { useIsNarrow } from "../../hooks/index.ts";

type DrumMuteColumnProps = {
  accentColor?: string;
  activeRows: DrumRow[];
  expandedRows: boolean;
  hasMicrotiming: boolean;
  hasPageHeader: boolean;
  isRowMutePending: (targetPage: number, rowKey: string) => boolean;
  isRowMuted: (targetPage: number, rowKey: string) => boolean;
  masterMuteHovered: boolean;
  mutePendingAnimationName: string;
  orderedPageRows: DrumRow[][];
  pageIndex: number;
  stackedRows: ((index: number) => DrumRow[]) | null;
  toggleRowMute: (targetPage: number, rowKey: string) => void;
};

export const DrumMuteColumn = ({
  accentColor,
  activeRows,
  expandedRows,
  hasMicrotiming,
  hasPageHeader,
  isRowMutePending,
  isRowMuted,
  masterMuteHovered,
  mutePendingAnimationName,
  orderedPageRows,
  pageIndex,
  stackedRows,
  toggleRowMute,
}: DrumMuteColumnProps) => {
  const isNarrow = useIsNarrow();
  const renderMuteControls = (rows: DrumRow[], targetPage: number, allHovered = false, animate = false) => (
    <>
      {rows.map((row, rowIndex) => {
        const rowMuted = isRowMuted(targetPage, row.rowKey);
        const rowMutePending = isRowMutePending(targetPage, row.rowKey);
        const missing = isMissingRow(row);
        const highlighted = allHovered && !rowMuted && !missing;
        const open = !animate || expandedRows || !missing;

        return (
          <div key={`mute-${row.rowKey}-${rowIndex}`} style={styles.rowAccordion(open)}>
            <div style={styles.rowAccordionInner(open)}>
              <div style={styles.rowMuteControlRow}>
                <div style={styles.labelSpacer(hasMicrotiming)} />
                <Toggle
                  mode="iconOnly"
                  size="xs"
                  accentColor={accentColor}
                  style={styles.rowMuteToggle(isNarrow, highlighted)}
                  value={rowMuted ? "on" : "off"}
                  offValue="off"
                  onValueChange={() => toggleRowMute(targetPage, row.rowKey)}
                  options={[
                    {
                      value: "on",
                      icon: rowMuted ? (
                        <VolumeX
                          size={isNarrow ? 18 : 12}
                          style={{
                            ...styles.rowMuteIcon(rowMutePending, mutePendingAnimationName),
                            ...(isNarrow && styles.rowMuteIconNarrow),
                          }}
                        />
                      ) : (
                        <Volume2
                          size={isNarrow ? 18 : 12}
                          style={{
                            ...styles.rowMuteIcon(rowMutePending, mutePendingAnimationName),
                            ...(isNarrow && styles.rowMuteIconNarrow),
                          }}
                        />
                      ),
                      ariaLabel: TEXT.createMuteRowLabel(row.instrument, rowMuted),
                      disabled: missing,
                    },
                  ]}
                  disabled={missing}
                  data-test={`drums-row-mute-${rowIndex}`}
                />
              </div>
            </div>
          </div>
        );
      })}
    </>
  );

  return (
    <div style={styles.muteControlsViewport}>
      <div style={styles.pageStack}>
        {orderedPageRows.map((rows, i) => (
          <div
            key={`mutes-ghost-${i}`}
            style={styles.pageStackGhost}
            aria-hidden
            // @ts-expect-error inert is valid HTML; React types lag
            inert=""
          >
            {hasPageHeader && <div style={styles.pageHeaderSpacer} />}
            <div style={styles.pageContent}>{renderMuteControls(stackedRows ? stackedRows(i) : rows, i)}</div>
          </div>
        ))}
        <div key="mutes-active" style={styles.pageStackActive}>
          {hasPageHeader && <div style={styles.muteHeader} />}
          <div style={styles.pageContent}>{renderMuteControls(activeRows, pageIndex, masterMuteHovered, true)}</div>
        </div>
      </div>
    </div>
  );
};

DrumMuteColumn.displayName = "DrumMuteColumn";
