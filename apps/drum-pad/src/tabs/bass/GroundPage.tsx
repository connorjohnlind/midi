import { chordAt, LONGEST_CHORD, MOST_GROUND, scaleOf, STEPS } from "@connorjohnlind/midi";
import { Button, useValue } from "@connorjohnlind/ui";
import { Keyboard } from "../../Keyboard.tsx";
import { KeyDots } from "../../KeyDots.tsx";
import { fullName } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import {
  addGroundNote,
  bass,
  groundNow,
  placeAt,
  removeGroundNote,
  select,
  setGroundLength,
  setGroundNote,
  takeFromChords,
} from "./bass.ts";
import { chordName } from "./GroundStrip.tsx";

const OCTAVE = 12;
const LENGTHS = [4, 8, 12, 16, 24, 32, 48, LONGEST_CHORD];
const PARTS = ["", "¼", "½", "¾"];
const textOf = (length: number) => `${Math.floor(length / STEPS) || ""}${PARTS[(length % STEPS) / 4] ?? ""} bar`;

/** The next length in the list, or the same one at its end. */
const stepped = (length: number, by: 1 | -1) =>
  (by > 0 ? LENGTHS.find((each) => each > length) : LENGTHS.findLast((each) => each < length)) ?? length;

/** Each note the bass rests on, to choose by hand: which one, how long, and how many. */
export const GroundPage = ({ step }: { step: number | null }) => {
  const { lead, selected, ground: own, figure } = useValue(bass);
  const scale = scaleOf(useValue(harmony.key));
  const ground = groundNow();
  const isOwn = lead === "bass";
  const due = step === null ? null : placeAt(step).index;
  return (
    <div className="melody-page touch-keys ground-page">
      <div className="page-row">
        {isOwn ? (
          <>
            <Button type="button" variant="ghost" disabled={own.length >= MOST_GROUND} onClick={addGroundNote}>
              Add a note
            </Button>
            <Button type="button" variant="ghost" disabled={own.length < 2} onClick={removeGroundNote}>
              Take out {fullName(ground[Math.min(selected, ground.length - 1)].note)}
            </Button>
          </>
        ) : (
          <Button type="button" onClick={takeFromChords}>
            Go on from these notes
          </Button>
        )}
      </div>
      <div className="chord-keys scrolls">
        {ground.map((each, i) => {
          const { note, length, over } = each;
          const tones = over ? chordAt([{ length, notes: [note, ...over], pins: [] }], 0).tones : [];
          const isNow = due === i;
          const marks = Array.from({ length: 2 * OCTAVE + 1 }, (_, key) => figure.low + key)
            .filter((key) => key === note || tones.includes(key % OCTAVE))
            .map((key) => ({ note: key, className: key === note ? (isNow ? "on full" : "on") : "tone" }));
          return (
            <div key={i} className={`chord-key${i === selected ? " open" : ""}${isNow ? " now" : ""}`}>
              <div className="ground-note">
                <button type="button" aria-pressed={i === selected} onClick={() => select(i)}>
                  {fullName(note)}
                  <small>{chordName(each)}</small>
                </button>
                {isOwn ? (
                  <span>
                    <button
                      type="button"
                      aria-label="Shorter"
                      disabled={length <= LENGTHS[0]}
                      onClick={() => setGroundLength(i, stepped(length, -1))}
                    >
                      −
                    </button>
                    <small>{textOf(length)}</small>
                    <button
                      type="button"
                      aria-label="Longer"
                      disabled={length >= LONGEST_CHORD}
                      onClick={() => setGroundLength(i, stepped(length, 1))}
                    >
                      +
                    </button>
                  </span>
                ) : (
                  <small>{textOf(length)}</small>
                )}
              </div>
              <div>
                <KeyDots low={figure.low} scale={scale} />
                <Keyboard
                  low={figure.low}
                  label={`The note the bass rests on, now ${fullName(note)}`}
                  marks={marks}
                  {...(isOwn && { onPress: (next: number) => setGroundNote(i, next) })}
                />
              </div>
            </div>
          );
        })}
      </div>
      <p>
        {isOwn
          ? "Press the key each part rests on. Another note needs another chord, so its chord goes."
          : "These are the basses of your chords. Change them in Chords, or go on from them here."}
      </p>
    </div>
  );
};
