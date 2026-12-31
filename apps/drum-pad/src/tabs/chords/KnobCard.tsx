import { Button, Knob, Toggle, useValue } from "@connorjohnlind/ui";
import { harmony } from "../../services.ts";
import { chords, isKeepable, keepPlay, shownLoop } from "./chords.ts";
import "./controls.ts";
import { PlayKnobGrid } from "./HitsCard.tsx";
import { LOOP_KNOBS, WRITE_KNOBS } from "./knobs.ts";
import { setTools, tools } from "./tools.ts";

const SIZE = 44;
const PAGES = [
  { value: "write", label: "Write" },
  { value: "play", label: "Play" },
];

/** Write changes the selected chord, and Play moves the whole loop. */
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
  const canKeep = isKeepable(state);
  return (
    <>
      <PlayKnobGrid ids={LOOP_KNOBS}>
        <Button type="button" className="keep" disabled={!canKeep} onClick={keepPlay}>
          Keep
        </Button>
      </PlayKnobGrid>
      {canKeep && <p>Keep writes the chords as they sound into the loop, and puts the knobs that changed them back.</p>}
      {state.play.drift > 0 && !state.split && <p>Drift needs Voices set to a channel each, below.</p>}
    </>
  );
};
