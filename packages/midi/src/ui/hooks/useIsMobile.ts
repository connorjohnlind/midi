import { TOKENS } from "../TOKENS.ts";
import { useMediaQuery } from "./useMediaQuery.ts";

/** Whether to show the phone layout, in either orientation. */
export const useIsMobile = (): boolean => useMediaQuery(TOKENS.LAYOUT.MOBILE_QUERY);
