import { type LivingBeat, livingBar, STEPS } from "@connorjohnlind/midi";
import { ROUND, showBar } from "./state.ts";

const LINE = 5;
const HEIGHT = 6 * LINE;

/** The 8 bars of the round, all of them ahead of time. Tap one to go there. */
export const RoundMap = ({ beat, round, shown }: { beat: LivingBeat; round: number; shown: number }) => (
  <div className="round-map" role="group" aria-label="Bars of this round">
    {Array.from({ length: ROUND }, (_, bar) => {
      const number = round * ROUND + bar;
      return (
        <button
          key={bar}
          type="button"
          aria-pressed={bar === shown}
          aria-label={`Bar ${number + 1}`}
          onClick={() => showBar(bar)}
        >
          <svg viewBox={`0 0 ${STEPS} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
            {livingBar(beat, number).map((line, i) =>
              line.map(
                (hit, step) =>
                  hit && (
                    <rect
                      key={`${i} ${step}`}
                      className={hit.why}
                      x={step}
                      y={i * LINE}
                      width={0.85}
                      height={LINE - 1}
                      opacity={0.35 + (0.65 * hit.velocity) / 127}
                    />
                  ),
              ),
            )}
          </svg>
          <span>
            {number + 1}
            {Object.hasOwn(beat.locks, number) ? " kept" : ""}
          </span>
          <em style={{ height: `${beat.stray[bar] * beat.rules.leash * 100}%` }} />
        </button>
      );
    })}
  </div>
);
