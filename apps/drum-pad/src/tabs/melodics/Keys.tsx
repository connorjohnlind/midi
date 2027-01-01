import { mod, nameOf, STEPS } from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { fullName } from "../../keyLayout.ts";
import { chords, chordsPlayer } from "../chords/chords.ts";
import { arpOf, clearArps, MOST_IN_ARP, setArp } from "./arps.ts";
import { ChordKeys } from "./ChordKeys.tsx";
import { moveCursor, NEW_LENGTHS, openChord, otherRhythm, setTools, steadyOf, steadyRhythm, tools } from "./actions.ts";
import { melodics, melodicsPlayer } from "./melodics.ts";

const MODES = [
  { value: "feed", label: "Arp for each chord" },
  { value: "play", label: "Play along" },
];
const PACES = [1, 2, 3, 4].map((every) => ({
  value: String(every),
  label: every === 1 ? "Every step" : `Every ${every}`,
}));

/**
 * 25 keys for each chord. Each chord has its own notes, which turn over the rhythm of the line while it is there, or a
 * key writes a note where the song is. A MIDI keyboard does the same while this page is open.
 */
export const Keys = () => {
  const { line, cursor, length, keys } = useValue(tools);
  const isFeed = keys === "feed";
  const { melody } = useValue(melodics.state).lines[line];
  const { loop } = useValue(chords);
  const isMelody = useIsOn(melodicsPlayer);
  const isChords = useIsOn(chordsPlayer);
  const song = useSongStep(isMelody || isChords);
  const step = isMelody ? song : null;
  const chord = openChord();
  const name = nameOf(loop[chord].notes);
  const arp = arpOf(melody, chord);
  return (
    <div className="melody-page touch-keys">
      <Toggle
        options={MODES}
        value={keys}
        onValueChange={(next) => setTools({ keys: next as "feed" | "play" })}
        ariaLabel="What a key does"
        uniformWidth
        fullWidth
      />
      {isFeed ? (
        <div className="fed" role="group" aria-label={`The notes over ${name}, in order`}>
          <strong>{name}</strong>
          {Array.from({ length: MOST_IN_ARP }, (_, i) => (
            <button
              key={i}
              type="button"
              disabled={i >= arp.length}
              aria-label={i < arp.length ? `Take out ${fullName(arp[i])}` : "Empty"}
              onClick={() => setArp(line, chord, arp.toSpliced(i, 1))}
            >
              {i < arp.length ? fullName(arp[i]) : ""}
            </button>
          ))}
        </div>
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
      {isFeed ? (
        <>
          <Toggle
            options={PACES}
            value={String(steadyOf(melody) ?? "")}
            onValueChange={(every) => steadyRhythm(Number(every))}
            ariaLabel="How often the arp plays"
            uniformWidth
            fullWidth
          />
          <div className="fed-tools">
            <Button type="button" variant="ghost" onClick={otherRhythm}>
              Uneven rhythm
            </Button>
            <Button type="button" variant="ghost" disabled={!arp.length} onClick={() => setArp(line, chord, [])}>
              Clear {name}
            </Button>
            <Button type="button" variant="ghost" disabled={!melody.arps} onClick={() => clearArps(line)}>
              Clear all
            </Button>
          </div>
        </>
      ) : (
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
        {isFeed
          ? "Tap up to eight notes over each chord, in order. They start over when the chord does. A chord without any plays the line's own melody."
          : "A note you play here stays: no knob, idea or change moves it. While nothing plays, it goes to the chord you play it over."}
      </p>
    </div>
  );
};
