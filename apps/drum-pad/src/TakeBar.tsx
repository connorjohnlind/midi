import { STEPS, type Take, type TakeState } from "@connorjohnlind/midi";
import { Button, useValue } from "@connorjohnlind/ui";
import type { ReactNode } from "react";
import { useSongStep } from "./hooks.ts";
import { transport } from "./services.ts";

/** The longest pattern of an Elektron box, in steps. */
const LONGEST_PATTERN = 128;
const LABELS: Record<TakeState["phase"], string> = {
  idle: "Record",
  armed: "Cancel",
  recording: "Cancel",
  done: "Record again",
};

type TakeBarProps = { take: Take; length: number; children?: ReactNode };

/** Plays one cycle for the box to record, from a single button. */
export const TakeBar = ({ take, length, children }: TakeBarProps) => {
  const { phase, start, length: taken } = useValue(take.state);
  const isOn = phase === "armed" || phase === "recording";
  const step = useSongStep(isOn);
  const bars = (steps: number) => `${steps / STEPS} ${steps > STEPS ? "bars" : "bar"}`;

  const press = () => (isOn ? take.cancel() : take.arm());
  const beats = step === null ? 0 : Math.ceil((length - (step % length)) / 4);
  const said = {
    idle: `Plays ${length % STEPS ? "one loop" : bars(length)} once, for the box to record.`,
    armed:
      step === null
        ? "Armed. Waiting for play on the box."
        : `Armed. Starts in ${beats} ${beats === 1 ? "beat" : "beats"}.`,
    recording: `Recording bar ${Math.floor(Math.max(0, (step ?? start) - start) / STEPS) + 1} of ${Math.ceil(taken / STEPS)}`,
    done: "Done, and silent here. The box plays it now.",
  }[phase];

  return (
    <section className={`card take take-${phase}`} aria-label="Record into the box">
      <div className="take-row">
        <Button type="button" variant="ghost" onClick={press}>
          <span className="take-dot" aria-hidden="true" />
          {LABELS[phase]}
        </Button>
        <strong role="status">{said}</strong>
      </div>
      {children}
      <p className="status-hint">{takeHint(phase, length)}</p>
    </section>
  );
};

function takeHint(phase: TakeState["phase"], length: number) {
  if (length % STEPS)
    return "This loop isn’t whole bars, so it won’t line up with the pattern. Change Loop length first.";
  if (length > LONGEST_PATTERN)
    return "This is longer than the box’s longest pattern, 128 steps, so it will record over itself.";
  if (phase === "done")
    return "Old notes stay on steps the new part doesn’t use. To clear them, hold NO and the track’s TRIG key on the box for one loop.";
  if (transport.sync === "own") return "The box isn’t sending its clock, so a recording won’t line up.";
  return `Leave live recording on, with a ${length}-step pattern. The box records anything else you play from here too.`;
}
