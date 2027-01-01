import { nameOf } from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { Places } from "../../KnobPanel.tsx";
import { chords, chordsPlayer } from "../chords/chords.ts";
import { ChordKeys } from "./ChordKeys.tsx";
import { openChord, setTools, tools } from "./actions.ts";
import { keysKnobs } from "./controls.ts";
import { melodics, melodicsPlayer } from "./melodics.ts";
import { fillPools, poolOf, setPools } from "./pools.ts";

/**
 * 25 keys for each chord, to choose the notes the line may play while that chord is there. The knobs say how it goes
 * through them. A MIDI keyboard chooses them too, for the open chord.
 */
export const Keys = () => {
  const { line, everyChord } = useValue(tools);
  const { melody } = useValue(melodics.state).lines[line];
  const { loop } = useValue(chords);
  const isMelody = useIsOn(melodicsPlayer);
  const isChords = useIsOn(chordsPlayer);
  const song = useSongStep(isMelody || isChords);
  const chord = openChord();
  const over = everyChord ? loop.map((_, i) => i) : [chord];
  return (
    <div className="melody-page touch-keys">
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
      <ChordKeys step={song} />
      <p>Light the notes the line may play over each chord. A chord with none lit plays from the knobs on Shape.</p>
    </div>
  );
};
