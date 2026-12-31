import { hasHits, hitGaps, isHit, PLAY_START, type PlayKnobId, spanOf, STEPS } from "@connorjohnlind/midi";
import { Knob, StepCell, Toggle, useValue } from "@connorjohnlind/ui";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { swing } from "../../services.ts";
import { barsText } from "../../text.ts";
import {
  chords,
  chordsPlayer,
  loopLength,
  meetSteps,
  playKnobs,
  setOnChange,
  setPlayKnob,
  toggleHit,
} from "./chords.ts";
import { nameOfKnob, playText, RHYTHM_KNOBS } from "./knobs.ts";

const SIZE = 44;
/** The most steps in one line. A longer row is split in two. */
const LINE = 16;
const WAITING = [
  { value: "wait", label: "Chords wait for a hit" },
  { value: "start", label: "Also as they start" },
];

const lengthText = (steps: number) => (steps % STEPS ? `${steps} steps` : barsText(steps / STEPS));

/** The row of hits that says when chords are struck, and the knobs that shape it. */
export const HitsCard = () => {
  const state = useValue(chords);
  const { play } = state;
  const steps = Array.from({ length: spanOf(play) }, (_, step) => step);
  const current = useSongStep(useIsOn(chordsPlayer));
  const isWritten = hasHits(play);
  return (
    <section className="card hits-card" aria-label="Hits">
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
                level={on ? "accent" : undefined}
                current={current !== null && current % steps.length === step}
              />
            </button>
          );
        })}
      </div>
      <p>{isWritten ? <HitsText /> : "Each chord is struck once, as it starts. Tap steps to write your own hits."}</p>
      {isWritten && (
        <Toggle
          options={WAITING}
          value={play.onChange ? "start" : "wait"}
          onValueChange={(next) => setOnChange(next === "start")}
          ariaLabel="When a new chord is struck"
          size="compact"
          uniformWidth
          fullWidth
        />
      )}
      <PlayKnobGrid ids={RHYTHM_KNOBS} />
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
        ? " steps apart, the same every time round."
        : ` steps apart. The hits and the chords line up again after ${lengthText(meet)}.`}
    </>
  );
};

/** Knobs that move the whole loop, four to a row. */
export const PlayKnobGrid = ({ ids, children }: { ids: PlayKnobId[]; children?: React.ReactNode }) => {
  const knobs = playKnobs(useValue(chords));
  useValue(swing);
  return (
    <div className="chord-knobs">
      {ids.map((id) => (
        <div key={id}>
          <Knob
            label={nameOfKnob(id)}
            showLabel={false}
            centerLabel={playText(id, knobs)}
            value={knobs[id]}
            start={PLAY_START[id]}
            size={SIZE}
            onChange={(value) => setPlayKnob(id, value)}
          />
          <span aria-hidden="true">{nameOfKnob(id)}</span>
        </div>
      ))}
      {children}
    </div>
  );
};
