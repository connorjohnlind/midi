import { hasHits, hitGaps, isHit, spanOf, STEPS } from "@connorjohnlind/midi";
import { Button, StepCell, useValue } from "@connorjohnlind/ui";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { barsText } from "../../text.ts";
import { chords, chordsPlayer, loopLength, meetSteps, setOnChange, toggleHit } from "./chords.ts";

/** The most steps in one line. A longer row is split in two. */
const LINE = 16;

const lengthText = (steps: number) => (steps % STEPS ? `${steps} steps` : barsText(steps / STEPS));

/** The row of hits that says when chords are struck. */
export const Hits = () => {
  const state = useValue(chords);
  const { play } = state;
  const steps = Array.from({ length: spanOf(play) }, (_, step) => step);
  const current = useSongStep(useIsOn(chordsPlayer));
  const isWritten = hasHits(play);
  return (
    <section className="hits-part" aria-label="Hits">
      <div
        className="hits"
        style={{
          gridTemplateColumns: `repeat(${steps.length > LINE ? Math.ceil(steps.length / 2) : steps.length}, 1fr)`,
        }}
      >
        {steps.map((step) => {
          const on = isWritten && isHit(step, play);
          return (
            <button
              key={step}
              type="button"
              aria-label={`Hit on step ${step + 1}`}
              aria-pressed={on}
              onClick={() => toggleHit(step)}
            >
              <StepCell
                height={32}
                level={on ? "accent" : undefined}
                current={current !== null && current % steps.length === step}
              />
            </button>
          );
        })}
      </div>
      <div className="hits-text">
        <p>{isWritten ? <HitsText /> : "Each chord is struck as it starts. Tap steps to write hits."}</p>
        {isWritten && (
          <Button
            type="button"
            variant="ghost"
            aria-pressed={play.onChange}
            title="Strike a new chord as it starts, or let it wait for a hit"
            onClick={() => setOnChange(!play.onChange)}
          >
            New chords too
          </Button>
        )}
      </div>
    </section>
  );
};

const HitsText = () => {
  const state = useValue(chords);
  const meet = meetSteps(state);
  return (
    <>
      <strong>{hitGaps(state.play).join(" ")}</strong>
      {meet === loopLength(state)
        ? " steps apart, the same each time."
        : ` steps apart, together again after ${lengthText(meet)}.`}
    </>
  );
};
