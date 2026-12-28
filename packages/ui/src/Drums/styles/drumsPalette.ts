import { TOKENS } from "../../TOKENS.ts";
import { getAccentPalette } from "../../utils/accent.ts";

const UI = TOKENS.COLORS.UI;

export const MUTE_HOVER_COLOR = UI.TEXT_PRIMARY;

export const getRevealIconColor = (hovered: boolean, accentColor?: string): string =>
  hovered ? getAccentPalette(accentColor).accentActive : UI.TEXT_SECONDARY;

export const getStepBorderColor = (isActive: boolean, isMute: boolean): string => {
  if (isMute && isActive) return UI.TEXT_SECONDARY;
  return UI.BORDER;
};
