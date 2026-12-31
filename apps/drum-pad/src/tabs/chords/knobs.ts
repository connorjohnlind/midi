import {
  type Choices,
  colors,
  HIGHEST_NOTE,
  hitSteps,
  identify,
  type LoopChord,
  LONGEST_CHORD,
  LOWEST_NOTE,
  moveVoice,
  noteName,
  paceOf,
  type PlayKnobId,
  type PlayKnobs,
  MOST_HITS,
  pushOf,
  revoice,
  shades,
  spanOf,
  spreads,
  startOf,
  turnsOf,
  turnTo,
  voiceCount,
} from "@connorjohnlind/midi";
import {
  changeNotes,
  chords,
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

const voiceKnob = (voice: number): WriteKnob => ({
  id: `voice${voice}`,
  label: voice ? `Voice ${voice}` : "Bass",
  voice,
  read: ({ notes }) => ({
    text: noteName(notes[voice], notes, true),
    fill: (notes[voice] - LOWEST_NOTE) / (HIGHEST_NOTE - LOWEST_NOTE),
  }),
  turn(steps) {
    selectVoice(voice);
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
      const { type } = identify(chord.notes);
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
    turn: (steps) => stepLinger(chords.get().voice, steps),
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

/** The knobs that say when chords are struck, and how early they change. They are always in reach, above the others. */
export const RHYTHM_KNOBS: PlayKnobId[] = ["hits", "start", "span", "push"];
/** The other knobs that move the whole loop, as the page shows them. */
export const LOOP_KNOBS: PlayKnobId[] = [
  "drop",
  "swing",
  "accent",
  "pace",
  "gate",
  "strum",
  "linger",
  "drift",
  "color",
  "spread",
  "register",
  "shade",
  "voices",
  "mutate",
];

/** The Play knobs in the order a controller's scene has them. */
export const PLAY_KNOBS: PlayKnobId[] = [
  "hits",
  "start",
  "pace",
  "drop",
  "swing",
  "accent",
  "gate",
  "strum",
  "color",
  "spread",
  "linger",
  "register",
  "mutate",
  "shade",
  "drift",
  "voices",
];

export const nameOfKnob = (id: PlayKnobId) => id[0].toUpperCase() + id.slice(1);
const steps = (count: number) => (count > 0 ? `+${count}` : String(count).replace("-", "−"));

/** What a Play knob shows inside. */
export function playText(id: PlayKnobId, knobs: PlayKnobs): string {
  switch (id) {
    case "hits":
      return knobs.taps?.length ? String(hitSteps(knobs).length) : String(Math.round(knobs.hits * MOST_HITS));
    case "start":
      return String(startOf(knobs) + 1);
    case "span":
      return String(spanOf(knobs));
    case "push":
      return steps(pushOf(knobs));
    case "pace":
      return { 0.5: "½×", 1: "1×", 2: "2×" }[paceOf(knobs)]!;
    case "gate":
      return knobs.gate === 1 ? "held" : String(Math.round(knobs.gate * 100));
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
