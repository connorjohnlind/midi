import { useState } from "react";
import { REVEAL_ANIMATION_MS } from "../CONSTANTS.ts";
import { isMissingRow } from "../utils/index.ts";
import type { DrumRow } from "../types.ts";

const revealKey = (targetPage: number, rowKey: string) => `${targetPage}:${rowKey}`;

export const useDrumReveal = (reveal?: boolean) => {
  const [revealedRowsByPage, setRevealedRowsByPage] = useState<Record<number, Record<string, true>>>({});
  const [hoveredHiddenRow, setHoveredHiddenRow] = useState<{
    page: number;
    rowKey: string;
  } | null>(null);
  const [revealingRows, setRevealingRows] = useState<Record<string, true>>({});

  const markRowsRevealing = (keys: string[]) => {
    if (keys.length === 0) return;
    setRevealingRows((prev) => {
      const next = { ...prev };
      keys.forEach((key) => {
        next[key] = true;
      });
      return next;
    });
    window.setTimeout(() => {
      setRevealingRows((prev) => {
        const next = { ...prev };
        keys.forEach((key) => {
          delete next[key];
        });
        return next;
      });
    }, REVEAL_ANIMATION_MS);
  };

  const isRowHidden = (targetPage: number, rowKey: string): boolean => {
    if (!reveal) return false;
    if (rowKey.endsWith("#missing")) return false;
    return !revealedRowsByPage[targetPage]?.[rowKey];
  };

  const isRowRevealing = (targetPage: number, rowKey: string): boolean =>
    !!revealingRows[revealKey(targetPage, rowKey)];

  const revealRow = (targetPage: number, rowKey: string) => {
    setRevealedRowsByPage((prev) => ({
      ...prev,
      [targetPage]: {
        ...(prev[targetPage] ?? {}),
        [rowKey]: true,
      },
    }));
    markRowsRevealing([revealKey(targetPage, rowKey)]);
    setHoveredHiddenRow((prev) => (prev?.page === targetPage && prev.rowKey === rowKey ? null : prev));
  };

  const revealAllRows = (targetPage: number, rows: DrumRow[]) => {
    markRowsRevealing(
      rows
        .filter((row) => !isMissingRow(row) && isRowHidden(targetPage, row.rowKey))
        .map((row) => revealKey(targetPage, row.rowKey)),
    );
    setRevealedRowsByPage((prev) => ({
      ...prev,
      [targetPage]: rows.reduce<Record<string, true>>((acc, row) => {
        if (!isMissingRow(row)) {
          acc[row.rowKey] = true;
        }
        return acc;
      }, {}),
    }));
    setHoveredHiddenRow(null);
  };

  const hideAllRows = (targetPage: number) => {
    setRevealedRowsByPage((prev) => ({
      ...prev,
      [targetPage]: {},
    }));
    setHoveredHiddenRow(null);
  };

  return {
    hideAllRows,
    hoveredHiddenRow,
    isRowHidden,
    isRowRevealing,
    revealAllRows,
    revealedRowsByPage,
    revealRow,
    setHoveredHiddenRow,
  };
};
