import { STEPS, type WrittenLine } from "@connorjohnlind/midi";
import type { MouseEvent } from "react";
import { useIsWide } from "../../hooks.ts";
import { fullName } from "../../keyLayout.ts";
import { barsText } from "../../text.ts";

const NOTE_HEIGHT = 14;
const LANE_HEIGHT = 72;
/** Lower, so a long phrase and the keys below it fit on a phone. */
const LONG_LANE_HEIGHT = 40;
const MOST_TALL_BARS = 2;
/** On a laptop the bars share one height, and a few are no taller than this. */
const WIDE_HEIGHT = 170;
const WIDE_LANE_HEIGHT = 140;

type WrittenNotesProps = {
  line: WrittenLine;
  /** The step of the song playing now, or null. */
  step: number | null;
  muted: boolean;
  /** The part of it being edited. */
  chosen?: { step: number; length: number } | null;
  /** Where it starts again. What comes after is drawn faintly. */
  until?: number;
  /** Called with the step that was tapped. */
  onChoose?: (step: number) => void;
};

/** A written melody, one bar to a row, with higher notes higher up. */
export const WrittenNotes = ({
  line: { steps, notes },
  step,
  muted,
  chosen,
  until = steps,
  onChoose,
}: WrittenNotesProps) => {
  const pitches = notes.map(({ note }) => note);
  const low = Math.min(...pitches);
  const span = Math.max(1, Math.max(...pitches) - low);
  const now = step === null ? null : step % steps;
  const names = notes.map(({ note }) => fullName(note)).join(", ");
  // Where each note ends: when it is over, or when the next one starts.
  const ends = notes.map(({ step, length }, i) => Math.min(step + length, notes[i + 1]?.step ?? steps));
  const bars = Math.ceil(steps / STEPS);
  const isWide = useIsWide();
  const height = isWide
    ? Math.max(NOTE_HEIGHT * 2, Math.min(WIDE_LANE_HEIGHT, Math.floor(WIDE_HEIGHT / bars)))
    : onChoose && bars > MOST_TALL_BARS
      ? LONG_LANE_HEIGHT
      : LANE_HEIGHT;
  return (
    <div role="img" aria-label={`${barsText(bars)}: ${names}`} className="written" style={{ opacity: muted ? 0.5 : 1 }}>
      {Array.from({ length: bars }, (_, bar) => {
        const from = bar * STEPS;
        const to = Math.min(from + STEPS, steps);
        return (
          <div
            key={bar}
            style={{ width: percent(to - from), height }}
            onClick={onChoose && ((event) => onChoose(from + stepUnder(event, to - from)))}
          >
            {chosen && chosen.step < to && chosen.step + chosen.length > from && (
              <u
                style={{
                  left: `${((Math.max(chosen.step, from) - from) / (to - from)) * 100}%`,
                  right: `${((to - Math.min(chosen.step + chosen.length, to)) / (to - from)) * 100}%`,
                }}
              />
            )}
            {now !== null && now >= from && now < to && (
              <i className="playhead" style={{ left: `${((now - from) / (to - from)) * 100}%` }} />
            )}
            {notes.map(({ step, note, velocity }, i) => {
              const start = Math.max(step, from);
              const end = Math.min(ends[i], to);
              if (start >= end) return null;
              const isSounding = now !== null && now >= step && now < ends[i];
              return (
                <b
                  key={step}
                  className={isSounding ? "sounding" : ""}
                  style={{
                    left: `${((start - from) / (to - from)) * 100}%`,
                    width: `${((end - start) / (to - from)) * 100}%`,
                    bottom: ((note - low) / span) * (height - NOTE_HEIGHT),
                    height: NOTE_HEIGHT,
                    opacity: step >= until ? 0.25 : isSounding ? 1 : 0.4 + (velocity / 127) * 0.6,
                  }}
                >
                  {start === step && fullName(note)}
                </b>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};

/** Which of a row's steps was tapped. */
const stepUnder = ({ currentTarget, clientX }: MouseEvent, steps: number) => {
  const { left, width } = currentTarget.getBoundingClientRect();
  return Math.max(0, Math.min(steps - 1, Math.floor(((clientX - left) / width) * steps)));
};
const percent = (steps: number) => `${(steps / STEPS) * 100}%`;
