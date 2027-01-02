import { nameOf, notesOf } from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { Places } from "../../KnobPanel.tsx";
import { chords, chordsPlayer } from "../chords/chords.ts";
import { ChordKeys } from "./ChordKeys.tsx";
import { openChord, setTools, tools } from "./actions.ts";
import { keysKnobs } from "./controls.ts";
import { melodics, melodicsPlayer } from "./melodics.ts";
import { type Fill, fillPools, FILLS, poolOf, setPools } from "./pools.ts";

const WORDS: Record<Fill, { name: string; why: string }> = {
  chord: { name: "Chord", why: "The notes of the chord" },
  scale: { name: "Scale", why: "The scale of the chord" },
  colors: { name: "Colors", why: "What the scale has besides the chord" },
  five: { name: "Five", why: "Five notes with air between them" },
  above: { name: "Above", why: "Another triad over this chord" },
  out: { name: "Out", why: "Notes that leave the key" },
  all: { name: "All", why: "Every key" },
};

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
            { value: "one", label: nameOf(notesOf(loop[chord]), loop[chord].built) },
            { value: "all", label: "Every chord" },
          ]}
          value={everyChord ? "all" : "one"}
          onValueChange={(next) => setTools({ everyChord: next === "all" })}
          ariaLabel="Which chords to choose notes for"
          uniformWidth
          fullWidth
        />
        {FILLS.map((fill) => (
          <Button
            key={fill}
            type="button"
            variant="ghost"
            title={`${WORDS[fill].why}. Tap again for another way.`}
            onClick={() => fillPools(line, over, fill)}
          >
            {WORDS[fill].name}
          </Button>
        ))}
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
    </div>
  );
};
