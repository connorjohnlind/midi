import { STEPS, type Take, type TakeState } from "@connorjohnlind/midi";
import { Button, useValue } from "@connorjohnlind/ui";
import { useSongStep } from "./hooks.ts";
import { transport } from "./services.ts";

/** The longest pattern of an Elektron box, in steps. */
const LONGEST_PATTERN = 128;
const STEPS_PER_BEAT = 4;
/** What a screen reader says as the take moves on, without every count. */
const SAID: Record<TakeState["phase"], string> = {
  idle: "",
  armed: "Armed. Recording starts at the top of the loop.",
  recording: "Recording",
  done: "Recorded. The box plays it now.",
};
const ACTIONS: Record<TakeState["phase"], string> = {
  idle: "Record into the box",
  armed: "Cancel recording",
  recording: "Cancel recording",
  done: "Record into the box again",
};

/** `length` is the cycle's, in steps. */
type TakeProps = { take: Take; length: number };

/** Plays one cycle for the box to record. The button counts down, then shows the bar. */
export const TakeButton = ({ take, length }: TakeProps) => {
  const { phase, start, length: taken } = useValue(take.state);
  const isOn = phase === "armed" || phase === "recording";
  const step = useSongStep(isOn);

  const label = {
    idle: "Record",
    armed: step === null ? "Armed" : countdown(length - (step % length)),
    recording: `Bar ${Math.floor(Math.max(0, (step ?? start) - start) / STEPS) + 1} of ${Math.ceil(taken / STEPS)}`,
    done: "Again",
  }[phase];

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        className={`take take-${phase}`}
        aria-label={ACTIONS[phase]}
        onClick={() => (isOn ? take.cancel() : take.arm())}
      >
        <span className="take-dot" aria-hidden="true" />
        {label}
      </Button>
      <span className="unseen" role="status">
        {SAID[phase]}
      </span>
    </>
  );
};

/** Shown only when a take wouldn't record right. */
export const TakeWarning = ({ take, length }: TakeProps) => {
  const { phase } = useValue(take.state);
  const text = warning(phase, length);
  return text && <p className="take-warning">{text}</p>;
};

function warning(phase: TakeState["phase"], length: number) {
  if (length % STEPS)
    return "This loop isn’t whole bars, so it won’t record in line with the pattern. Change Loop length.";
  if (length > LONGEST_PATTERN)
    return "This loop is longer than the box’s longest pattern, 8 bars, so it would record over itself.";
  if (phase !== "idle" && transport.sync === "own")
    return "The box isn’t sending its clock, so this won’t record in line.";
  return "";
}

function countdown(steps: number) {
  const beats = Math.ceil(steps / STEPS_PER_BEAT);
  if (beats > STEPS / STEPS_PER_BEAT) return `In ${Math.ceil(steps / STEPS)} bars`;
  return `In ${beats} ${beats === 1 ? "beat" : "beats"}`;
}
