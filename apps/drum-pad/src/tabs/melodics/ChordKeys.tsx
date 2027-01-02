import { chordAt, type LoopChord, nameOf, notesOf } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { Keyboard, type KeyMark } from "../../Keyboard.tsx";
import { KeyDots } from "../../KeyDots.tsx";
import { fullName, KEY_COUNT } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import { chords, playedLoop, selectChord } from "../chords/chords.ts";
import { degreesOf } from "../chords/degrees.ts";
import { pressKey, setTools, tools } from "./actions.ts";
import { melodics, soundingAt } from "./melodics.ts";
import { poolOf } from "./pools.ts";

const OCTAVE = 12;

/** Each chord of the loop that is played, with the step it starts on. */
function placesOf(loop: LoopChord[]) {
  let end = 0;
  return loop.map((chord) => {
    const start = end;
    end += chord.length;
    return { chord, start };
  });
}

/**
 * A 25-key keyboard for every chord of the loop, each with the notes the open line may play. The chord's notes are tinted
 * and numbered, and a dot above marks each note of its scale.
 */
export const ChordKeys = ({ step }: { step: number | null }) => {
  const state = useValue(chords);
  const loop = playedLoop(state);
  const { line, chord: open } = useValue(tools);
  const { melody } = useValue(melodics.state).lines[line];
  const { low } = melody;
  const due = step === null ? null : harmony.placeAt(step)?.index;
  const sounding = step === null ? null : soundingAt(line, step);
  const places = placesOf(loop);
  return (
    <div className="chord-keys scrolls">
      {places.map(({ chord, start }, i) => {
        const { scale, tones } = chordAt(loop, start);
        const degrees = degreesOf(notesOf(chord), chord.built);
        const isNow = due === i;
        const isOpen = Math.min(open, loop.length - 1) === i;
        const lit = poolOf(melody, i);
        const marks: KeyMark[] = Array.from({ length: KEY_COUNT }, (_, key) => low + key).flatMap((note) => {
          const isTone = tones.includes(note % OCTAVE);
          const isLit = lit.includes(note) || (isNow && note === sounding?.note);
          if (!isTone && !isLit) return [];
          const isHeard = isNow && note === sounding?.note;
          return [{ note, className: isHeard ? "on full" : isLit ? "on" : "tone", label: degrees[note % OCTAVE] }];
        });
        const name = nameOf(notesOf(chord), chord.built);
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
                onPress={(note) => pressKey(note, i)}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
