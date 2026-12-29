import { PLAY_START } from "@connorjohnlind/midi";
import { Knob, Toggle, useValue } from "@connorjohnlind/ui";
import { harmony, swing } from "../../services.ts";
import { chords, playKnobs, setPlayKnob, shownLoop } from "./chords.ts";
import "./controls.ts";
import { PLAY_KNOBS, playText, WRITE_KNOBS } from "./knobs.ts";
import { setTools, tools } from "./tools.ts";

const SIZE = 44;
const PAGES = [
  { value: "write", label: "Write" },
  { value: "play", label: "Play" },
];
const nameOfKnob = (id: string) => id[0].toUpperCase() + id.slice(1);

/** The 16 knobs of a controller: Write changes the selected chord, and Play moves the whole loop. */
export const KnobCard = () => {
  const { page } = useValue(tools);
  return (
    <section className="card knob-card" aria-label="Knobs">
      <Toggle
        options={PAGES}
        value={page}
        onValueChange={(next) => setTools({ page: next as "write" | "play" })}
        ariaLabel="Knobs"
        uniformWidth
        fullWidth
      />
      {page === "write" ? <WriteKnobs /> : <PlayKnobs />}
    </section>
  );
};

const WriteKnobs = () => {
  const state = useValue(chords);
  useValue(harmony.key);
  const { selected, voice } = state;
  const chord = shownLoop(state)[selected];
  return (
    <div className="chord-knobs">
      {WRITE_KNOBS.map(({ id, label, read, turn, press, pressed, voice: moves }) => {
        const { text, fill } = read(chord);
        const isPinned = moves !== undefined && chord.pins[moves];
        return (
          <div
            key={id}
            className={`${moves === voice ? "chosen-voice" : ""}${isPinned ? " pinned" : ""}`}
            title={`Drag to turn. A double tap ${pressed}.`}
          >
            <Knob
              label={isPinned ? `${label}, pinned` : label}
              showLabel={false}
              centerLabel={text}
              value={Math.max(0, Math.min(1, fill))}
              size={SIZE}
              onTurn={turn}
              onReset={press}
            />
            <span aria-hidden="true">{label}</span>
          </div>
        );
      })}
    </div>
  );
};

const PlayKnobs = () => {
  const state = useValue(chords);
  useValue(swing);
  const knobs = playKnobs(state);
  return (
    <>
      <div className="chord-knobs">
        {PLAY_KNOBS.map((id) => (
          <div key={id}>
            <Knob
              label={nameOfKnob(id)}
              showLabel={false}
              centerLabel={playText(id, knobs)}
              value={knobs[id]}
              start={PLAY_START[id]}
              size={SIZE}
              onChange={(value) => setPlayKnob(id, value)}
            />
            <span aria-hidden="true">{nameOfKnob(id)}</span>
          </div>
        ))}
      </div>
      {knobs.drift > 0 && !state.split && <p>Drift needs Voices set to a channel each, below.</p>}
    </>
  );
};
