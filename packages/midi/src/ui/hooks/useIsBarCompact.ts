import { TOKENS } from "../TOKENS.ts";
import { useMediaQuery } from "./useMediaQuery.ts";

/** Whether a control bar keeps its settings behind a button. */
export const useIsBarCompact = (): boolean => useMediaQuery(TOKENS.LAYOUT.COMPACT_BAR_QUERY);
