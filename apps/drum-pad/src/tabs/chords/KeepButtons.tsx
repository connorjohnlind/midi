import { useValue } from "@connorjohnlind/ui";
import { chords, nextNames, tryLoop } from "./chords.ts";
import { keepIdea } from "./tools.ts";

/** Keeps the idea being tried here or as a variation, or drops it. */
export const KeepButtons = () => {
  const { variation } = nextNames(useValue(chords));
  return (
    <>
      <button type="button" className="keep" onClick={() => keepIdea()}>
        Keep
      </button>
      {variation && (
        <button
          type="button"
          className="cancel"
          title={`Keep it as a variation, ${variation}, and leave this one as it is`}
          onClick={() => keepIdea({ asVariation: true })}
        >
          As {variation}
        </button>
      )}
      <button type="button" className="cancel" onClick={() => tryLoop(null)}>
        Cancel
      </button>
    </>
  );
};
