import { fitLoop, MAX_CHORDS, nameOf, performLoop, PLAY_START } from "@connorjohnlind/midi";
import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import { useEffect } from "react";
import { ChannelSelect, PlayButton } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { TakeNotice } from "../../Notice.tsx";
import { harmony } from "../../services.ts";
import { barsText } from "../../text.ts";
import { TakeButton } from "../../TakeButton.tsx";
import {
  addChord,
  chords,
  chordsPlayer,
  chordsTake,
  lastChange,
  LOOP_BARS,
  moveChord,
  performanceAt,
  playKnobs,
  removeChord,
  setBars,
  setMuted,
  setOutput,
  setView,
  shownLoop,
  silence,
  swapVersion,
  takeSteps,
  tryLoop,
  undo,
  undoable,
  type View,
} from "./chords.ts";
import "./chords.css";
import { HitsCard } from "./HitsCard.tsx";
import { KnobCard } from "./KnobCard.tsx";
import { tools } from "./tools.ts";
import { Tools } from "./Tools.tsx";
import { LoopView } from "./views.tsx";

const SPEAKER = "M2 6h2.5L8 3v10L4.5 10H2z";
const LENGTHS = LOOP_BARS.map((bars) => ({ value: bars, label: bars ? barsText(bars) : "Fit chords" }));
const HELD_NOTES = [
  { value: "ring", label: "Keep ringing" },
  { value: "again", label: "Are struck again" },
];
const SPLIT = [
  { value: "one", label: "Share a channel" },
  { value: "each", label: "A channel each" },
];

/** Writes a loop of chords, one move at a time, and plays it. */
export const ChordsTab = () => {
  const state = useValue(chords);
  const { bars, channel, bassChannel, strikeAgain, split, muted } = state;

  useEffect(() => {
    const onHidden = () => document.hidden && silence();
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", silence);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", silence);
      tryLoop(null);
    };
  }, []);

  return (
    <div className="chords-tab">
      <div className="actions take-actions">
        <PlayButton player={chordsPlayer} />
        <TakeButton take={chordsTake} length={takeSteps(state)} />
        <Select hideLabel label="Loop length" options={LENGTHS} value={bars} onValueChange={setBars} />
        <Button
          type="button"
          variant="ghost"
          className="mute"
          aria-label="Mute the chords"
          title="Mute the chords"
          aria-pressed={muted}
          onClick={() => setMuted(!muted)}
        >
          <Icon
            path={
              muted ? SPEAKER + "m10 6 4 4m0-4-4 4" : SPEAKER + "M10.5 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6.3 6.3 0 0 1 0 9"
            }
          />
        </Button>
      </div>
      <TakeNotice player={chordsPlayer} take={chordsTake} length={takeSteps(state)} />
      <div className="halves chord-halves">
        <div className="stack">
          <div className="card loop-card">
            <LoopBar />
            <Loop />
          </div>
          <Tools />
        </div>
        <div className="stack">
          <HitsCard />
          <KnobCard />
          <section className="settings" aria-label="Chords output">
            <ChannelSelect
              label={split ? "First channel" : "Channel"}
              value={channel}
              onValueChange={(next) => setOutput({ channel: next })}
            />
            <ChannelSelect
              label="Bass channel"
              value={bassChannel}
              onValueChange={(next) => setOutput({ bassChannel: next })}
            />
            <Select
              label="Voices"
              options={SPLIT}
              value={split ? "each" : "one"}
              onValueChange={(next) => setOutput({ split: next === "each" })}
            />
            <Select
              label="Notes that stay"
              options={HELD_NOTES}
              value={strikeAgain ? "again" : "ring"}
              onValueChange={(next) => setOutput({ strikeAgain: next === "again" })}
            />
          </section>
        </div>
      </div>
    </div>
  );
};

/** The loop as written, or as the Play knobs make it while they are open. */
const Loop = () => {
  const state = useValue(chords);
  const { page } = useValue(tools);
  const { root } = useValue(harmony.key);
  const isPlay = page === "play";
  const { bars, view, selected, voice } = state;
  const shown = shownLoop(state);
  const isOn = useIsOn(chordsPlayer);
  const step = useSongStep(isPlay && isOn && state.play.mutate > 0);
  const mutated = step === null ? [] : performanceAt(step).loop;
  const loop = isPlay
    ? performLoop(shown, { ...playKnobs(state), pace: PLAY_START.pace }, root).map((chord, i) => ({
        ...chord,
        notes: mutated[i]?.notes ?? chord.notes,
      }))
    : shown;
  return (
    <LoopView
      view={view}
      loop={loop}
      played={fitLoop(loop, bars)}
      selected={selected}
      voice={voice}
      canEdit={!isPlay && !state.trying}
    />
  );
};

const VERSIONS = [
  { value: "0", label: "A", ariaLabel: "Version A" },
  { value: "1", label: "B", ariaLabel: "Version B" },
];
const VIEWS = [
  {
    value: "piano",
    icon: <Icon path="M2.5 3h11v10h-11zM6.2 9v4M9.8 9v4M5 3v6h2.4V3M8.6 3v6H11V3" />,
    ariaLabel: "Piano",
  },
  { value: "roll", icon: <Icon path="M2 4h6M6 8h8M3 12h5" />, ariaLabel: "Piano roll" },
];

/** Moves, deletes and adds chords, swaps versions and picks the view. */
const LoopBar = () => {
  const { loop, selected, slot, view } = useValue(chords);
  useValue(undoable);
  const name = `chord ${selected + 1}, ${nameOf(loop[selected].notes)}`;
  const buttons = [
    { label: `Move ${name}, left`, path: "M10 3 5 8l5 5", off: selected === 0, run: () => moveChord(-1) },
    { label: `Move ${name}, right`, path: "m6 3 5 5-5 5", off: selected === loop.length - 1, run: () => moveChord(1) },
    { label: "Add chord", path: "M8 3v10M3 8h10", off: loop.length === MAX_CHORDS, run: addChord },
    {
      label: `Delete ${name}`,
      path: "M2.5 4h11M6 4V2.5h4V4M4 4l.6 9.5h6.8L12 4M6.7 6.5v4.5M9.3 6.5v4.5",
      off: loop.length === 1,
      run: removeChord,
    },
    { label: "Undo", path: "M5.5 3 2.5 6l3 3M2.5 6h7a3.7 3.7 0 0 1 0 7.4H6", off: !lastChange(), run: undo },
  ];
  return (
    <div className="loop-bar">
      {buttons.map(({ label, path, off, run }) => (
        <Button key={path} type="button" variant="ghost" aria-label={label} title={label} disabled={off} onClick={run}>
          <Icon path={path} />
        </Button>
      ))}
      <Toggle
        options={VERSIONS}
        value={String(slot)}
        onValueChange={swapVersion}
        ariaLabel="Version of the loop"
        size="compact"
        uniformWidth
        fullWidth
      />
      <Toggle
        options={VIEWS}
        value={view}
        onValueChange={(next) => setView(next as View)}
        ariaLabel="View"
        size="compact"
        uniformWidth
        fullWidth
      />
    </div>
  );
};

function Icon({ path }: { path: string }) {
  return (
    <svg className="icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}
