import {
  CHORD_LENGTHS,
  CHORD_TYPES,
  describeMove,
  type Door,
  doors,
  identify,
  type LoopBars,
  type LoopChord,
  loopLength,
  MAX_CHORDS,
  moveVoice,
  nameOf,
  NOTE_NAMES,
  noteName,
  STEPS,
} from "@connorjohnlind/midi";
import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import { useEffect, useState } from "react";
import { ChannelSelect, PlayButton } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { TakeButton, TakeWarning } from "../../TakeButton.tsx";
import { connection, device } from "../../services.ts";
import {
  addChord,
  chords,
  chordsPlayer,
  chordsTake,
  keepDoor,
  LOOP_BARS,
  playedLoop,
  remember,
  removeChord,
  selectVoice,
  setBars,
  setChord,
  setNotes,
  setOutput,
  shownLoop,
  silence,
  stepLength,
  togglePin,
  tryDoor,
  undo,
  undoable,
} from "./chords.ts";
import "./chords.css";
import { Strands } from "./Strands.tsx";

const QUARTERS = ["", "¼", "½", "¾"];
const ROOTS = NOTE_NAMES.map((label, value) => ({ value, label }));
const TYPE_OPTIONS = CHORD_TYPES.map(({ id, label }) => ({ value: id, label }));
const NO_TYPE = { value: "none", label: "no name" };
const VOICE_OPTIONS = ["Bass", "1", "2", "3", "4"].map((label, i) => ({
  value: String(i),
  label: <span className={`voice-label voice-${i}`}>{label}</span>,
  ariaLabel: i ? `Voice ${label}` : label,
  flex: "1 1 0",
}));
/** By how many notes the two plain chords share. */
const REACHES = [
  { value: "2", label: "Near" },
  { value: "1", label: "Farther" },
  { value: "0", label: "Farthest" },
];
const HELD_NOTES = [
  { value: "ring", label: "Keep ringing" },
  { value: "again", label: "Are struck again" },
];

/** Writes a loop of chords, one move at a time. */
export const ChordsTab = () => {
  const state = useValue(chords);
  const { loop, selected, voice, channel, bassChannel, strikeAgain } = state;
  const canUndo = useValue(undoable).length > 0;
  const length = loopLength(loop, state.bars);

  useEffect(() => {
    const onHidden = () => document.hidden && silence();
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", silence);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", silence);
      tryDoor(null);
    };
  }, []);

  return (
    <>
      <NoSynth />
      <div className="actions take-actions chord-actions">
        <PlayButton player={chordsPlayer} />
        <TakeButton take={chordsTake} length={length} />
        <Button
          type="button"
          variant="ghost"
          aria-label="Add chord"
          disabled={loop.length === MAX_CHORDS}
          onClick={addChord}
        >
          Add
        </Button>
        <Button type="button" variant="ghost" disabled={!canUndo} onClick={undo}>
          Undo
        </Button>
      </div>
      <TakeWarning take={chordsTake} length={length} />
      <div className="card strands-card">
        <LoopBar />
        <Strands loop={shownLoop(state)} played={playedLoop(state)} selected={selected} voice={voice} />
        <VoiceEditor />
      </div>
      <Doors />
      <ChordEditor />
      <section className="settings" aria-label="Chords output">
        <ChannelSelect label="Channel" value={channel} onValueChange={(next) => setOutput({ channel: next })} />
        <ChannelSelect
          label="Bass channel"
          value={bassChannel}
          onValueChange={(next) => setOutput({ bassChannel: next })}
        />
        <Select
          label="Notes that stay"
          options={HELD_NOTES}
          value={strikeAgain ? "again" : "ring"}
          onValueChange={(next) => setOutput({ strikeAgain: next === "again" })}
        />
      </section>
    </>
  );
};

