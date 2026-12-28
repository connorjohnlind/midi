import { styles as controls } from "./DrumControls.styles.ts";
import { styles as mute } from "./DrumMute.styles.ts";
import { styles as pagination } from "./DrumsPagination.styles.ts";
import { styles as layout } from "./DrumsLayout.styles.ts";
import { styles as rows } from "./DrumRows.styles.ts";

export {
  MICROTIMING_LABEL_HEIGHT,
  PAGE_HEADER_HEIGHT,
  ROW_HEIGHT,
  ROW_PADDING,
  ROW_TOTAL_HEIGHT,
  STEP_HEIGHT_GHOST,
  STEP_HEIGHT_NORMAL,
} from "./styleConstants.ts";
export { getRevealIconColor, getStepBorderColor, MUTE_HOVER_COLOR } from "./drumsPalette.ts";

export const styles = {
  ...controls,
  ...layout,
  ...mute,
  ...pagination,
  ...rows,
};
