import { STEPS } from "@connorjohnlind/midi";
import { Button, Select, type StepLevel, Toggle, useValue } from "@connorjohnlind/ui";
import { Lane } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { StepGrid } from "../../StepGrid.tsx";
import { everyPart } from "../../surface.ts";
import { type ChordPulse, chords, chordsPlayer, followLine, setPulse, strikesNow, tapStrike } from "./chords.ts";
import { anotherPulse } from "./controls.ts";

const HOW = [
  { value: "with", label: "With it" },
  { value: "gaps", label: "In its gaps" },
];
const OWN = "";
const LOUD = 95;

/** Where the rhythm of the chords comes from, and the bar that it makes, to change by hand. */
export const Pulse = () => {
  const state = useValue(chords);
  const { to, how, hand } = state.pulse;
  const lines = everyPart().filter(({ tab, line }) => tab !== "chords" && line);
  const step = useSongStep(useIsOn(chordsPlayer));
  const from = step === null ? 0 : step - (step % STEPS);
  const strike = strikesNow(state);
  const levelOf = (velocity: number): StepLevel | undefined =>
    !velocity ? undefined : velocity >= LOUD ? "accent" : "normal";
  return (
    <div className="pulse">
      <div className="pulse-from">
        <Select
          hideLabel
          label="Where the rhythm comes from"
          options={[
            { value: OWN, label: "Its own rhythm" },
            ...lines.map(({ id, label }) => ({ value: id, label: `From ${label}` })),
          ]}
          value={to ?? OWN}
          onValueChange={(next) => followLine(next || null)}
        />
        {to ? (
          <Toggle
            options={HOW}
            value={how}
            onValueChange={(next) => setPulse({ how: next as ChordPulse["how"] })}
            ariaLabel="How the chords take the line"
            uniformWidth
            fullWidth
          />
        ) : (
          <Button type="button" variant="ghost" onClick={() => anotherPulse(1)}>
            Another
          </Button>
        )}
      </div>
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
    </div>
  );
};
