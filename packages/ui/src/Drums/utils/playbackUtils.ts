import { DEFAULT_TOTAL_STEPS } from "../CONSTANTS.ts";
import type { DrumPage, DrumRow, PlaybackHit, StepDef } from "../types.ts";

const FLAM_OFFSET_SECONDS = 0.025;

const parseMicrotimingSteps = (microtiming: string | undefined): number => {
  if (!microtiming) return 0;
  const sign = microtiming.startsWith("-") ? -1 : 1;
  const value = microtiming.replace(/^[+-]/, "");
  const [rawNum, rawDen] = value.includes("/") ? value.split("/") : [value, "1"];
  const numerator = Number(rawNum);
  const denominator = Number(rawDen);
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator)) return 0;
  if (denominator === 0) return 0;
  return Math.max(-0.9, Math.min(0.9, sign * numerator * (16 / denominator)));
};

const semitonesForStep = (step: StepDef): number | undefined => {
  if (step.semitones != null) return step.semitones;
  if (step.pitch === "up") return 1;
  if (step.pitch === "down") return -1;
  return undefined;
};

export const buildPagePlayback = (
  page: DrumPage | undefined,
  activeRows: DrumRow[],
  pageIndex: number,
  playbackBpm: number,
  isRowMuted: (targetPage: number, rowKey: string) => boolean,
  canPlay: (instrument: string) => boolean = () => true,
): { hits: PlaybackHit[]; duration: number } => {
  if (!page) return { hits: [], duration: 0 };

  const pageTotalSteps = page.totalSteps ?? DEFAULT_TOTAL_STEPS;
  const rawTempoMultiplier = page.tempoMultiplier ?? 1;
  const tempoMultiplier = Number.isFinite(rawTempoMultiplier) && rawTempoMultiplier > 0 ? rawTempoMultiplier : 1;
  const stepDuration = 60 / (playbackBpm * tempoMultiplier * 4);
  const hits: PlaybackHit[] = [];

  activeRows.forEach((row) => {
    const muted = isRowMuted(pageIndex, row.rowKey);

    row.steps.forEach((step) => {
      if (step.mute || step.step < 1 || step.step > pageTotalSteps) return;

      const baseTime = (step.step - 1 + parseMicrotimingSteps(step.microtiming)) * stepDuration;
      const velocity = step.velocity ?? "normal";
      const hit = {
        instrument: row.instrument,
        rowKey: row.rowKey,
        time: Math.max(0, baseTime),
        velocity,
        semitones: semitonesForStep(step),
        pulseKey: `${pageIndex}:${row.rowKey}:${step.step}`,
        pulseTime: (step.step - 1) * stepDuration,
        audible: canPlay(row.instrument),
        muted,
      };

      hits.push(hit);

      if (step.flam) {
        hits.push({
          ...hit,
          time: hit.time + FLAM_OFFSET_SECONDS,
          velocity: "soft",
        });
      }

      if (step.substeps != null && step.substeps > 1) {
        const substepCount = Math.floor(step.substeps);
        for (let i = 1; i < substepCount; i += 1) {
          hits.push({
            ...hit,
            time: hit.time + (stepDuration / substepCount) * i,
            velocity: "soft",
          });
        }
      }
    });
  });

  hits.sort((a, b) => a.time - b.time);
  return {
    hits,
    duration: pageTotalSteps * stepDuration,
  };
};