/** Says so when nothing can be heard, because the page itself makes no sound. */
const NoSynth = () => {
  const { state } = useValue(connection);
  const { output } = useValue(device.state);
  if (output) return null;
  return (
    <p className="card no-synth" role="status">
      <strong>No synth connected, so you won’t hear anything.</strong>{" "}
      {state === "open"
        ? "Plug in your synth, such as a Digitone II, and it plays the chords."
        : "This page only sends MIDI. Connect your synth, such as a Digitone II, to hear the chords."}
    </p>
  );
};

/** How long the loop is, and where it is now. */
const LoopBar = () => {
  const { loop, bars } = useValue(chords);
  const isOn = useIsOn(chordsPlayer);
  const { phase } = useValue(chordsTake.state);
  const step = useSongStep(isOn || phase === "recording" || phase === "done");
  const length = loopLength(loop, bars);
  const options: { value: LoopBars; label: string }[] = [
    { value: "auto", label: `Auto, ${barsText(loopLength(loop, "auto"))}` },
    ...(loopLength(loop, "exact") % STEPS || bars === "exact"
      ? [{ value: "exact" as const, label: `Exact, ${barsText(loopLength(loop, "exact"))}` }]
      : []),
    ...LOOP_BARS.map((count) => ({ value: count, label: barsText(count * STEPS) })),
  ];
  const at = step === null ? null : step % length;
  const place =
    at === null
      ? phase === "armed"
        ? "Armed"
        : isOn || phase !== "idle"
          ? "Waiting for play"
          : "Tap Start to play"
      : `Bar ${Math.floor(at / STEPS) + 1} of ${Math.ceil(length / STEPS)}, beat ${Math.floor((at % STEPS) / 4) + 1}`;
  return (
    <div className="settings loop-bar">
      <Select label="Loop length" options={options} value={bars} onValueChange={setBars} />
      <output aria-label="Place in the loop" aria-live="off">
        {place}
      </output>
    </div>
  );
};

/** Moves and pins one voice of the selected chord. */
const VoiceEditor = () => {
  const { loop, selected, voice, trying } = useValue(chords);
  const { notes, pins } = loop[selected];
  const shown = trying ?? notes;
  const move = (by: number) => {
    const next = moveVoice(notes, voice, by);
    if (next[voice] === notes[voice]) return;
    remember();
    setNotes(next);
  };
  const isLocked = trying !== null;
  return (
    <>
      <Toggle
        options={VOICE_OPTIONS}
        value={String(voice)}
        onValueChange={(next) => selectVoice(Number(next))}
        ariaLabel="Voice to edit"
        uniformWidth
        fullWidth
      />
      <div className="stepper">
        <Button type="button" mode="icon" aria-label="Down a semitone" disabled={isLocked} onClick={() => move(-1)}>
          −
        </Button>
        <output aria-label="Note">{noteName(shown[voice], shown, true)}</output>
        <Button type="button" mode="icon" aria-label="Up a semitone" disabled={isLocked} onClick={() => move(1)}>
          +
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-pressed={pins[voice]}
          disabled={isLocked}
          onClick={() => togglePin(voice)}
        >
          {pins[voice] ? "Unpin" : "Pin"}
        </Button>
      </div>
    </>
  );
};

/** The moves out of the chord before the selected one. */
const Doors = () => {
  const { loop, selected, trying } = useValue(chords);
  const [reach, setReach] = useState("0");
  const isPlaying = useIsOn(chordsPlayer);
  if (loop.length === 1) {
    return (
      <section className="card doors">
        <h2>Doors</h2>
        <p>Doors lead from one chord to the next. Add a chord to see where this one can go.</p>
      </section>
    );
  }
  const { length } = loop;
  const before = loop[(selected - 1 + length) % length];
  const after = length > 2 ? loop[(selected + 1) % length] : null;
  const found = doors(before, loop[selected], after).filter(({ shared }) => String(shared) === reach);
  return (
    <section className="card doors">
      <h2>
        Doors out of {nameOf(before.notes)}, for chord {selected + 1}
      </h2>
      <Toggle
        options={REACHES}
        value={reach}
        onValueChange={(next) => {
          setReach(next);
          tryDoor(null);
        }}
        ariaLabel="How far to go"
        uniformWidth
        fullWidth
      />
      {found.length > 0 && !isPlaying && <p>Tap one to hear {nameOf(before.notes)}, then the new chord.</p>}
      {found.map((door) => (
        <DoorCard key={door.name + nameOf(door.notes)} door={door} before={before.notes} trying={trying} />
      ))}
      {!found.length && <p>None of these hold your pinned notes. Unpin a voice, or look in another group.</p>}
      {trying && isPlaying && <p role="status">You’ll hear it when the loop reaches chord {selected + 1}.</p>}
    </section>
  );
};

