import { mod, STEPS } from "@connorjohnlind/midi";
import { buildScaleDegreeByPitchClass, Button, Toggle, useValue } from "@connorjohnlind/ui";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { Keyboard } from "../../Keyboard.tsx";
import { fullName } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import {
  fedPitches,
  feed,
  mostFed,
  moveCursor,
  NEW_LENGTHS,
  otherRhythm,
  pressKey,
  setTools,
  tools,
} from "./actions.ts";
import { melodics, melodicsPlayer, soundingAt, soundsIn } from "./melodics.ts";

const OCTAVE = 12;

const MODES = [
  { value: "feed", label: "Give it notes" },
  { value: "play", label: "Play along" },
];

/**
 * 25 keys for your own notes. They give a line its pitches, which turn over the rhythm it has, or write notes where the
 * song is. A MIDI keyboard does the same while this page is open.
 */
export const Keys = () => {
  const { line, cursor, length, keys } = useValue(tools);
  const isFeed = keys === "feed";
  const { melody } = useValue(melodics.state).lines[line];
  const { root } = useValue(harmony.key);
  const step = useSongStep(useIsOn(melodicsPlayer));
  const degrees = buildScaleDegreeByPitchClass(root);
  const sounding = step === null ? null : soundingAt(line, step);
  const bar = Math.floor((step ?? cursor) / STEPS);
  const fed = fedPitches(melody);
  const heard = new Set(isFeed ? fed : soundsIn(line, bar).map(({ note }) => note));
  if (sounding) heard.add(sounding.note);
  const most = mostFed(melody);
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
        <div className="fed" role="group" aria-label="The notes, in order">
          {Array.from({ length: most }, (_, i) => (
            <button
              key={i}
              type="button"
              disabled={i >= fed.length}
              aria-label={i < fed.length ? `Take out ${fullName(fed[i])}` : "Empty"}
              onClick={() => feed(fed.filter((_, at) => at !== i))}
            >
              {i < fed.length ? fullName(fed[i]) : ""}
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
      <Keyboard
        low={melody.low}
        label={`Keys from ${fullName(melody.low)}`}
        marks={[...heard].map((note) => ({
          note,
          label: degrees[note % OCTAVE],
          className: note === sounding?.note ? "on full" : "on",
        }))}
        onPress={pressKey}
      />
      {isFeed ? (
        <div className="fed-tools">
          <Button type="button" variant="ghost" onClick={otherRhythm}>
            Another rhythm
          </Button>
          <Button type="button" variant="ghost" disabled={!fed.length} onClick={() => feed([])}>
            Start over
          </Button>
        </div>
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
          ? fed.length
            ? `Your ${fed.length} ${fed.length === 1 ? "note turns" : "notes turn"} over the rhythm this line has. Tap one above to take it out.`
            : "Tap the notes you want, in the order you want. The line plays them over the rhythm it has."
          : "A note you play here stays: no knob, idea or change moves it."}
      </p>
    </div>
  );
};
