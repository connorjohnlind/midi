import { useMemo } from "react";
import { isMissingRow } from "../utils/index.ts";
import type { DrumRow } from "../types.ts";

export const useDrumPageStatus = (
  activeRows: DrumRow[],
  pageIndex: number,
  reveal: boolean | undefined,
  isRowHidden: (targetPage: number, rowKey: string) => boolean,
  isRowMuted: (targetPage: number, rowKey: string) => boolean,
) => {
  const mutableRows = useMemo(() => activeRows.filter((row) => !isMissingRow(row)), [activeRows]);
  const hasMutableRowsOnPage = mutableRows.length > 0;
  const allRowsMutedOnPage = hasMutableRowsOnPage && mutableRows.every((row) => isRowMuted(pageIndex, row.rowKey));
  const hasHiddenRowsOnPage = !!reveal && activeRows.some((row) => isRowHidden(pageIndex, row.rowKey));

  return {
    allRowsMutedOnPage,
    hasHiddenRowsOnPage,
    hasMutableRowsOnPage,
  };
};
