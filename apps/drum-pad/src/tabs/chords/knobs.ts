import {
  type Choices,
  colors,
  HIGHEST_NOTE,
  identify,
  type LoopChord,
  LONGEST_CHORD,
  LOWEST_NOTE,
  moveVoice,
  noteName,
  notesOf,
  type PlayKnobId,
  type PlayKnobs,
  cycleOf,
  hitsOf,
  shiftOf,
  pushOf,
  revoice,
  shades,
  spreads,
  turnsOf,
  turnTo,
  voiceCount,
} from "@connorjohnlind/midi";
import {
  changeNotes,
  chords,
  flashVoice,
  keepTrying,
  lastChange,
  selectVoice,
  stepLength,
  stepLinger,
  togglePin,
  undoKnob,
} from "./chords.ts";
import {
  doorAt,
  doorsInReach,
  hearSelected,
  REACHES,
  setReach,
  shadeHome,
  tools,
  turnChord,
  turnDoor,
  turnLine,
  turnRoot,
  turnShade,
  turnShift,
  WALKS,
} from "./tools.ts";

/** A knob that changes the selected chord. It has no fixed range, so it is turned in steps. */
export type WriteKnob = {
  id: string;
  label: string;
  /** What to show inside the knob, and how full to draw it, from 0 to 1. */
  read: (chord: LoopChord) => { text: string; fill: number };
  turn: (steps: number) => void;
  press: () => void;
  /** What pressing does, for a title. */
  pressed: string;
  /** The voice it moves, if it is one. */
  voice?: number;
};

const QUARTERS = ["", "¼", "½", "¾"];
export const beatsText = (length: number) => `${Math.floor(length / 4) || ""}${QUARTERS[length % 4]}`;

const SHORT_TYPES: Record<string, string> = {
  "": "maj",
  "m(maj7)": "mM7",
  "m(add9)": "m+9",
  "maj7♯11": "♯11",
  "maj7♯5": "♯5",
};
const placeIn = ({ list, at }: Choices) => ({
  text: at < 0 ? "–" : `${at + 1}/${list.length}`,
  fill: at < 0 || list.length < 2 ? 0 : at / (list.length - 1),
});
const selectedChord = () => chords.get().loop[chords.get().selected];

export const voiceName = (voice: number) => (voice ? `Voice ${voice}` : "Bass");
const voiceKnob = (voice: number): WriteKnob => ({
  id: `voice${voice}`,
  label: voiceName(voice),
  voice,
  read: ({ notes }) => ({
    text: noteName(notes[voice], notes, true),
    fill: (notes[voice] - LOWEST_NOTE) / (HIGHEST_NOTE - LOWEST_NOTE),
  }),
  turn(steps) {
    selectVoice(voice);
    flashVoice(voice);
    changeNotes(moveVoice(selectedChord().notes, voice, steps), `voice${voice}`);
  },
  press() {
    selectVoice(voice);
    togglePin(voice);
  },
  pressed: "pins it",
});

type Turned = Omit<WriteKnob, "press" | "pressed"> & Partial<Pick<WriteKnob, "press" | "pressed">>;
/** A knob whose press takes back its own last change. */
const knob = (knob: Turned): WriteKnob => ({
  press: () => undoKnob(knob.id),
  pressed: "undoes its last change",
  ...knob,
});

