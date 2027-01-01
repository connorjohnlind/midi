import { mod, STEPS } from "@connorjohnlind/midi";
import { buildScaleDegreeByPitchClass, Button, Toggle, useValue } from "@connorjohnlind/ui";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { Keyboard } from "../../Keyboard.tsx";
import { fullName } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import { moveCursor, NEW_LENGTHS, setTools, tools, writeKey } from "./actions.ts";
import { melodics, melodicsPlayer, soundingAt, soundsIn } from "./melodics.ts";

const OCTAVE = 12;

/** 25 keys to put a few notes in by hand, at the cursor or while the song plays. */
export const Keys = () => {
  const { line, cursor, length, live } = useValue(tools);
  const { melody } = useValue(melodics.state).lines[line];
  const { root } = useValue(harmony.key);
  const step = useSongStep(useIsOn(melodicsPlayer));
  const degrees = buildScaleDegreeByPitchClass(root);
  const sounding = step === null ? null : soundingAt(line, step);
  const bar = Math.floor((live && step !== null ? step : cursor) / STEPS);
  const heard = new Set(soundsIn(line, bar).map(({ note }) => note));
  if (sounding) heard.add(sounding.note);
  // The keys of a MIDI keyboard write too, while this page is open.
  const place = `Bar ${Math.floor(cursor / STEPS) + 1}, step ${mod(cursor, STEPS) + 1}`;
  return (
    <div className="melody-page touch-keys">
      <header>
        <strong>{live ? "Play along" : place}</strong>
        <Button
          type="button"
          variant="ghost"
          aria-label="Step back"
          disabled={live}
          onClick={() => moveCursor(cursor - 1)}
        >
          −
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-label="Step on"
          disabled={live}
          onClick={() => moveCursor(cursor + 1)}
        >
          +
        </Button>
        <Button
          type="button"
          variant="ghost"
          active={live}
          aria-pressed={live}
          onClick={() => setTools({ live: !live })}
        >
          Live
        </Button>
      </header>
      <Keyboard
        low={melody.low}
        label={`Keys from ${fullName(melody.low)}`}
        marks={[...heard].map((note) => ({
          note,
          label: degrees[note % OCTAVE],
          className: note === sounding?.note ? "on full" : "on",
        }))}
        onPress={writeKey}
      />
      <Toggle
        options={NEW_LENGTHS.map((steps) => ({ value: String(steps), label: String(steps) }))}
        value={String(length)}
        onValueChange={(next) => setTools({ length: Number(next) })}
        ariaLabel="Length of the next note, in steps"
        uniformWidth
        fullWidth
      />
      <p>A key you play here stays: no knob, idea or change moves it.</p>
    </div>
  );
};