type DoorCardProps = { door: Door; before: number[]; trying: number[] | null };

const DoorCard = ({ door: { name, notes }, before, trying }: DoorCardProps) => {
  const isTrying = trying !== null && notes.every((note, i) => note === trying[i]);
  return (
    <div className={`door${isTrying ? " trying" : ""}`}>
      <button type="button" aria-pressed={isTrying} onClick={() => tryDoor(isTrying ? null : notes)}>
        <strong>{nameOf(notes)}</strong>
        <span>
          <b>{name}</b>
          <small>{describeMove(before, notes)}</small>
        </span>
      </button>
      {isTrying && (
        <Button type="button" onClick={keepDoor}>
          Keep
        </Button>
      )}
    </div>
  );
};

/** Picks any chord for the selected slot, and its length. */
const ChordEditor = () => {
  const state = useValue(chords);
  const { loop, selected } = state;
  const [refused, setRefused] = useState<LoopChord | null>(null);
  const chord = loop[selected];
  const { root, type } = identify(chord.notes);
  const choose = (nextRoot: number, nextType: string) =>
    setRefused(setChord(nextRoot, nextType === NO_TYPE.value ? "" : nextType) ? null : chord);
  const at = CHORD_LENGTHS.indexOf(chord.length);
  const played = playedLoop(state)[selected]?.length ?? 0;
  return (
    <section className="card chord-editor" aria-label={`Chord ${selected + 1}`}>
      <div className="settings">
        <Select
          label={`Chord ${selected + 1} root`}
          options={ROOTS}
          value={root}
          onValueChange={(next) => choose(next, type?.id ?? "")}
        />
        <Select
          label="Type"
          options={type ? TYPE_OPTIONS : [NO_TYPE, ...TYPE_OPTIONS]}
          value={type?.id ?? NO_TYPE.value}
          onValueChange={(next) => choose(root, next)}
        />
      </div>
      {refused === chord && <p role="status">That chord doesn’t hold your pinned notes. Unpin a voice to use it.</p>}
      <div className="stepper">
        <Button type="button" mode="icon" aria-label="Shorter" disabled={at === 0} onClick={() => stepLength(-1)}>
          −
        </Button>
        <output aria-label="Length">{beats(chord.length)}</output>
        <Button
          type="button"
          mode="icon"
          aria-label="Longer"
          disabled={at === CHORD_LENGTHS.length - 1}
          onClick={() => stepLength(1)}
        >
          +
        </Button>
        <Button type="button" variant="ghost" disabled={loop.length === 1} onClick={removeChord}>
          Delete
        </Button>
      </div>
      {played !== chord.length && (
        <p role="status">
          {played
            ? `Plays for ${beats(played)}, to the end of the loop.`
            : "Past the end of the loop, so it isn’t played."}
        </p>
      )}
    </section>
  );
};

function beats(length: number) {
  const count = `${Math.floor(length / 4) || ""}${QUARTERS[length % 4]}`;
  return `${count} ${length > 4 ? "beats" : "beat"}`;
}

function barsText(length: number) {
  const count = `${Math.floor(length / STEPS) || ""}${QUARTERS[Math.floor((length % STEPS) / 4)]}`;
  // Chords are measured in 8ths, so a loop can end half a beat after a quarter of a bar.
  const text = length % 4 ? (length / STEPS).toFixed(3) : count;
  return `${text} ${length > STEPS ? "bars" : "bar"}`;
}
