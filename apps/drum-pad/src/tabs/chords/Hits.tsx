import { hasHits, hitGaps, isHit, spanOf, STEPS } from "@connorjohnlind/midi";
import { Button, useValue } from "@connorjohnlind/ui";
import { Lane } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { StepGrid } from "../../StepGrid.tsx";
import { barsText } from "../../text.ts";
import { chords, chordsPlayer, loopLength, meetSteps, setOnChange, toggleHit } from "./chords.ts";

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
      <Lane name="Hits" text={`${steps.length} steps`}>
        <StepGrid
          label="Steps to strike the chords on"
          steps={steps.map((step) => ({
            level: isWritten && isHit(step, play) ? "accent" : undefined,
            label: `Hit on step ${step + 1}`,
          }))}
          current={current === null ? null : current % steps.length}
          onTap={toggleHit}
        />
      </Lane>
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
