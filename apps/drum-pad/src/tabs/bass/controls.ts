import {
  type BassFigure,
  createValue,
  GROUND_WAYS,
  type GroundSettings,
  type GroundWay,
  type Lead as LeadIn,
  LEADS,
  LONGEST_FIGURE,
  mod,
  MOST_GROUND,
  rangeKnob,
  STEPS,
  stepKnob,
  type SurfaceKnob,
} from "@connorjohnlind/midi";
import { fullName } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import { chords } from "../chords/chords.ts";
import { chooseTab } from "../../tab.ts";
import { registerSurface } from "../../surface.ts";
import {
  bass,
  bassPlayer,
  bassTake,
  edit,
  editFigure,
  keepIdea,
  kickLine,
  past,
  redraw,
  setBass,
  setMuted,
  undo,
} from "./bass.ts";

export type BassPage = "shape" | "ground" | "ideas";
/** The page that is open. It stays when you look at another tab. */
export const page = createValue<BassPage>("shape");

// Going on to another page keeps what is heard, as in Melody. Undo brings the bass before it back.
page.onChange(keepIdea);

/** Opens this tab on a note of the ground. */
export function openGround(index: number) {
  chooseTab("bass");
  page.set("ground");
  setBass({ selected: index });
}

/** How many draws one turn of the dial shows. */
const DRAWS = 100;
const MOST_SEED = 2 ** 31;
/** The lowest keys it can have, from C1 up. */
const LOWS = [24, 36, 48];
const MIDDLE = 0.5;

const WAY_WORDS: Record<GroundWay, { label: string; hint: string }> = {
  free: { label: "free", hint: "as songs do" },
  walk: { label: "walk", hint: "step by step" },
  down: { label: "down", hint: "a falling line" },
  up: { label: "up", hint: "a rising line" },
  thirds: { label: "3rds", hint: "by thirds" },
  fifths: { label: "5ths", hint: "by fifths" },
  home: { label: "home", hint: "always back" },
};
const LEAD_WORDS: Record<LeadIn, { label: string; hint: string }> = {
  none: { label: "no", hint: "straight there" },
  step: { label: "step", hint: "from a step away" },
  half: { label: "half", hint: "from a half step" },
  fifth: { label: "5th", hint: "from its fifth" },
};

const figure = () => bass.get().figure;
const draw = () => bass.get().draw;
/** The chords decide the ground when it follows them, so its knobs are quiet. */
const isLed = () => bass.get().follows;

type FigureRange = "even" | "around" | "jumps" | "kick" | "hold" | "slide" | "change";
const range = (id: FigureRange, short: string, label: string, start: number, hint: string, isSilent = false) =>
  rangeKnob({
    ...{ short, label, start, hint, isSilent },
    get: () => figure()[id],
    set: (value) => editFigure(id, { [id]: value } as Partial<BassFigure>),
  });
/** A knob that turns through a list of choices. */
const choice = <T extends string>(
  short: string,
  label: string,
  values: readonly T[],
  words: Record<T, { label: string; hint: string }>,
  get: () => T,
  set: (value: T) => void,
  isSilent = false,
) =>
  stepKnob({
    ...{ short, label, isSilent, min: 0, max: values.length - 1 },
    get: () => values.indexOf(get()),
    set: (at) => set(values[at]),
    text: (at) => words[values[at]].label,
    hint: words[get()].hint,
  });

/** Draws the ground and the figure again with the same settings. Turning back finds what was there before. */
export function throwDice(by = 1) {
  const next = (seed: number) => mod(seed + by, MOST_SEED);
  const drawn = { ...figure(), seed: next(figure().seed), hand: {}, places: undefined };
  if (isLed()) edit("ground", { figure: drawn });
  else redraw({ seed: next(draw().seed) } satisfies Partial<GroundSettings>, drawn);
}

const lengthOf = (steps: number) =>
  steps % STEPS ? `${steps} steps` : `${steps / STEPS} ${steps === STEPS ? "bar" : "bars"}`;
