import { STEPS } from "@connorjohnlind/midi";
import { type StepLevel, Toggle, useValue } from "@connorjohnlind/ui";
import { Lane } from "../../components.tsx";
import { Group } from "../../Group.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { StepGrid } from "../../StepGrid.tsx";
import { everyPart } from "../../surface.ts";
import { chords, chordsPlayer, type Following, heardLine, setFollow, struckBy, tapStrike } from "./chords.ts";

const HOW = [
  { value: "with", label: "With it" },
  { value: "gaps", label: "In its gaps" },
];
const LOUD = 100;

/** Which line of another part the chords play with, and the bar that comes of it. */
export const Strikes = () => {
  const { follow } = useValue(chords);
  const { to, how, amount } = follow;
  const parts = everyPart().filter(({ tab, line }) => tab !== "chords" && line);
  const step = useSongStep(useIsOn(chordsPlayer));
  const from = step === null ? 0 : step - (step % STEPS);
  const strikes = struckBy(follow);
  const line = heardLine(to);
  const levelOf = (velocity: number): StepLevel | undefined =>
    !velocity ? undefined : velocity >= LOUD ? "accent" : "normal";
  const row = (velocityAt: (step: number) => number, isTapped: boolean) =>
    Array.from({ length: STEPS }, (_, i) => ({
      level: levelOf(velocityAt(from + i)),
      ...(isTapped && { label: `Strike on step ${i + 1}`, hasDot: follow.hand[i] !== undefined }),
    }));
  const current = step === null ? null : step % STEPS;
  return (
    <>
      <Group title="Play the chords with">
        <div className="follow-lines">
          {[{ id: null, label: "Nobody, held" }, ...parts].map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={to === id} onClick={() => setFollow({ to: id })}>
              {label}
            </button>
          ))}
        </div>
      </Group>
      {line && (
        <div className="follow-how">
          <Toggle
            options={HOW}
            value={how}
            onValueChange={(next) => setFollow({ how: next as Following["how"] })}
            ariaLabel="How the chords follow the line"
            uniformWidth
            fullWidth
          />
          <label className="lines-fader">
            How much
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={amount}
              onChange={(event) => setFollow({ amount: Number(event.target.value) })}
            />
          </label>
        </div>
      )}
      <div className="follow-bar">
        {line && (
          <Lane name={everyPart().find(({ id }) => id === to)!.label} text="listens">
            <StepGrid label="The line the chords listen to" steps={row(line.velocityAt, false)} current={current} />
          </Lane>
        )}
        <Lane name="Chords" text="tap to change">
          <StepGrid
            label="Steps the chords are struck on"
            steps={row(strikes, true)}
            current={current}
            onTap={(i) => tapStrike(from + i)}
          />
        </Lane>
      </div>
    </>
  );
};
