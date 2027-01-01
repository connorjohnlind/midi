import { FIRST_WIDTH } from "../../hooks.ts";

const NARROWEST = 34;
/** A share of the width too small for the usual type size on a phone. */
const TIGHT = 0.15;
export type Column = { from: number; share: number };

const LEAST = NARROWEST / FIRST_WIDTH;
/** How much of the width a 16th adds to its chord. */
export const stepShare = (loop: { length: number }[], count: number) =>
  (1 - LEAST * count) / loop.reduce((sum, { length }) => sum + length, 0);

/** Each chord's part of the width. It follows the length, but stays wide enough to tap on a phone. */
export function columnsOf(loop: { length: number }[]): Column[] {
  const each = stepShare(loop, loop.length);
  let from = 0;
  return loop.map(({ length }) => {
    const share = LEAST + each * length;
    from += share;
    return { from: from - share, share };
  });
}

export const isTight = (columns: Column[]) => columns.some(({ share }) => share < TIGHT);
