import { MOST_HITS, PLAY_START, type PlayKnobId, rangeKnob, spanOf, type SurfaceKnob } from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { swing } from "../../services.ts";
import { registerSurface } from "../../surface.ts";
import {
  chords,
  chordsPlayer,
  chordsTake,
  isKeepable,
  keepPlay,
  lastChange,
  playKnobs,
  setMuted,
  setOnChange,
  setPlayKnob,
  shownLoop,
  undo,
  undoable,
} from "./chords.ts";
import { nameOfKnob, PLAY_KNOBS, playText, WRITE_KNOBS } from "./knobs.ts";
import { tools } from "./tools.ts";

const PLAY_CHANNEL = 4;
const WRITE_CHANNEL = 5;

setControllerPage(
  PLAY_CHANNEL,
  PLAY_KNOBS.map((id) => ({
    get: () => playKnobs(chords.get())[id],
    set: (value) => setPlayKnob(id, value),
    press: () => setPlayKnob(id, PLAY_START[id]),
  })),
  [chords, swing],
);
setControllerPage(
  WRITE_CHANNEL,
  WRITE_KNOBS.map(({ turn, press }) => ({ turn, press })),
  [chords, tools],
);

/** What the E16's screen calls each knob, in four letters. */
const SHORT: Record<string, string> = {
  hits: "Hits",
  start: "Strt",
  span: "Span",
  push: "Push",
  pace: "Pace",
  drop: "Drop",
  swing: "Swng",
  accent: "Accn",
  gate: "Gate",
  strum: "Strm",
  color: "Colr",
  spread: "Sprd",
  linger: "Lngr",
  register: "Rgst",
  mutate: "Muta",
  shade: "Shad",
  drift: "Drft",
  voices: "Vces",
  voice0: "Bass",
  voice1: "Vc 1",
  voice2: "Vc 2",
  voice3: "Vc 3",
  voice4: "Vc 4",
  shift: "Shft",
  chord: "Chrd",
  door: "Door",
  reach: "Rech",
  line: "Line",
  length: "Leng",
};
/** How many clicks go through a knob that has only so many places. The others take 100. */
const clicksOf = (id: PlayKnobId) =>
  ({
    hits: MOST_HITS,
    start: spanOf(chords.get().play) - 1,
    span: 30,
    push: 16,
    pace: 2,
    voices: 2,
    color: 8,
    spread: 8,
    register: 8,
    shade: 8,
  })[id as string];

/** One of the knobs that change how the loop plays. */
export const play = (id: PlayKnobId, extra: Partial<Pick<SurfaceKnob, "tap" | "second" | "hint">> = {}) =>
  rangeKnob({
    short: SHORT[id],
    label: nameOfKnob(id),
    get: () => playKnobs(chords.get())[id],
    set: (value) => setPlayKnob(id, value),
    start: PLAY_START[id],
    clicks: clicksOf(id),
    text: () => playText(id, playKnobs(chords.get())),
    ...extra,
  });

function toggleMute() {
  const { muted } = chords.get();
  setMuted(!muted);
  return `Chords ${muted ? "on" : "muted"}`;
}

/** The knobs of the first page on an E16's screen. */
export const core = (): (SurfaceKnob | null)[] => [
  play("hits", { tap: toggleMute }),
  play("start", {
    tap() {
      const { onChange } = chords.get().play;
      setOnChange(!onChange);
      return onChange ? "Wait for hit" : "Strike all";
    },
  }),
  play("span", { tap: () => setPlayKnob("span", PLAY_START.span) }),
  play("drop"),
  play("swing"),
  play("accent"),
  play("gate", { second: play("voices") }),
  play("strum", { second: play("linger") }),
  play("mutate"),
  {
    short: "Undo",
    label: "Undo",
    isButton: true,
    isOff: !lastChange(),
    read: () => ({ text: "", fill: lastChange() ? 1 : 0 }),
    turn: (steps) => void (steps < 0 && undo()),
    tap() {
      const before = lastChange();
      undo();
      return before ? "Undone" : "No changes";
    },
  },
  play("push"),
  play("pace", { second: play("drift", { hint: chords.get().split ? "" : "voices apart" }) }),
  play("color", { second: play("shade") }),
  play("register", { second: play("spread") }),
  null,
  {
    short: "Keep",
    label: "Keep",
    isButton: true,
    isOff: !isKeepable(chords.get()),
    read: () => ({ text: "", fill: isKeepable(chords.get()) ? 1 : 0 }),
    turn() {},
    tap() {
      const before = isKeepable(chords.get());
      keepPlay();
      return before ? "Kept" : "No changes";
    },
  },
];

registerSurface("chords", {
  core,
  write() {
    const state = chords.get();
    const chord = shownLoop(state)[state.selected];
    return WRITE_KNOBS.map(({ id, label, read, turn, press, voice }) => ({
      short: SHORT[id],
      label,
      read: () => read(chord),
      turn,
      tap: () => void press(),
      isChosen: voice === state.voice,
      isPinned: voice !== undefined && chord.pins[voice],
    }));
  },
  parts: () => [{ short: "Chrd", label: "Chords", muted: chords.get().muted, setMuted }],
  player: chordsPlayer,
  take: chordsTake,
  sources: [chords, tools, swing, undoable],
});
