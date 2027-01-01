import { STEPS } from "@connorjohnlind/midi";
import { Button, type StepLevel, useValue } from "@connorjohnlind/ui";
import { Lane } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { StepGrid } from "../../StepGrid.tsx";
import { chords, chordsPlayer, strikesNow, tapStrike } from "./chords.ts";
import { anotherPulse } from "./controls.ts";

const LOUD = 95;

/** The bar that the rhythm of the chords makes, to change by hand, and another one like it. */
export const Pulse = () => {
  const state = useValue(chords);
  const { hand } = state.pulse;
  const step = useSongStep(useIsOn(chordsPlayer));
  const from = step === null ? 0 : step - (step % STEPS);
  const strike = strikesNow(state);
  const levelOf = (velocity: number): StepLevel | undefined =>
    !velocity ? undefined : velocity >= LOUD ? "accent" : "normal";
  return (
    <div className="pulse">
      <Lane name="Strikes" text="tap one">
        <StepGrid
          label="Steps the chords are struck on"
          steps={Array.from({ length: STEPS }, (_, i) => ({
            level: levelOf(strike(from + i)),
            label: `Strike on step ${i + 1}`,
            hasDot: hand[i] !== undefined,
          }))}
          current={step === null ? null : step % STEPS}
          onTap={(i) => tapStrike(from + i)}
        />
      </Lane>
      <Button type="button" variant="ghost" onClick={() => anotherPulse(1)}>
        Another rhythm
      </Button>
    </div>
  );
};
