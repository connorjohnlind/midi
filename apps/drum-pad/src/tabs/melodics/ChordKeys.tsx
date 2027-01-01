import { chordAt, type LoopChord, mod, nameOf } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { Keyboard, type KeyMark } from "../../Keyboard.tsx";
import { KeyDots } from "../../KeyDots.tsx";
import { fullName, KEY_COUNT } from "../../keyLayout.ts";
import { transport } from "../../services.ts";
import { chords, chordsPlayer, dueAt, playedLoop, selectChord } from "../chords/chords.ts";
import { degreesOf } from "../chords/degrees.ts";
import { moveCursor, pressKey, tools } from "./actions.ts";
import { melodics } from "./melodics.ts";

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

type ChordKeysProps = {
  /** The notes of the open line, lit on every keyboard. */
  notes: number[];
  /** The one that sounds now. */
  sounding?: number;
};
/**
 * A 25-key keyboard for every chord of the loop: the chord's notes are tinted and numbered, and a dot above marks each
 * note of its scale. The chord that plays is marked.
 */
export const ChordKeys = ({ notes, sounding }: ChordKeysProps) => {
  const loop = playedLoop(useValue(chords));
  const { line, cursor, keys } = useValue(tools);
  const { low } = useValue(melodics.state).lines[line].melody;
  const step = useSongStep(useIsOn(chordsPlayer));
  const due = step === null ? null : dueAt(step).index;
  const places = placesOf(loop);
  const total = places[places.length - 1].end;
  const isWriting = keys === "play" && transport.stepAt(performance.now()) === null;
  const inLoop = mod(cursor, total);
  const press = (note: number, { start, end }: { start: number; end: number }) => {
    if (isWriting && (inLoop < start || inLoop >= end)) moveCursor(start);
    pressKey(note);
  };
  return (
    <div className="chord-keys">
      {places.map(({ chord, start, end }, i) => {
        const { scale, tones } = chordAt(loop, start);
        const degrees = degreesOf(chord.notes);
        const isNow = due === null ? isWriting && inLoop >= start && inLoop < end : due === i;
        const marks: KeyMark[] = Array.from({ length: KEY_COUNT }, (_, key) => low + key).flatMap((note) => {
          const isTone = tones.includes(note % OCTAVE);
          const isLit = notes.includes(note);
          if (!isTone && !isLit) return [];
          const isHeard = note === sounding && (due === null || isNow);
          return [{ note, className: isHeard ? "on full" : isLit ? "on" : "tone", label: degrees[note % OCTAVE] }];
        });
        const name = nameOf(chord.notes);
        return (
          <div key={i} className={isNow ? "chord-key now" : "chord-key"}>
            <button type="button" aria-label={`Hear ${name}`} onClick={() => selectChord(i)}>
              {name}
            </button>
            <div>
              <KeyDots low={low} scale={scale} />
              <Keyboard
                low={low}
                label={`Keys over ${name}, from ${fullName(low)}`}
                marks={marks}
                onPress={(note) => press(note, { start, end })}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
