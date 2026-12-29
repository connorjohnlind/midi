import { NOTE_NAMES, STEPS, type WrittenLine } from "@connorjohnlind/midi";
import { barsText } from "../../text.ts";

const NOTE_HEIGHT = 14;
const LANE_HEIGHT = 72;

type WrittenNotesProps = {
  line: WrittenLine;
  /** The step of the song playing now, or null. */
  step: number | null;
  muted: boolean;
};

/** A written melody, one bar to a row, with higher notes higher up. */
export const WrittenNotes = ({ line: { steps, notes }, step, muted }: WrittenNotesProps) => {
  const pitches = notes.map(({ note }) => note);
  const low = Math.min(...pitches);
  const span = Math.max(1, Math.max(...pitches) - low);
  const now = step === null ? null : step % steps;
  const names = notes.map(({ note }) => nameOf(note)).join(", ");
  // Where each note ends: when it is over, or when the next one starts.
  const ends = notes.map(({ step, length }, i) => Math.min(step + length, notes[i + 1]?.step ?? steps));
  return (
    <div className="card lane-list" style={{ opacity: muted ? 0.5 : 1 }}>
      <div role="img" aria-label={`${barsText(Math.ceil(steps / STEPS))}: ${names}`} className="written">
        {Array.from({ length: Math.ceil(steps / STEPS) }, (_, bar) => {
          const from = bar * STEPS;
          const to = Math.min(from + STEPS, steps);
          return (
            <div key={bar} style={{ width: percent(to - from), height: LANE_HEIGHT }}>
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
                      bottom: ((note - low) / span) * (LANE_HEIGHT - NOTE_HEIGHT),
                      height: NOTE_HEIGHT,
                      opacity: isSounding ? 1 : 0.4 + (velocity / 127) * 0.6,
                    }}
                  >
                    {start === step && nameOf(note)}
                  </b>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const percent = (steps: number) => `${(steps / STEPS) * 100}%`;
const nameOf = (note: number) => `${NOTE_NAMES[note % 12]}${Math.floor(note / 12) - 1}`;
