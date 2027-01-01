import {
  cycleKnob,
  cycleOf,
  shiftOf,
  MOST_HITS,
  PLAY_START,
  type PlayKnobId,
  rangeKnob,
  type SurfaceKnob,
} from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { goToPage, knobPage, registerSurface } from "../../surface.ts";
import {
  chords,
  chordsPlayer,
  chordsTake,
  isKeepable,
  keepPlay,
  lastChange,
  playKnobs,
  setMuted,
  setPlayKnob,
  setPulse,
  shownLoop,
  strikesNow,
  undo,
  undoable,
} from "./chords.ts";
import { nameOfKnob, PLAY_KNOBS, playText, WRITE_KNOBS } from "./knobs.ts";
import { CHORDS_PAGES, type ChordsPage, setTools, tools } from "./tools.ts";

const PLAY_CHANNEL = 4;
const WRITE_CHANNEL = 5;

setControllerPage(
  PLAY_CHANNEL,
  PLAY_KNOBS.map((id) => ({
    get: () => playKnobs(chords.get())[id],
    set: (value) => setPlayKnob(id, value),
    press: () => setPlayKnob(id, PLAY_START[id]),
  })),
  [chords],
);
setControllerPage(
  WRITE_CHANNEL,
  WRITE_KNOBS.map(({ turn, press }) => ({ turn, press })),
  [chords, tools],
);

/** What the E16's screen calls each knob, in four letters. */
const SHORT: Record<string, string> = {
  hits: "Hits",
  cycle: "Loop",
  even: "Even",
  shift: "Late",
  change: "Chng",
  apart: "Aprt",
  ring: "Ring",
  echo: "Echo",
  push: "Push",
  strum: "Strm",
  color: "Colr",
  spread: "Sprd",
  linger: "Lngr",
  register: "Rgst",
  shade: "Shad",
  drift: "Drft",
  voices: "Vces",
  voice0: "Bass",
  voice1: "Vc 1",
  voice2: "Vc 2",
  voice3: "Vc 3",
  voice4: "Vc 4",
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
    cycle: 30,
    echo: 5,
    push: 16,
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

/** Another rhythm with the same knobs. While the chords are still held, it is the first one. */
export function anotherPulse(by: 1 | -1) {
  const { play, pulse } = chords.get();
  setPulse({ seed: Math.max(1, pulse.seed + by) });
  if (!play.hits) setPlayKnob("hits", 0.35);
}

function toggleMute() {
  const { muted } = chords.get();
  setMuted(!muted);
  return `Chords ${muted ? "on" : "muted"}`;
}

/** The knobs of the first page on an E16's screen. */
export const core = (): (SurfaceKnob | null)[] => [
  play("hits", { tap: toggleMute }),
  play("cycle"),
  play("apart"),
  play("change"),
  play("ring"),
  play("echo"),
  play("strum", { second: play("linger") }),
  play("push", { second: play("shift") }),
  play("color", { second: play("shade") }),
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
  play("register", { second: play("spread") }),
  play("voices", { second: play("drift", { hint: chords.get().split ? "" : "voices apart" }) }),
  play("even"),
  {
    short: "Othr",
    label: "Another",
    isButton: true,
    read: () => ({ text: String(chords.get().pulse.seed), fill: 0 }),
    turn: (steps) => anotherPulse(steps < 0 ? -1 : 1),
    tap: () => (anotherPulse(1), "Another rhythm"),
  },
  null,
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

/** The pages of the screen, with the page of an E16 that has the same work. */
const SURFACE_PAGES = { write: "write", pulse: "core", shape: "more" } as const;

/** Opens a page. The next chord is found from what is heard, so Write starts by writing it into the loop. */
function open(page: ChordsPage) {
  if (page === "write") keepPlay();
  setTools({ page });
}
export function showPage(page: ChordsPage) {
  open(page);
  goToPage(SURFACE_PAGES[page]);
}
let shownInstrument = knobPage.get().instrument;
// Turning the page on an E16 turns it here. Coming from another tab, each stays on its own.
knobPage.onChange(({ instrument, page }) => {
  const before = shownInstrument;
  shownInstrument = instrument;
  if (instrument !== "chords" || before !== instrument) return;
  const found = CHORDS_PAGES.find((each) => SURFACE_PAGES[each] === page);
  if (found && found !== tools.get().page) open(found);
});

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
  parts() {
    const state = chords.get();
    const { play, muted } = state;
    const strike = strikesNow(state);
    const line = {
      velocityAt: strike,
      cycle: cycleOf(play),
      setCycle: (steps: number) => setPlayKnob("cycle", cycleKnob(steps)),
      amount: play.hits,
      setAmount: (amount: number) => setPlayKnob("hits", amount),
      even: play.even,
      setEven: (even: number) => setPlayKnob("even", even),
      shift: shiftOf(play),
      setShift: (steps: number) => setPlayKnob("shift", steps / Math.max(1, cycleOf(chords.get().play) - 1)),
      // The chords change over a longer loop than the rhythm, so its track is never as short as that.
      repeats: () => null,
    };
    return [{ short: "Chrd", label: "Chords", muted, setMuted, line }];
  },
  player: chordsPlayer,
  take: chordsTake,
  sources: [chords, tools, undoable],
});
