import {
  buttonKnob,
  cycleKnob,
  cycleOf,
  shiftOf,
  MAX_CHORDS,
  MOST_HITS,
  muteKnob,
  PLAY_START,
  type PlayKnobId,
  rangeKnob,
  type SurfaceKnob,
} from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { chooseTab } from "../../tab.ts";
import { goToPage, knobPage, registerSurface } from "../../surface.ts";
import {
  addChord,
  chords,
  chordsPlayer,
  chordsTake,
  isKeepable,
  keepPlay,
  lastChange,
  playKnobs,
  selectChord,
  setMuted,
  setPlayKnob,
  setPulse,
  shownLoop,
  strikesNow,
  undo,
  undoable,
  holdVoice,
} from "./chords.ts";
import { CHORD_KNOBS, nameOfKnob, PLAY_KNOBS, playText, voiceName, WRITE_KNOBS } from "./knobs.ts";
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
  root: "Root",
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

const undoKnob = (): SurfaceKnob => ({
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
});

/** A knob of the open chord. */
function own(id: string, hint = ""): SurfaceKnob {
  const state = chords.get();
  const { label, read, turn, press, voice } = CHORD_KNOBS[id];
  return {
    short: SHORT[id],
    label,
    hint,
    read: () => read(shownLoop(chords.get())[chords.get().selected]),
    turn,
    tap: () => void press(),
    ...(voice !== undefined && { grab: (isHeld: boolean) => holdVoice(isHeld ? voice : null) }),
    isPinned: voice !== undefined && shownLoop(state)[state.selected].pins[voice],
  };
}
/** It moves the voice that was touched last, so it says which. */
function ownLinger(): SurfaceKnob {
  const { voice } = chords.get();
  return {
    ...own("linger", `${voiceName(voice).toLowerCase()} late`),
    grab: (isHeld) => holdVoice(isHeld ? voice : null),
  };
}
const canAdd = () => chords.get().loop.length < MAX_CHORDS;
/**
 * The 16 knobs of Shape: for the open chord its voices, what it is, how it lies and its place in the loop. For every
 * chord the same places do the same to all of them, and the ones that only make sense for one are empty.
 */
export const shapeKnobs = (): (SurfaceKnob | null)[] =>
  tools.get().scope === "chord"
    ? [
        ...[own("voice1"), own("voice2"), own("voice3"), own("voice4")],
        ...[own("voice0"), own("root", "nearest notes"), own("color", "bare to rich"), own("shade", "dark to bright")],
        ...[own("register", "turns it over"), own("spread", "close to wide"), own("shift", "all of it"), ownLinger()],
        ...[
          own("length", "beats"),
          play("strum", { hint: "every chord" }),
          own("chord", "open"),
          buttonKnob({ short: "New", label: "Add chord", hint: "from this one", isOff: !canAdd(), press: addChord }),
        ],
      ]
    : [
        ...[
          play("voices", { hint: "how many" }),
          play("drift", { hint: chords.get().split ? "out of tune" : "voices apart" }),
          null,
          null,
        ],
        ...[null, null, play("color", { hint: "bare to rich" }), play("shade", { hint: "dark to bright" })],
        ...[
          play("register", { hint: "turns it over" }),
          play("spread", { hint: "close to wide" }),
          null,
          play("linger", { hint: "arrives late" }),
        ],
        ...[
          null,
          play("strum", { hint: "one by one" }),
          null,
          buttonKnob({
            short: "Keep",
            label: "Keep",
            hint: "write it down",
            isOff: !isKeepable(chords.get()),
            press: keepPlay,
          }),
        ],
      ];
const diceKnob = (): SurfaceKnob => ({
  short: "Dice",
  label: "Dice",
  hint: "turn for another",
  read: () => ({ text: String(chords.get().pulse.seed), fill: (chords.get().pulse.seed % 100) / 100 }),
  turn: (steps) => anotherPulse(steps < 0 ? -1 : 1),
  tap: () => (anotherPulse(1), "Another rhythm"),
});
/** The 16 places of Pulse: when the chords are struck, how the strikes sound, and how they meet the beat. */
export const pulseKnobs = (): (SurfaceKnob | null)[] => [
  ...[
    play("hits", { hint: "in a bar" }),
    play("cycle", { hint: "steps" }),
    play("even", { hint: "spread out" }),
    play("shift", { hint: "steps later" }),
  ],
  ...[
    play("change", { hint: "every bar" }),
    play("apart", { hint: "voices split" }),
    play("ring", { hint: "how long" }),
    play("echo", { hint: "repeats" }),
  ],
  ...[play("push", { hint: "before the beat" }), diceKnob(), null, null],
  ...[null, null, muteKnob({ short: "Mute", label: "Chords", muted: chords.get().muted, setMuted }), undoKnob()],
];

/** The pages of the screen, with the page of an E16 that has the same work. Ideas need the screen. */
const SURFACE_PAGES = { shape: "core", write: "core", bass: "core", pulse: "write" } as const;

/** Opens a page. A chord is changed from what is heard, so it is written into the loop first. */
function open(page: ChordsPage) {
  if (page === "write" || page === "bass" || tools.get().scope === "chord") keepPlay();
  setTools({ page });
}
export function showPage(page: ChordsPage) {
  open(page);
  goToPage(SURFACE_PAGES[page]);
}
/** Opens this tab where chords are looked for over the bass, for one chord or for the one that is open. */
export function openOver(index = chords.get().selected) {
  chooseTab("chords");
  showPage("bass");
  selectChord(Math.min(index, chords.get().loop.length - 1));
}
export function setScope(scope: "chord" | "loop") {
  if (scope === "chord") keepPlay();
  setTools({ scope });
}
let shownInstrument = knobPage.get().instrument;
// Turning the page on an E16 turns it here. Coming from another tab, each stays on its own.
knobPage.onChange(({ instrument, page }) => {
  const before = shownInstrument;
  shownInstrument = instrument;
  if (instrument !== "chords" || before !== instrument) return;
  if (SURFACE_PAGES[tools.get().page] === page) return;
  const found = CHORDS_PAGES.find((each) => SURFACE_PAGES[each] === page);
  if (found) open(found);
});

registerSurface("chords", {
  core: shapeKnobs,
  write: pulseKnobs,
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
