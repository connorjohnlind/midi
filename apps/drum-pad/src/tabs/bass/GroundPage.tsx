import { KEYS_ABOVE, LONGEST_CHORD, MOST_GROUND, scaleOf, STEPS } from "@connorjohnlind/midi";
import { Button, useValue } from "@connorjohnlind/ui";
import { Keyboard } from "../../Keyboard.tsx";
import { KeyDots } from "../../KeyDots.tsx";
import { fullName } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import { openOver } from "../chords/controls.ts";
import {
  addGroundNote,
  bass,
  chordOver,
  groundNow,
  hasChords,
  type Meeting,
  moveToChord,
  removeGroundNote,
  select,
  setGroundLength,
  setGroundNote,
  takeBasses,
} from "./bass.ts";
import { namesOf, strayText } from "./GroundStrip.tsx";

const OCTAVE = 12;
const LENGTHS = [4, 8, 12, 16, 24, 32, 48, LONGEST_CHORD];
const PARTS = ["", "¼", "½", "¾"];
const textOf = (length: number) => `${Math.floor(length / STEPS) || ""}${PARTS[(length % STEPS) / 4] ?? ""} bar`;

/** The next length in the list, or the same one at its end. */
const stepped = (length: number, by: 1 | -1) =>
  (by > 0 ? LENGTHS.find((each) => each > length) : LENGTHS.findLast((each) => each < length)) ?? length;

type GroundPageProps = {
  met: Meeting[];
  /** Where this time round the ground starts, in steps of the song. */
  from: number;
  /** The note that plays now, or null. */
  now: number | null;
};

/** Each note the bass rests on, to choose by hand: which one, how long, and how many. */
export const GroundPage = ({ met, from, now }: GroundPageProps) => {
  const { selected, follows, figure } = useValue(bass);
  const scale = scaleOf(useValue(harmony.key));
  const ground = groundNow();
  const open = Math.min(selected, ground.length - 1);
  const starts = ground.map((_, i) => from + ground.slice(0, i).reduce((sum, { length }) => sum + length, 0));
  return (
    <div className="melody-page touch-keys ground-page">
      <div className="page-row">
        <Button type="button" variant="ghost" disabled={ground.length >= MOST_GROUND} onClick={addGroundNote}>
          Add a note
        </Button>
        <Button type="button" variant="ghost" disabled={ground.length < 2} onClick={removeGroundNote}>
          Take out {fullName(ground[open].note)}
        </Button>
        <Button
          type="button"
          variant="ghost"
          title="Puts the lowest notes of your chords in place of these. Undo brings these back"
          disabled={!hasChords() || follows}
          onClick={takeBasses}
        >
          Copy the chords’
        </Button>
      </div>
      {hasChords() && <Stray met={met[open]} index={open} />}
      <div className="chord-keys scrolls">
        {ground.map(({ note, length }, i) => {
          const tones = chordOver(starts[i])?.chord.tones ?? [];
          const isNow = now === i;
          const marks = Array.from({ length: KEYS_ABOVE + 1 }, (_, key) => figure.low + key)
            .filter((key) => key === note || tones.includes(key % OCTAVE))
            .map((key) => ({ note: key, className: key === note ? (isNow ? "on full" : "on") : "tone" }));
          return (
            <div key={i} className={`chord-key${i === open ? " open" : ""}${isNow ? " now" : ""}`}>
              <div className="ground-note">
                <button type="button" aria-pressed={i === open} onClick={() => select(i)}>
                  {fullName(note)}
                  <small>{namesOf(met[i])}</small>
                </button>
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
              </div>
              <div>
                <KeyDots low={figure.low} scale={scale} />
                <Keyboard
                  low={figure.low}
                  label={`The note the bass rests on, now ${fullName(note)}`}
                  marks={marks}
                  onPress={(next) => setGroundNote(i, next)}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** How the open note gets on with its chord, and the two ways to bring them together. */
const Stray = ({ met, index }: { met: Meeting; index: number }) => {
  const text = strayText(met);
  const stray = met.chords.find(({ isIn }) => !isIn);
  return (
    <div className="stray-row">
      <span>{text || `${fullName(met.note)} is in its chord`}</span>
      {stray && (
        <>
          <Button type="button" variant="ghost" onClick={() => moveToChord(index)}>
            Move the bass
          </Button>
          <Button type="button" variant="ghost" onClick={() => openOver(stray.index)}>
            Change the chord
          </Button>
        </>
      )}
    </div>
  );
};
