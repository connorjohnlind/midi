import { hasHits, hitSteps, spanOf, STEPS } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { chords, setHits } from "./chords.ts";

/** Common rhythms for chords, as the steps of a bar that are struck. */
const RHYTHMS = [
  { name: "Held", steps: [] },
  { name: "Quarters", steps: [0, 4, 8, 12] },
  { name: "Eighths", steps: [0, 2, 4, 6, 8, 10, 12, 14] },
  { name: "Offbeats", steps: [2, 6, 10, 14] },
  { name: "Charleston", steps: [0, 6] },
  { name: "Tresillo", steps: [0, 6, 12] },
  { name: "Son clave", steps: [0, 3, 6, 10, 12] },
  { name: "Bossa", steps: [0, 3, 6, 10, 13] },
];

/** Rhythms to start from. Each is drawn as the 16 steps of its bar. */
export const Rhythms = () => {
  const { play } = useValue(chords);
  const now = hasHits(play) ? hitSteps(play) : [];
  const isBar = !now.length || spanOf(play) === STEPS;
  return (
    <div className="rhythms" role="group" aria-label="Rhythms to start from">
      {RHYTHMS.map(({ name, steps }) => (
        <button
          key={name}
          type="button"
          aria-pressed={isBar && steps.join() === now.join()}
          onClick={() => setHits(steps)}
        >
          {name}
          <svg viewBox="0 0 79 9" aria-hidden="true">
            {!steps.length && <rect className="hit" width={79} height={9} rx={1} />}
            {steps.length > 0 &&
              Array.from({ length: STEPS }, (_, step) => (
                <rect
                  key={step}
                  className={steps.includes(step) ? "hit" : ""}
                  x={step * 5}
                  width={4}
                  height={9}
                  rx={1}
                />
              ))}
          </svg>
        </button>
      ))}
    </div>
  );
};
