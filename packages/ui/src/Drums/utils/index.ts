import { DEFAULT_GROUP_SIZE, DEFAULT_TOTAL_STEPS, MAX_STEPS_PER_LINE } from "../CONSTANTS.ts";
import type { DrumPage, DrumRow, StepDef } from "../types.ts";

export { isInteractiveKeyboardTarget } from "./keyboardUtils.ts";
export { getPageMetaText, resolvePlaybackBpm } from "./pageUtils.ts";
export { buildPagePlayback } from "./playbackUtils.ts";
export { changePulseWindow, getMuteCycle, getPulseStart, type PulseWindow } from "./pulseUtils.ts";
export {
  buildInstrumentOrder,
  buildRowsByInstrument,
  createMissingRow,
  isMissingRow,
  normalizePageRows,
} from "./rowUtils.ts";

export const resolveSteps = (inputs: StepDef[]): Map<number, StepDef> => {
  const map = new Map<number, StepDef>();
  for (const input of inputs) {
    map.set(input.step, input);
  }
  return map;
};

export const getStepLabel = (def: StepDef): string => {
  if (def.semitones != null) {
    const value = Number(def.semitones);
    if (!Number.isFinite(value)) return "";
    const abs = Math.abs(Math.trunc(value));
    return value >= 0 ? `+${abs}` : `-${abs}`;
  }
  if (def.pitch === "up") return "↑";
  if (def.pitch === "down") return "↓";
  if (def.mute) return "⊘";
  if (def.velocity === "overdrive") return "O";
  if (def.flam) return "F";
  if (def.reverse) return "R";
  if (def.substeps != null) return String(def.substeps);
  return "";
};

const parsePageLabel = (label: string | undefined): { display: string; groupKey: string } | null => {
  if (!label) return null;
  const cleaned = label.replace(/\s*\(Page\s+\d+\)\s*$/i, "").trim();
  if (!cleaned) return null;
  const part = cleaned.match(/^Part\s+(.+)$/i);
  const display = part ? part[1].trim() : cleaned;

  return {
    display,
    groupKey: part ? `Part ${display}` : display,
  };
};

export const buildPageLabels = (labels: (string | undefined)[]): string[] => {
  const groups = new Map<string, number[]>();
  const parsed = labels.map(parsePageLabel);

  parsed.forEach((p, i) => {
    if (!p) return;
    const list = groups.get(p.groupKey) ?? [];
    list.push(i);
    groups.set(p.groupKey, list);
  });

  const out = labels.map((_, i) => String(i + 1));
  for (const indices of groups.values()) {
    const first = parsed[indices[0]];
    if (!first) continue;

    if (indices.length === 1) {
      out[indices[0]] = first.display;
    } else {
      indices.forEach((idx, n) => {
        out[idx] = `${first.display}${String.fromCharCode(97 + n)}`;
      });
    }
  }
  return out;
};

export const groupSizeForTempoMultiplier = (tempoMultiplier: number | undefined): number => {
  if (tempoMultiplier == null || !Number.isFinite(tempoMultiplier)) {
    return DEFAULT_GROUP_SIZE;
  }

  return Math.max(1, Math.round(DEFAULT_GROUP_SIZE * tempoMultiplier));
};

export const resolvePageDividerSteps = (pages: DrumPage[]): Set<number>[] => {
  let inheritedGroupSize = DEFAULT_GROUP_SIZE;
  let stepsIntoGroup = 0;

  return pages.map((page) => {
    if (page.bpm != null && page.tempoMultiplier == null) {
      inheritedGroupSize = DEFAULT_GROUP_SIZE;
      stepsIntoGroup = 0;
    } else if (page.tempoMultiplier != null) {
      inheritedGroupSize = groupSizeForTempoMultiplier(page.tempoMultiplier);
      stepsIntoGroup = 0;
    }

    const pageTotalSteps = page.totalSteps ?? DEFAULT_TOTAL_STEPS;
    const pageGroupSize = page.groupSize ?? inheritedGroupSize;
    const pageOffset = page.groupSize == null ? stepsIntoGroup : 0;
    const dividers = new Set<number>();

    for (let step = 1; step < pageTotalSteps; step += 1) {
      if ((pageOffset + step) % pageGroupSize === 0) {
        dividers.add(step);
      }
    }

    stepsIntoGroup = (stepsIntoGroup + pageTotalSteps) % inheritedGroupSize;
    return dividers;
  });
};

export const getMicrotimingShift = (microtiming: string | undefined): string | undefined => {
  if (!microtiming) return undefined;
  const sign = microtiming.startsWith("-") ? -1 : 1;
  const frac = microtiming.replace(/^[+-]/, "");
  const [num, den] = frac.includes("/") ? frac.split("/").map(Number) : [Number(frac), 1];
  const pct = ((sign * (num / den)) / (1 / 16)) * 40;
  return `translateX(${Math.sign(pct) * Math.min(Math.abs(pct), 35)}%)`;
};

export const sortRowsByInstrumentOrder = (rows: DrumRow[], instrumentRank: Map<string, number>): DrumRow[] =>
  [...rows].sort((a, b) => {
    const rankA = instrumentRank.get(a.instrument) ?? Number.MAX_SAFE_INTEGER;
    const rankB = instrumentRank.get(b.instrument) ?? Number.MAX_SAFE_INTEGER;
    if (rankA !== rankB) return rankA - rankB;

    if (a.instrument !== b.instrument) {
      return a.instrument.localeCompare(b.instrument);
    }

    return a.variationIndex - b.variationIndex;
  });

/** Steps on each line when a phone wraps a row, broken between groups. */
export const getStepsPerLine = (pageDividers: Set<number>): number => {
  const groupEnds = [...pageDividers].filter((step) => step <= MAX_STEPS_PER_LINE);
  return groupEnds.length > 0 ? Math.max(...groupEnds) : MAX_STEPS_PER_LINE;
};

/** Lines a wrapped row needs, the same for every page so rows stay aligned. */
export const getRowLines = (pages: DrumPage[], pageDividerSteps: Set<number>[]): number =>
  Math.max(
    1,
    ...pages.map((page, index) =>
      Math.ceil((page.totalSteps ?? DEFAULT_TOTAL_STEPS) / getStepsPerLine(pageDividerSteps[index] ?? new Set())),
    ),
  );