const kickHint = () => {
  if (kickLine() < 0) return "no kick on track 1";
  const { kick } = figure();
  if (kick === 0) return "never together";
  if (kick === 1) return "only with it";
  return kick === MIDDLE ? "doesn't listen" : kick < MIDDLE ? "keeps off it" : "goes with it";
};

/** The 16 knobs of the bass, a row each: where it goes, what it plays around that, its rhythm, and its touch. */
export const shapeKnobs = (): SurfaceKnob[] => [
  stepKnob({
    ...{ short: "Move", label: "Moves", min: 1, max: MOST_GROUND, isSilent: isLed() },
    get: () => draw().count,
    set: (count) => redraw({ count }),
    hint: isLed() ? "as the chords go" : "notes to rest on",
  }),
  rangeKnob({
    ...{ short: "Rch", label: "Reach", isSilent: isLed(), start: 0.6 },
    get: () => draw().reach,
    set: (reach) => redraw({ reach }),
    hint: draw().reach < 0.08 ? "one held note" : "how far it goes",
  }),
  choice(
    "Way",
    "Way",
    GROUND_WAYS,
    WAY_WORDS,
    () => draw().way,
    (way) => redraw({ way }),
    isLed(),
  ),
  {
    short: "Dice",
    label: "Dice",
    hint: "draw again",
    read: () => {
      const at = figure().seed % DRAWS;
      return { text: String(at + 1), fill: at / DRAWS };
    },
    turn: throwDice,
    tap: () => throwDice(),
    reset: undo,
  },

  range("around", "Arnd", "Around", 0.25, figure().around ? "other notes" : "only the note"),
  range("jumps", "Jump", "Jumps", 0.15, "octaves up"),
  choice(
    "Lead",
    "Lead in",
    LEADS,
    LEAD_WORDS,
    () => figure().lead,
    (lead) => editFigure("lead", { lead }),
  ),
  stepKnob({
    ...{ short: "Oct", label: "Octave", min: 0, max: LOWS.length - 1 },
    get: () => Math.max(0, LOWS.indexOf(figure().low)),
    set: (at) => {
      const by = LOWS[at] - figure().low;
      if (!by) return;
      const ground = bass.get().ground.map((each) => ({ ...each, note: each.note + by }));
      edit("octave", { figure: { ...figure(), low: LOWS[at] }, ground });
    },
    text: (at) => String(at + 1),
    hint: `from ${fullName(figure().low)}`,
  }),

  stepKnob({
    ...{ short: "Hits", label: "Hits", min: 0, max: figure().steps },
    get: () => figure().hits,
    set: (hits) => editFigure("hits", { hits, places: undefined }),
    hint: `in ${lengthOf(figure().steps)}`,
  }),
  range("even", "Even", "Even", 0, figure().even ? "spread out" : "as they fell"),
  range("kick", "Kick", "Kick", MIDDLE, kickHint(), kickLine() < 0),
  stepKnob({
    ...{ short: "Len", label: "Length", min: 1, max: LONGEST_FIGURE },
    get: () => figure().steps,
    set: (steps) => editFigure("steps", { steps, hits: Math.min(figure().hits, steps), places: undefined }),
    hint: lengthOf(figure().steps),
  }),

  range(
    "hold",
    "Hold",
    "Hold",
    MIDDLE,
    figure().hold === MIDDLE ? "as it is" : figure().hold < MIDDLE ? "shorter" : "longer",
  ),
  range("slide", "Slid", "Slide", 0.15, "into the next note"),
  stepKnob({
    ...{ short: "Accn", label: "Accents", min: 0, max: STEPS },
    get: () => figure().accents,
    set: (accents) => editFigure("accents", { accents }),
    hint: "loud steps in a bar",
  }),
  range("change", "Chng", "Change", 0, figure().change ? "every round" : "repeats"),
];

registerSurface("bass", {
  core: shapeKnobs,
  parts: () => [{ short: "Bass", label: "Bass", muted: bass.get().muted, setMuted }],
  player: bassPlayer,
  take: bassTake,
  sources: [bass, past, page, chords, harmony.key],
});
