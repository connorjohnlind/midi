import { TOKENS } from "../TOKENS.ts";
import { useMediaQuery } from "./useMediaQuery.ts";

/** Whether the screen is phone-width: a phone upright, not on its side. */
export const useIsNarrow = (): boolean => useMediaQuery(TOKENS.LAYOUT.NARROW_QUERY);
