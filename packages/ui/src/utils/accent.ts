import { TOKENS } from "../TOKENS.ts";

const { UI } = TOKENS.COLORS;

const ACCENT_ACTIVE_MIX = 75;

export type AccentPalette = {
  accent: string;
  accentActive: string;
  accentHover: string;
  accentBg: string;
  accentSoft: string;
  accentBorder: string;
  accentBorderStrong: string;
  accentTextDim: string;
};

export const getAccentPalette = (accentColor?: string): AccentPalette => {
  if (!accentColor) {
    return {
      accent: UI.ACCENT,
      accentActive: `rgba(${UI.ACCENT_RGB}, ${ACCENT_ACTIVE_MIX / 100})`,
      accentHover: UI.ACCENT_HOVER,
      accentBg: UI.ACCENT_BG,
      accentSoft: `rgba(${UI.ACCENT_RGB}, 0.25)`,
      accentBorder: `rgba(${UI.ACCENT_RGB}, 0.36)`,
      accentBorderStrong: `rgba(${UI.ACCENT_RGB}, 0.44)`,
      accentTextDim: `color-mix(in srgb, ${UI.ACCENT} 55%, transparent)`,
    };
  }

  return {
    accent: accentColor,
    accentActive: `color-mix(in srgb, ${accentColor} ${ACCENT_ACTIVE_MIX}%, transparent)`,
    accentHover: `color-mix(in srgb, ${accentColor} 84%, white)`,
    accentBg: `color-mix(in srgb, ${accentColor} 14%, transparent)`,
    accentSoft: `color-mix(in srgb, ${accentColor} 24%, transparent)`,
    accentBorder: `color-mix(in srgb, ${accentColor} 36%, transparent)`,
    accentBorderStrong: `color-mix(in srgb, ${accentColor} 44%, transparent)`,
    accentTextDim: `color-mix(in srgb, ${accentColor} 55%, transparent)`,
  };
};
