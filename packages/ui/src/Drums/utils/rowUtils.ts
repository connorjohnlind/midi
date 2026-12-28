import type { DrumPage, DrumRow, InstrumentVariationSteps, StepDef } from "../types.ts";

const CANONICAL_INSTRUMENT_ORDER = [
  "HOO",
  "SY",
  "MTR",
  "QUI",
  "VS",
  "FLX",
  "GU",
  "TR",
  "TB",
  "CA",
  "MA",
  "SH",
  "CY",
  "OH",
  "CH",
  "RD",
  "AGO",
  "CB",
  "CL",
  "WB",
  "FS",
  "RS",
  "HB",
  "LB",
  "HCm",
  "HC",
  "MC",
  "LC",
  "HT",
  "MT",
  "LT",
  "CP",
  "SD",
  "SN",
  "BD",
  "ACC",
] as const;

const CANONICAL_INSTRUMENT_SET = new Set<string>(CANONICAL_INSTRUMENT_ORDER);

const isVariationSteps = (value: StepDef[] | InstrumentVariationSteps): value is InstrumentVariationSteps =>
  !!value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  value.variations === true &&
  Array.isArray(value.rows);

export const buildInstrumentOrder = (pageInstruments: string[][]): string[] => {
  const seen = new Set<string>();
  const unknown: string[] = [];

  for (const instruments of pageInstruments) {
    for (const instrument of instruments) {
      if (seen.has(instrument)) continue;
      seen.add(instrument);
      if (!CANONICAL_INSTRUMENT_SET.has(instrument)) {
        unknown.push(instrument);
      }
    }
  }

  const known = CANONICAL_INSTRUMENT_ORDER.filter((instrument) => seen.has(instrument));

  return [...unknown, ...known];
};

export const buildRowsByInstrument = (orderedPageRows: DrumRow[][]): Map<string, DrumRow>[] =>
  orderedPageRows.map((rows) => {
    const map = new Map<string, DrumRow>();
    rows.forEach((row) => {
      if (!map.has(row.instrument)) {
        map.set(row.instrument, row);
      }
    });
    return map;
  });

export const createMissingRow = (instrument: string): DrumRow => ({
  rowKey: `${instrument}#missing`,
  instrument,
  steps: [],
  variationIndex: 0,
  variationCount: 1,
});

export const isMissingRow = (row: DrumRow): boolean => row.rowKey.endsWith("#missing");

export const normalizePageRows = (page: DrumPage): DrumRow[] => {
  const rows: DrumRow[] = [];
  for (const [instrument, value] of Object.entries(page.steps)) {
    if (!isVariationSteps(value)) {
      rows.push({
        rowKey: `${instrument}#0`,
        instrument,
        steps: value,
        variationIndex: 0,
        variationCount: 1,
      });
      continue;
    }

    const rowCount = value.rows.length;
    value.rows.forEach((rowSteps, rowIndex) => {
      rows.push({
        rowKey: `${instrument}#${rowIndex}`,
        instrument,
        steps: rowSteps,
        variationIndex: rowIndex,
        variationCount: rowCount,
      });
    });
  }
  return rows;
};
