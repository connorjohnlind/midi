import { DEFAULT_PLAYBACK_BPM } from "../CONSTANTS.ts";
import type { DrumPage } from "../types.ts";

export const getPageMetaText = (page: DrumPage): string =>
  [
    page.bpm ? `${page.bpm} BPM` : null,
    page.tempoMultiplier ? `${page.tempoMultiplier}× tempo` : null,
    page.swing ? `swing ${page.swing}%` : null,
  ]
    .filter(Boolean)
    .join("  ·  ");

export const resolvePlaybackBpm = (pages: DrumPage[], pageIndex: number): number => {
  for (let i = pageIndex; i >= 0; i -= 1) {
    const bpm = pages[i]?.bpm;
    if (bpm != null && Number.isFinite(bpm) && bpm > 0) return bpm;
  }
  return DEFAULT_PLAYBACK_BPM;
};
