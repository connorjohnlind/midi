export const PAGE_HEADER_HEIGHT = "var(--drums-page-header-height)";
export const MUTE_COLUMN_WIDTH = "var(--drums-mute-column-width)";
export const HEADER_MARGIN_BOTTOM = 6;
const STEP_HEIGHT_NORMAL_DESKTOP = 36;
const STEP_HEIGHT_GHOST_DESKTOP = 14;
const MICROTIMING_LABEL_HEIGHT_DESKTOP = 12;
const ROW_PADDING_DESKTOP = 2;

// Phones break each row into lines of steps, so the steps stay readable.
const STEP_HEIGHT_NORMAL_WRAPPED = 30;
const ROW_PADDING_WRAPPED = 4;
export const ROW_LINE_GAP = 4;

const MOBILE_SCALE = 0.6;
const MOBILE_ROW_BREAKPOINT = 384;
const STEP_HEIGHT_NORMAL_MOBILE = Math.round(STEP_HEIGHT_NORMAL_DESKTOP * MOBILE_SCALE);
const STEP_HEIGHT_GHOST_MOBILE = Math.round(STEP_HEIGHT_GHOST_DESKTOP * MOBILE_SCALE);
const MICROTIMING_LABEL_HEIGHT_MOBILE = Math.round(MICROTIMING_LABEL_HEIGHT_DESKTOP * MOBILE_SCALE);
const ROW_PADDING_MOBILE = Math.round(ROW_PADDING_DESKTOP * MOBILE_SCALE);

export const DRUMS_LAYOUT_SELECTOR = '[data-drums-root="true"]';
export const DRUMS_LAYOUT_SCOPE_SELECTOR = '[data-drums-layout-scope="true"]';

export const STEP_HEIGHT_NORMAL = "var(--drums-step-height-normal)";
export const STEP_HEIGHT_GHOST = "var(--drums-step-height-ghost)";
export const MICROTIMING_LABEL_HEIGHT = "var(--drums-microtiming-label-height)";
export const ROW_PADDING = "var(--drums-row-padding)";
export const ROW_HEIGHT = "var(--drums-row-height)";
export const ROW_TOTAL_HEIGHT = "var(--drums-row-total-height)";

export const DRUMS_LAYOUT_CSS = `
${DRUMS_LAYOUT_SELECTOR}{
  container-type:inline-size;
  --drums-step-height-normal:${STEP_HEIGHT_NORMAL_DESKTOP}px;
  --drums-step-height-ghost:${STEP_HEIGHT_GHOST_DESKTOP}px;
  --drums-microtiming-label-height:${MICROTIMING_LABEL_HEIGHT_DESKTOP}px;
  --drums-row-padding:${ROW_PADDING_DESKTOP}px;
  --drums-row-height:calc(var(--drums-microtiming-label-height) + var(--drums-step-height-normal));
  --drums-row-total-height:calc(var(--drums-row-height) + (var(--drums-row-padding) * 2));
}
@container (max-width: ${MOBILE_ROW_BREAKPOINT}px){
  ${DRUMS_LAYOUT_SCOPE_SELECTOR}{
    --drums-step-height-normal:${STEP_HEIGHT_NORMAL_MOBILE}px;
    --drums-step-height-ghost:${STEP_HEIGHT_GHOST_MOBILE}px;
    --drums-microtiming-label-height:${MICROTIMING_LABEL_HEIGHT_MOBILE}px;
    --drums-row-padding:${ROW_PADDING_MOBILE}px;
    --drums-row-height:calc(var(--drums-microtiming-label-height) + var(--drums-step-height-normal));
    --drums-row-total-height:calc(var(--drums-row-height) + (var(--drums-row-padding) * 2));
  }
}
${DRUMS_LAYOUT_SCOPE_SELECTOR}[data-drums-wrapped="true"]{
  --drums-step-height-normal:${STEP_HEIGHT_NORMAL_WRAPPED}px;
  --drums-step-height-ghost:${STEP_HEIGHT_GHOST_DESKTOP}px;
  --drums-microtiming-label-height:${MICROTIMING_LABEL_HEIGHT_DESKTOP}px;
  --drums-row-padding:${ROW_PADDING_WRAPPED}px;
  --drums-row-height:calc((var(--drums-microtiming-label-height) + var(--drums-step-height-normal)) * var(--drums-row-lines) + ${ROW_LINE_GAP}px * (var(--drums-row-lines) - 1));
  --drums-row-total-height:calc(var(--drums-row-height) + (var(--drums-row-padding) * 2));
}
${DRUMS_LAYOUT_SCOPE_SELECTOR}[data-drums-wrapped="true"][data-drums-microtiming="false"]{
  --drums-microtiming-label-height:0px;
  --drums-row-padding:${ROW_PADDING_WRAPPED + 2}px;
}
`;

export const STEP_REVEAL_ANIMATION_NAME = "drums-step-reveal";
export const STEP_HIDE_ANIMATION_NAME = "drums-step-hide";
export const STEP_REVEAL_KEYFRAMES_CSS = `@keyframes ${STEP_REVEAL_ANIMATION_NAME}{from{opacity:0;transform:scale(0.4)}to{opacity:1;transform:none}}@keyframes ${STEP_HIDE_ANIMATION_NAME}{from{opacity:1;transform:none}to{opacity:0;transform:scale(0.4)}}`;
