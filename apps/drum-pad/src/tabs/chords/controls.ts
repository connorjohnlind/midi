import { PLAY_START } from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { swing } from "../../services.ts";
import { chords, playKnobs, setPlayKnob } from "./chords.ts";
import { PLAY_KNOBS, WRITE_KNOBS } from "./knobs.ts";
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
