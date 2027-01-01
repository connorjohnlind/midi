import {
  amountOf,
  buttonKnob,
  GENRES,
  type Half,
  homeAt,
  lineRepeats,
  LIVING_KNOBS,
  LIVING_LINES,
  type LivingKnob,
  patternsOf,
  rangeKnob,
  stepKnob,
  type SurfaceKnob,
  type WovenLine,
} from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { journey } from "../../journey.ts";
import { registerSurface } from "../../surface.ts";
import { drums, drumsPlayer, drumsTake, setMuted } from "./drums.ts";
import {
  canUndoLiving,
  keepHeard,
  living,
  newBeat,
  pick,
  setKnob,
  setRing,
  toggleKnobs,
  undoLiving,
} from "./living/state.ts";

export const KNOB_NAMES: Record<LivingKnob, { short: string; label: string; hint: string }> = {
  change: { short: "Chng", label: "Change", hint: "every bar" },
  loose: { short: "Loos", label: "Loose", hint: "the pulse" },
  cut: { short: "Cut", label: "Cut", hint: "and stick" },
  rolls: { short: "Roll", label: "Rolls", hint: "" },
  lengths: { short: "Lgth", label: "Lengths", hint: "drift apart" },
  react: { short: "Rct", label: "React", hint: "to each other" },
  echo: { short: "Echo", label: "Echo", hint: "" },
  time: { short: "Time", label: "Time", hint: "late, then bent" },
};
const valueOf = (name: LivingKnob) => {
  const { knobs, isPlain } = living.get();
  return isPlain ? 0 : knobs[name];
};
/** The knobs that take the pattern apart. */
export const chaosKnobs = (): SurfaceKnob[] =>
  LIVING_KNOBS.map((name) =>
    rangeKnob({
      ...KNOB_NAMES[name],
      get: () => valueOf(name),
      set: (value) => setKnob(name, value),
      start: 0,
      text: (value) => (value ? String(Math.round(value * 100)) : "off"),
    }),
  );

const pickOf = (half: Half) => living.get().picks[half] ?? { genre: 0, at: -1 };
const patternKnob = (half: Half, short: string, label: string) => {
  const { genre } = pickOf(half);
  return stepKnob({
    short,
    label,
    min: 0,
    max: patternsOf(GENRES[genre], half).length - 1,
    get: () => pickOf(half).at,
    set: (at) => pick(half, genre, at),
    text: (at) => (at < 0 ? "-" : String(at + 1)),
  });
};
const genreKnob = (half: Half, short: string, label: string) =>
  stepKnob({
    short,
    label,
    min: 0,
    max: GENRES.length - 1,
    get: () => pickOf(half).genre,
    set: (genre) => pick(half, genre, Math.max(0, pickOf(half).at)),
    text: (genre) => GENRES[genre].name,
  });

/** A line as All lines shapes it, together with the lines of the other parts. */
function lineOf(i: number): WovenLine {
  const { beat, first } = living.get();
  const { bars } = journey.get();
  return {
    velocityAt: (step) => homeAt(beat, i, step),
    cycle: beat.lengths[i],
    setCycle: (length) => setRing(i, { length }),
    amount: amountOf(beat, i),
    setAmount: (amount) => setRing(i, { amount }),
    even: beat.rings[i].even ?? 0,
    setEven: (even) => setRing(i, { even }),
    shift: beat.turns[i],
    setShift: (turn) => setRing(i, { turn }),
    repeats: () => lineRepeats(beat, i, first, bars),
  };
}

registerSurface("drums", {
  core: () => [
    ...chaosKnobs(),
    patternKnob("bottom", "Bttm", "Kick and snare"),
    patternKnob("top", "Top", "On top"),
    genreKnob("bottom", "BGen", "Kick and snare from"),
    genreKnob("top", "TGen", "On top from"),
    buttonKnob({
      short: "Knob",
      label: "Knobs",
      isChosen: !living.get().isPlain,
      press() {
        toggleKnobs();
        return living.get().isPlain ? "Pattern as it is" : "Knobs on";
      },
    }),
    buttonKnob({ short: "Keep", label: "Keep", press: keepHeard }),
    buttonKnob({ short: "New", label: "New beat", press: newBeat }),
    buttonKnob({ short: "Undo", label: "Undo", isOff: !canUndoLiving.get(), press: undoLiving }),
  ],
  parts: () =>
    drums.get().muted.map((muted, i) => ({
      short: LIVING_LINES[i].slice(0, 4),
      label: LIVING_LINES[i],
      muted,
      setMuted: (next) => setMuted(i, next),
      line: lineOf(i),
    })),
  player: drumsPlayer,
  take: drumsTake,
  sources: [drums, living, canUndoLiving],
});

const CONTROLLER_CHANNEL = 1;
setControllerPage(
  CONTROLLER_CHANNEL,
  LIVING_KNOBS.map((name) => ({
    get: () => valueOf(name),
    set: (value: number) => setKnob(name, value),
    press: () => setKnob(name, 0),
  })),
  [living],
);
