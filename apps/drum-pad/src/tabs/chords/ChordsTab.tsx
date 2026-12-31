import { fitLoop, MAX_CHORDS, nameOf, performLoop, PLAY_START } from "@connorjohnlind/midi";
import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import { useEffect } from "react";
import { ChannelSelect, Icon, MuteButton } from "../../components.tsx";
import { useIsOn, useSongStep } from "../../hooks.ts";
import { harmony } from "../../services.ts";
import { knobPage } from "../../surface.ts";
import { TabPage } from "../../TabPage.tsx";
import { barsText } from "../../text.ts";
import {
  addChord,
  chords,
  chordsPlayer,
  chordsTake,
  isKeepable,
  keepTrying,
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
import "./controls.ts";
import { Hits } from "./Hits.tsx";
import { setTools, tools } from "./tools.ts";
import { Tools } from "./Tools.tsx";
import { LoopView } from "./views.tsx";

const VERSIONS = [
  { value: "0", label: "A", ariaLabel: "Version A" },
  { value: "1", label: "B", ariaLabel: "Version B" },
];
const VIEWS = [
  { value: "piano", label: "Piano" },
  { value: "roll", label: "Roll" },
  { value: "tools", label: "Tools" },
];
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
  const { bars, channel, bassChannel, strikeAgain, split, muted, slot, view } = state;
  const { isOpen } = useValue(tools);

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
    <TabPage
      player={chordsPlayer}
      take={chordsTake}
      length={takeSteps(state)}
      lengthMenu={<Select hideLabel label="Loop length" options={LENGTHS} value={bars} onValueChange={setBars} />}
      head={
        <>
          <Toggle
            options={VERSIONS}
            value={String(slot)}
            onValueChange={swapVersion}
            ariaLabel="Version of the loop"
            uniformWidth
            fullWidth
          />
          <Toggle
            options={VIEWS}
            value={isOpen ? "tools" : view}
            onValueChange={(next) => {
              setTools({ isOpen: next === "tools" });
              if (next !== "tools") setView(next as View);
            }}
            ariaLabel="View"
            uniformWidth
            fullWidth
          />
          <MuteButton name="the chords" muted={muted} onClick={() => setMuted(!muted)} />
        </>
      }
      foot={state.trying ? <TryButtons /> : <LoopButtons />}
      settings={
        <>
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
        </>
      }
    >
      <Loop />
      {isOpen ? <Tools /> : <Hits />}
    </TabPage>
  );
};

/** The loop as written, or as the knobs of the Core page make it while they are open and change something. */
const Loop = () => {
  const state = useValue(chords);
  const { page } = useValue(knobPage);
  const { isOpen } = useValue(tools);
  const { root } = useValue(harmony.key);
  const { bars, view, selected, voice } = state;
  const shown = shownLoop(state);
  const isOn = useIsOn(chordsPlayer);
  const isPlay = page !== "write" && (isOn || isKeepable(state));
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
      view={isOpen ? "tools" : view}
      loop={loop}
      played={fitLoop(loop, bars)}
      selected={selected}
      voice={voice}
      canEdit={!isPlay && !state.trying}
    />
  );
};

/** Moves, adds and deletes chords. */
const LoopButtons = () => {
  const { loop, selected } = useValue(chords);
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
  return buttons.map(({ label, path, off, run }) => (
    <Button key={path} type="button" variant="ghost" aria-label={label} title={label} disabled={off} onClick={run}>
      <Icon path={path} />
    </Button>
  ));
};

/** Keeps or drops what is being tried. */
const TryButtons = () => (
  <>
    <Button type="button" onClick={keepTrying}>
      Keep
    </Button>
    <Button type="button" variant="ghost" onClick={() => tryLoop(null)}>
      Cancel
    </Button>
  </>
);
