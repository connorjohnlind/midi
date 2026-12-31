import { PLAY_START, type PlayKnobId, rangeKnob } from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { swing } from "../../services.ts";
import { registerSurface } from "../../surface.ts";
import { chords, chordsPlayer, chordsTake, playKnobs, setPlayKnob, shownLoop } from "./chords.ts";
import { PLAY_KNOBS, playText, WRITE_KNOBS } from "./knobs.ts";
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

/** The first four letters are enough for the others. */
const SHORT: Partial<Record<PlayKnobId | (typeof WRITE_KNOBS)[number]["id"], string>> = {
  shift: "Shft",
  swing: "Swng",
  accent: "Accn",
  strum: "Strm",
  color: "Colr",
  spread: "Sprd",
  linger: "Lngr",
  register: "Rgst",
  drift: "Drft",
  voices: "Vces",
  shade: "Shad",
  voice0: "Bass",
  voice1: "Vc 1",
  voice2: "Vc 2",
  voice3: "Vc 3",
  voice4: "Vc 4",
  chord: "Chrd",
  reach: "Rech",
  length: "Leng",
};
const shortOf = (id: string, label: string) => SHORT[id] ?? label.slice(0, 4);
const titled = (id: string) => id[0].toUpperCase() + id.slice(1);

registerSurface("chords", {
  core: () =>
    PLAY_KNOBS.map((id) =>
      rangeKnob({
        short: shortOf(id, titled(id)),
        label: titled(id),
        get: () => playKnobs(chords.get())[id],
        set: (value) => setPlayKnob(id, value),
        start: PLAY_START[id],
        text: () => playText(id, playKnobs(chords.get())),
      }),
    ),
  write() {
    const state = chords.get();
    const chord = shownLoop(state)[state.selected];
    return WRITE_KNOBS.map(({ id, label, read, turn, press }) => ({
      short: shortOf(id, label),
      label,
      read: () => read(chord),
      turn,
      tap: () => void press(),
    }));
  },
  parts: () => [],
  player: chordsPlayer,
  take: chordsTake,
  sources: [chords, tools, swing],
});
