import { tryLoop } from "./chords.ts";
import { keepIdea } from "./tools.ts";

/** Keeps the idea being tried, or drops it. */
export const KeepButtons = () => (
  <>
    <button type="button" className="keep" onClick={keepIdea}>
      Keep
    </button>
    <button type="button" className="cancel" onClick={() => tryLoop(null)}>
      Cancel
    </button>
  </>
);
