import { mod, nameOf, STEPS } from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { Places } from "../../KnobPanel.tsx";
import { chords, chordsPlayer } from "../chords/chords.ts";
import { ChordKeys } from "./ChordKeys.tsx";
import { moveCursor, NEW_LENGTHS, openChord, setTools, tools } from "./actions.ts";
import { keysKnobs } from "./controls.ts";
import { melodics, melodicsPlayer } from "./melodics.ts";
import { fillPools, poolOf, setPools } from "./pools.ts";

const MODES = [
  { value: "choose", label: "Notes for each chord" },
  { value: "play", label: "Play along" },
];

/**
 * 25 keys for each chord, to choose the notes the line may play while that chord is there. The knobs say how it goes
 * through them. Or a key writes a note where the song is. A MIDI keyboard does the same while this page is open.
 */
export const Keys = () => {
  const { line, cursor, length, keys, everyChord } = useValue(tools);
  const isChoosing = keys === "choose";
  const { melody } = useValue(melodics.state).lines[line];
  const { loop } = useValue(chords);
  const isMelody = useIsOn(melodicsPlayer);
  const isChords = useIsOn(chordsPlayer);
  const song = useSongStep(isMelody || isChords);
  const step = isMelody ? song : null;
  const chord = openChord();
  const over = everyChord ? loop.map((_, i) => i) : [chord];
  return (
    <div className="melody-page touch-keys">
      <Toggle
        options={MODES}
        value={keys}
        onValueChange={(next) => setTools({ keys: next as "choose" | "play" })}
        ariaLabel="What a key does"
        uniformWidth
        fullWidth
      />
      {isChoosing ? (
        <>
          <Places knobs={keysKnobs()} name="keys" />
          <div className="choose">
            <Toggle
              options={[
                { value: "one", label: nameOf(loop[chord].notes) },
                { value: "all", label: "Every chord" },
              ]}
              value={everyChord ? "all" : "one"}
              onValueChange={(next) => setTools({ everyChord: next === "all" })}
              ariaLabel="Which chords to choose notes for"
              uniformWidth
              fullWidth
            />
            <Button type="button" variant="ghost" onClick={() => fillPools(line, over, "tones")}>
              Chord
            </Button>
            <Button type="button" variant="ghost" onClick={() => fillPools(line, over, "scale")}>
              Scale
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={!over.some((i) => poolOf(melody, i).length)}
              onClick={() => setPools(line, over, () => [])}
            >
              None
            </Button>
          </div>
        </>
      ) : (
        <header>
          <strong>
            {step === null ? `Bar ${Math.floor(cursor / STEPS) + 1}, step ${mod(cursor, STEPS) + 1}` : "Where it plays"}
          </strong>
          <Button
            type="button"
            variant="ghost"
            aria-label="Step back"
            disabled={step !== null}
            onClick={() => moveCursor(cursor - 1)}
          >
            −
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-label="Step on"
            disabled={step !== null}
            onClick={() => moveCursor(cursor + 1)}
          >
            +
          </Button>
        </header>
      )}
      <ChordKeys step={song} />
      {!isChoosing && (
        <Toggle
          options={NEW_LENGTHS.map((steps) => ({ value: String(steps), label: String(steps) }))}
          value={String(length)}
          onValueChange={(next) => setTools({ length: Number(next) })}
          ariaLabel="Length of the next note, in steps"
          uniformWidth
          fullWidth
        />
      )}
      <p>
        {isChoosing
          ? "Light the notes the line may play over each chord. A chord with none lit plays from the knobs on Shape."
          : "A note you play here stays: no knob, idea or change moves it. While nothing plays, it goes to the chord you play it over."}
      </p>
    </div>
  );
};
