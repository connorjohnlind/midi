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
  startedFigure,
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

const WAY_WORDS: Record<GroundWay, string> = {
  free: "free",
  walk: "walk",
  down: "down",
  up: "up",
  thirds: "3rds",
  fifths: "5ths",
  home: "home",
  climb: "climb",
  wider: "wide",
  nested: "nest",
  halves: "half",
  wholes: "whole",
  minors: "min3",
  majors: "maj3",
  tritones: "trit",
};
const LEAD_WORDS: Record<LeadIn, string> = {
  none: "no",
  step: "step",
  half: "half",
  fifth: "5th",
  over: "over",
  chromatic: "chrm",
  walk: "walk",
  around: "arnd",
  run: "run",
};

const figure = () => bass.get().figure;
const draw = () => bass.get().draw;
/** The chords decide the ground when it follows them, so its knobs are quiet. */
const isLed = () => bass.get().follows;

type FigureRange = "even" | "jumps" | "kick" | "hold" | "slide" | "change";
const range = (id: FigureRange, short: string, label: string, start: number, isSilent = false) =>
  rangeKnob({
    ...{ short, label, start, isSilent },
    get: () => figure()[id],
    set: (value) => editFigure(id, { [id]: value } as Partial<BassFigure>),
  });
/** A knob that turns through a list of choices. */
const choice = <T extends string>(
  short: string,
  label: string,
  values: readonly T[],
  words: Record<T, string>,
  get: () => T,
  set: (value: T) => void,
  isSilent = false,
) =>
  stepKnob({
    ...{ short, label, isSilent, min: 0, max: values.length - 1 },
    get: () => values.indexOf(get()),
    set: (at) => set(values[at]),
    text: (at) => words[values[at]],
  });

/** Draws the ground and the figure again with the same settings. Turning back finds what was there before. */
export function throwDice(by = 1) {
  const next = (seed: number) => mod(seed + by, MOST_SEED);
  const drawn = { ...startedFigure(), seed: next(figure().seed), hand: {}, places: undefined, shape: undefined };
  if (isLed()) edit("ground", { figure: drawn });
  else redraw({ seed: next(draw().seed) } satisfies Partial<GroundSettings>, drawn);
}

/** The 16 knobs of the bass, a row each: where it goes, what it plays around that, its rhythm, and its touch. */
export const shapeKnobs = (): SurfaceKnob[] => [
  stepKnob({
    ...{ short: "Move", label: "Moves", min: 1, max: MOST_GROUND, isSilent: isLed() },
    get: () => draw().count,
    set: (count) => redraw({ count }),
  }),
  rangeKnob({
    ...{ short: "Rch", label: "Reach", isSilent: isLed(), start: 0.6 },
    get: () => draw().reach,
    set: (reach) => redraw({ reach }),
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
    read: () => {
      const at = figure().seed % DRAWS;
      return { text: String(at + 1), fill: at / DRAWS };
    },
    turn: throwDice,
    tap: () => throwDice(),
    reset: undo,
  },

  rangeKnob({
    ...{ short: "Arnd", label: "Around", start: 0.25 },
    get: () => figure().around,
    set: (around) => editFigure("around", { around, shape: undefined }),
  }),
  range("jumps", "Jump", "Jumps", 0.15),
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
      edit("octave", { figure: { ...startedFigure(), low: LOWS[at] }, ground });
    },
    text: (at) => String(at + 1),
  }),

  stepKnob({
    ...{ short: "Hits", label: "Hits", min: 0, max: figure().steps },
    get: () => figure().hits,
    set: (hits) => editFigure("hits", { hits, places: undefined }),
  }),
  range("even", "Even", "Even", 0),
  { ...range("kick", "Kick", "Kick", MIDDLE, kickLine() < 0), hint: kickLine() < 0 ? "no kick" : "" },
  stepKnob({
    ...{ short: "Len", label: "Length", min: 1, max: LONGEST_FIGURE },
    get: () => figure().steps,
    set: (steps) => editFigure("steps", { steps, hits: Math.min(figure().hits, steps), places: undefined }),
  }),

  range("hold", "Hold", "Hold", MIDDLE),
  range("slide", "Slid", "Slide", 0.15),
  stepKnob({
    ...{ short: "Accn", label: "Accents", min: 0, max: STEPS },
    get: () => figure().accents,
    set: (accents) => editFigure("accents", { accents }),
  }),
  range("change", "Chng", "Change", 0),
];

registerSurface("bass", {
  core: shapeKnobs,
  parts: () => [{ short: "Bass", label: "Bass", muted: bass.get().muted, setMuted }],
  player: bassPlayer,
  take: bassTake,
  sources: [bass, past, page, chords, harmony.key],
});
