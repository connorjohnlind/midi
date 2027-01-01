import { chordAt, type LoopChord, mod, nameOf, STEPS } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { Keyboard, type KeyMark } from "../../Keyboard.tsx";
import { KeyDots } from "../../KeyDots.tsx";
import { fullName, KEY_COUNT } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import { chords, playedLoop, selectChord } from "../chords/chords.ts";
import { degreesOf } from "../chords/degrees.ts";
import { moveCursor, pressKey, setTools, tools } from "./actions.ts";
import { melodics, soundingAt, soundsIn } from "./melodics.ts";
import { poolOf } from "./pools.ts";

const OCTAVE = 12;

/** Each chord of the loop that is played, with the steps it is there for. */
function placesOf(loop: LoopChord[]) {
  let end = 0;
  return loop.map((chord) => {
    const start = end;
    end += chord.length;
    return { chord, start, end };
  });
}

/** What a line plays from one step to another, the first time around. */
const notesIn = (line: number, start: number, end: number) =>
  Array.from({ length: Math.ceil(end / STEPS) - Math.floor(start / STEPS) }, (_, i) =>
    soundsIn(line, Math.floor(start / STEPS) + i),
  )
    .flat()
    .filter(({ step }) => step >= start && step < end)
    .map(({ note }) => note);

/**
 * A 25-key keyboard for every chord of the loop, each with its own notes for the open line. The chord's notes are tinted
 * and numbered, and a dot above marks each note of its scale.
 */
export const ChordKeys = ({ step }: { step: number | null }) => {
  const state = useValue(chords);
  const loop = playedLoop(state);
  const { line, cursor, keys, chord: open } = useValue(tools);
  const { melody } = useValue(melodics.state).lines[line];
  const { low } = melody;
  const isChoosing = keys === "choose";
  const due = step === null ? null : harmony.placeAt(step)?.index;
  const sounding = step === null ? null : soundingAt(line, step);
  const places = placesOf(loop);
  const total = places[places.length - 1].end;
  const isWriting = !isChoosing && step === null;
  const inLoop = mod(cursor, total);
  const press = (note: number, i: number) => {
    const { start, end } = places[i];
    if (isWriting && (inLoop < start || inLoop >= end)) moveCursor(start);
    pressKey(note, i);
  };
  return (
    <div className="chord-keys">
      {places.map(({ chord, start, end }, i) => {
        const { scale, tones } = chordAt(loop, start);
        const degrees = degreesOf(chord.notes);
        const isNow = due === i;
        const isOpen = isChoosing
          ? Math.min(open, loop.length - 1) === i
          : isWriting && inLoop >= start && inLoop < end;
        const lit = isChoosing ? poolOf(melody, i) : notesIn(line, start, end);
        const marks: KeyMark[] = Array.from({ length: KEY_COUNT }, (_, key) => low + key).flatMap((note) => {
          const isTone = tones.includes(note % OCTAVE);
          const isLit = lit.includes(note) || (isNow && note === sounding?.note);
          if (!isTone && !isLit) return [];
          const isHeard = isNow && note === sounding?.note;
          return [{ note, className: isHeard ? "on full" : isLit ? "on" : "tone", label: degrees[note % OCTAVE] }];
        });
        const name = nameOf(chord.notes);
        return (
          <div key={i} className={`chord-key${isOpen ? " open" : ""}${isNow ? " now" : ""}`}>
            <button
              type="button"
              aria-pressed={isOpen}
              aria-label={`Open and hear ${name}`}
              onClick={() => {
                setTools({ chord: i });
                selectChord(i);
              }}
            >
              {name}
            </button>
            <div>
              <KeyDots low={low} scale={scale} />
              <Keyboard
                low={low}
                label={`Keys over ${name}, from ${fullName(low)}`}
                marks={marks}
                onPress={(note) => press(note, i)}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