/** In the order a controller has them, four to a row. */
export const WRITE_KNOBS: WriteKnob[] = [
  voiceKnob(1),
  voiceKnob(2),
  voiceKnob(3),
  voiceKnob(4),
  voiceKnob(0),
  knob({ id: "shade", label: "Shade", read: (chord) => placeIn(shades(chord, shadeHome())), turn: turnShade }),
  knob({
    id: "color",
    label: "Color",
    read(chord) {
      const { type } = identify(notesOf(chord), chord.built);
      return { text: type ? (SHORT_TYPES[type.id] ?? type.id) : "–", fill: placeIn(colors(chord)).fill };
    },
    turn: (steps) => changeNotes(turnTo(colors(selectedChord()), selectedChord().notes, steps), "color"),
  }),
  knob({
    id: "shift",
    label: "Shift",
    read(chord) {
      const before = lastChange();
      const by = before?.by === "shift" ? chord.notes[4] - (before.loop[before.selected]?.notes[4] ?? 0) : 0;
      return {
        text: by > 0 ? `+${by}` : String(by).replace("-", "−"),
        fill: 0.5 + Math.max(-12, Math.min(12, by)) / 24,
      };
    },
    turn: turnShift,
  }),
  knob({
    id: "chord",
    label: "Chord",
    read() {
      const { selected, loop } = chords.get();
      return { text: `${selected + 1}/${loop.length}`, fill: (selected + 1) / loop.length };
    },
    turn: turnChord,
    press: hearSelected,
    pressed: "plays it",
  }),
  knob({
    id: "door",
    label: "Door",
    read() {
      const { length } = doorsInReach();
      const at = doorAt();
      return { text: `${at < 0 ? "–" : at + 1}/${length}`, fill: length ? (at + 1) / length : 0 };
    },
    turn: turnDoor,
    press: keepTrying,
    pressed: "keeps the door",
  }),
  knob({
    id: "reach",
    label: "Reach",
    read() {
      const { reach } = tools.get();
      return { text: ["near", "mid", "far"][reach], fill: reach / (REACHES.length - 1) };
    },
    turn: (steps) => setReach(tools.get().reach + steps),
    press: () => setReach(REACHES.length - 1),
    pressed: "goes back to the farthest",
  }),
  knob({
    id: "register",
    label: "Register",
    read: ({ notes }) => {
      const middle = (notes[1] + notes[4]) / 2;
      return { text: noteName(Math.round(middle), notes, true), fill: (middle - 40) / 48 };
    },
    turn: (steps) => changeNotes(revoice(selectedChord(), steps), "register"),
  }),
  knob({
    id: "line",
    label: "Line",
    read() {
      const { walk } = tools.get();
      return { text: walk === null ? "off" : WALKS[walk].text, fill: walk === null ? 0 : walk / (WALKS.length - 1) };
    },
    turn: turnLine,
    press: keepTrying,
    pressed: "keeps the line",
  }),
  knob({
    id: "spread",
    label: "Spread",
    read: (chord) => placeIn(spreads(chord)),
    turn: (steps) => changeNotes(turnTo(spreads(selectedChord()), selectedChord().notes, steps), "spread"),
  }),
  knob({
    id: "linger",
    label: "Linger",
    read({ linger, length }) {
      const late = linger?.[chords.get().voice] ?? 0;
      return { text: late ? beatsText(late) : "0", fill: (late * 2) / length };
    },
    turn(steps) {
      const { voice } = chords.get();
      flashVoice(voice);
      stepLinger(voice, steps);
    },
  }),
  knob({
    id: "length",
    label: "Length",
    read: ({ length }) => ({
      text: beatsText(length),
      fill: Math.log2(length) / Math.log2(LONGEST_CHORD),
    }),
    turn: stepLength,
  }),
];

const ROOT = knob({
  id: "root",
  label: "Root",
  read(chord) {
    const { notes, built } = chord;
    const { root } = identify(notesOf(chord), built);
    return { text: noteName(root + 60, notes, true).replace(/\d+$/, ""), fill: root / 11 };
  },
  turn: turnRoot,
});
/** Every knob that changes the open chord, by its id. */
export const CHORD_KNOBS: Record<string, WriteKnob> = {
  root: ROOT,
  ...Object.fromEntries(WRITE_KNOBS.map((each) => [each.id, each])),
};

/** The Play knobs in the order a controller's scene has them. */
export const PLAY_KNOBS: PlayKnobId[] = [
  "hits",
  "cycle",
  "apart",
  "change",
  "ring",
  "echo",
  "strum",
  "push",
  "color",
  "shade",
  "register",
  "spread",
  "voices",
  "linger",
  "drift",
  "even",
];

/** The ones whose name isn't their id. */
const NAMES: Partial<Record<PlayKnobId, string>> = { cycle: "Loop" };
export const nameOfKnob = (id: PlayKnobId) => NAMES[id] ?? id[0].toUpperCase() + id.slice(1);
const steps = (count: number) => (count > 0 ? `+${count}` : String(count).replace("-", "−"));

/** What a Play knob shows inside. */
export function playText(id: PlayKnobId, knobs: PlayKnobs): string {
  switch (id) {
    case "hits":
      return hitsOf(knobs) ? String(hitsOf(knobs)) : "held";
    case "cycle":
      return String(cycleOf(knobs));
    case "shift":
      return steps(shiftOf(knobs));
    case "push":
      return steps(pushOf(knobs));
    case "ring":
      return knobs.ring === 1 ? "full" : String(Math.round(knobs.ring * 100));
    case "color":
    case "spread":
    case "register":
    case "shade":
      return steps(turnsOf(knobs[id]));
    case "voices":
      return String(voiceCount(knobs));
    default:
      return String(Math.round(knobs[id] * 100));
  }
}
