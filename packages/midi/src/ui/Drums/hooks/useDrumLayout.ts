import { useMemo, useState } from "react";
import { DEFAULT_TOTAL_STEPS } from "../CONSTANTS.ts";
import { buildInstrumentOrder, buildRowsByInstrument, createMissingRow, normalizePageRows } from "../utils/index.ts";
import type { DrumPage, DrumRow } from "../types.ts";
import { buildPageLabels, resolvePageDividerSteps, sortRowsByInstrumentOrder } from "../utils/index.ts";

export const useDrumLayout = (
  pages: DrumPage[],
  pageIndex: number,
  expandedByDefault: boolean,
  playback: boolean,
  reveal?: boolean,
) => {
  const [expandedRows, setExpandedRows] = useState(expandedByDefault);

  const pageRows = useMemo(() => pages.map(normalizePageRows), [pages]);

  const hasMicrotiming = pageRows.some((rows) => rows.some((row) => row.steps.some((step) => !!step.microtiming)));

  const pageLabels = buildPageLabels(pages.map((p) => p.label));
  const pageDividerSteps = resolvePageDividerSteps(pages);
  const hasPagination = pageLabels.length > 1;
  const pageInstruments = useMemo(
    () => pageRows.map((rows) => [...new Set(rows.map((row) => row.instrument))]),
    [pageRows],
  );
  const hasVariations = useMemo(() => pageRows.some((rows) => rows.some((row) => row.variationCount > 1)), [pageRows]);
  const hasInstrumentDiffs = useMemo(() => {
    if (pageInstruments.length <= 1) return false;
    const canonicalize = (instruments: string[]) => [...new Set(instruments)].sort().join("|");
    const baseline = canonicalize(pageInstruments[0] ?? []);
    return pageInstruments.some((instruments) => canonicalize(instruments) !== baseline);
  }, [pageInstruments]);
  const showLayoutToggle = hasPagination && hasInstrumentDiffs && !hasVariations;
  const instrumentOrder = useMemo(() => buildInstrumentOrder(pageInstruments), [pageInstruments]);
  const instrumentRank = useMemo(
    () => new Map(instrumentOrder.map((instrument, idx) => [instrument, idx])),
    [instrumentOrder],
  );
  const orderedPageRows = useMemo(
    () => pageRows.map((rows) => sortRowsByInstrumentOrder(rows, instrumentRank)),
    [pageRows, instrumentRank],
  );
  const rowsByInstrument = useMemo(() => buildRowsByInstrument(orderedPageRows), [orderedPageRows]);
  const expandedRowsForPage = (idx: number): DrumRow[] =>
    instrumentOrder.map((instrument) => rowsByInstrument[idx]?.get(instrument) ?? createMissingRow(instrument));
  // When the layout toggle is available, always render the full instrument set
  // (real rows + missing-instrument placeholders). Collapsing animates the
  // placeholder rows closed instead of removing them, so the expand/collapse can
  // animate like the Expander component. `expandedRows` drives the per-row open
  // state in the columns.
  const activeRows = showLayoutToggle ? expandedRowsForPage(pageIndex) : (orderedPageRows[pageIndex] ?? []);
  // Ghost pages keep their own per-page rows (never the expanded union) so the
  // stack height doesn't snap when expanding — the active page's animating rows
  // drive the container height smoothly instead.
  const stackedRows = null;
  const referenceTotalSteps = pages.reduce((max, page) => {
    const total = page.totalSteps ?? DEFAULT_TOTAL_STEPS;
    return Math.max(max, total);
  }, DEFAULT_TOTAL_STEPS);
  const hasPageHeader = pages.some((p) => p.label || p.bpm || p.tempoMultiplier || p.swing || playback);
  const showHeaderControls = playback || showLayoutToggle || !!reveal;

  return {
    activeRows,
    expandedRows,
    hasMicrotiming,
    hasPageHeader,
    hasPagination,
    orderedPageRows,
    pageDividerSteps,
    pageLabels,
    referenceTotalSteps,
    setExpandedRows,
    showHeaderControls,
    showLayoutToggle,
    stackedRows,
  };
};
