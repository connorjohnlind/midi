import {
  CHORD_LENGTHS,
  CHORD_TYPES,
  describeMove,
  type Door,
  doors,
  identify,
  type LoopChord,
  MAX_CHORDS,
  moveVoice,
  nameOf,
  NOTE_NAMES,
  noteName,
  STEPS,
} from "@connorjohnlind/midi";
import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import { useEffect, useState } from "react";
import { BarsSelect, ChannelSelect, PlayButton } from "../../components.tsx";
import { useIsOn } from "../../hooks.ts";
import { TakeNotice } from "../../Notice.tsx";
import { TakeButton } from "../../TakeButton.tsx";
import {
  addChord,
  chords,
  chordsPlayer,
  chordsTake,
  keepDoor,
  LOOP_BARS,
  moveChord,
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
  const { bars, selected, voice, channel, bassChannel, strikeAgain } = state;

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
      <div className="actions take-actions">
        <PlayButton player={chordsPlayer} />
        <TakeButton take={chordsTake} length={bars * STEPS} />
        <BarsSelect label="Loop length" options={LOOP_BARS} value={bars} onValueChange={setBars} />
      </div>
      <TakeNotice player={chordsPlayer} take={chordsTake} length={bars * STEPS} />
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

/** Moves, deletes and adds chords. */
const LoopBar = () => {
  const { loop, selected } = useValue(chords);
  const canUndo = useValue(undoable).length > 0;
  const name = `chord ${selected + 1}, ${nameOf(loop[selected].notes)}`;
  return (
    <div className="loop-bar">
      <Button
        type="button"
        variant="ghost"
        aria-label={`Move ${name}, left`}
        disabled={selected === 0}
        onClick={() => moveChord(-1)}
      >
        <Icon path="M10 3 5 8l5 5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        aria-label={`Move ${name}, right`}
        disabled={selected === loop.length - 1}
        onClick={() => moveChord(1)}
      >
        <Icon path="m6 3 5 5-5 5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        aria-label={`Delete ${name}`}
        disabled={loop.length === 1}
        onClick={removeChord}
      >
        <Icon path="M2.5 4h11M6 4V2.5h4V4M4 4l.6 9.5h6.8L12 4M6.7 6.5v4.5M9.3 6.5v4.5" />
      </Button>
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
  );
};

const Icon = ({ path }: { path: string }) => (
  <svg className="icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path d={path} />
  </svg>
);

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
  if (loop.length === 1) return null;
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
      <div className="stepper length">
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
