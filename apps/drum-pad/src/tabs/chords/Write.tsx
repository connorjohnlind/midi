import {
  colored,
  describeMove,
  identify,
  type LoopChord,
  leadTo,
  nameOf,
  revoice,
  scaleOf,
  spreads,
  turnTo,
} from "@connorjohnlind/midi";
import { Button, useValue } from "@connorjohnlind/ui";
import { harmony } from "../../services.ts";
import { changeNotes, chords } from "./chords.ts";
import { ChordCircle, isInKey } from "./ChordCircle.tsx";

/** From bare to clouded, for major and for minor chords. */
const COLORS = {
  major: ["5", "sus2", "sus4", "", "6", "add9", "add11", "7sus4", "7", "maj7", "maj9", "maj7♯11", "maj7♯5", "aug"],
  minor: ["5", "sus2", "sus4", "m", "m6", "m(add9)", "m7", "m(maj7)", "7sus4", "m9", "m11", "m7♭5", "dim", "dim7"],
};
const LABELS: Record<string, string> = {
  "": "major",
  m: "minor",
  "m(add9)": "m add9",
  "m(maj7)": "mM7",
  "maj7♯11": "M7♯11",
  "maj7♯5": "M7♯5",
};
/** Types that are neither major nor minor. */
const OPEN = ["5", "sus2", "sus4", "7sus4"];

/** Chooses the selected chord: which one, how full, and how it is laid out. */
export const Write = () => {
  const { loop, selected } = useValue(chords);
  const key = useValue(harmony.key);
  const { length } = loop;
  const chord = loop[selected];
  const before = loop[(selected - 1 + length) % length];
  const { root, type } = identify(chord.notes);
  // An open chord counts as whichever of the two is in the key.
  const isMinor = type && !OPEN.includes(type.id) ? type.minor : isInKey(root, true, scaleOf(key));

  const choose = (nextRoot: number, minor: boolean) => {
    const after = length > 2 ? loop[(selected + 1) % length] : null;
    return leadTo(nextRoot, minor, { before, current: chord, after });
  };
  return (
    <div className="write">
      <ChordCircle
        chords={loop.map(({ notes }) => placeOf(notes, scaleOf(key)))}
        selected={selected}
        musicKey={key}
        notesFor={choose}
        onChoose={(notes) => changeNotes(notes)}
      />
      <p className="move" role="status">
        {length > 1 ? (
          <>
            <strong>
              {nameOf(before.notes)} to {nameOf(chord.notes)}
            </strong>
            {describeMove(before.notes, chord.notes)}
          </>
        ) : (
          "Tap a chord to change this one. + adds the next."
        )}
      </p>
      <div className="colors" role="group" aria-label="Color, from bare to clouded">
        {COLORS[isMinor ? "minor" : "major"].map((id) => {
          const notes = id === type?.id ? chord.notes : colored(chord, root, id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={id === type?.id}
              disabled={!notes}
              onClick={() => notes && changeNotes(notes)}
            >
              {LABELS[id] ?? id}
            </button>
          );
        })}
      </div>
      <div className="layout">
        <Stepper
          name="Spread"
          less="Closer"
          more="Wider"
          turn={(by) => turnTo(spreads(chord), chord.notes, by)}
          chord={chord}
        />
        <Stepper name="Inversion" less="Lower" more="Higher" turn={(by) => revoice(chord, by)} chord={chord} />
      </div>
    </div>
  );
};

/** Where a chord is on the circle. */
function placeOf(notes: number[], scale: number[]) {
  const { root, type } = identify(notes);
  return { root, minor: type && !OPEN.includes(type.id) ? type.minor : isInKey(root, true, scale) };
}

type StepperProps = {
  name: string;
  less: string;
  more: string;
  turn: (by: number) => number[];
  chord: LoopChord;
};
const Stepper = ({ name, less, more, turn, chord }: StepperProps) => {
  const button = (by: number, label: string) => {
    const notes = turn(by);
    return (
      <Button
        type="button"
        variant="ghost"
        disabled={notes.every((note, i) => note === chord.notes[i])}
        onClick={() => changeNotes(notes, name)}
      >
        {label}
      </Button>
    );
  };
  return (
    <div className="stepper" role="group" aria-label={name}>
      {button(-1, less)}
      {button(1, more)}
    </div>
  );
};
