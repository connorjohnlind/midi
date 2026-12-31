import {
  amountOf,
  buttonKnob,
  homeAt,
  lineRepeats,
  LIVING_LINES,
  rangeKnob,
  type RuleId,
  WAYS,
  type WovenLine,
} from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { journey } from "../../journey.ts";
import { registerSurface } from "../../surface.ts";
import { drums, drumsPlayer, drumsTake, setMuted } from "./drums.ts";
import { canUndoLiving, living, newBeat, setMix, setRing, setRule, startOfRule } from "./living/state.ts";

const RULES: [id: RuleId, short: string, label: string][] = [
  ["leash", "Lsh", "Leash"],
  ["change", "Chng", "Change"],
  ["anchor", "Anch", "Anchor"],
  ["cycle", "Cycl", "Cycles"],
  ["even", "Even", "Even"],
  ["crowd", "Hits", "Hits"],
  ["grip", "Rct", "React"],
  ["echo", "Echo", "Echo"],
  ["breathe", "Turn", "Turns"],
  ["chop", "Cut", "Cut"],
  ["stutter", "Stck", "Stick"],
  ["roll", "Roll", "Rolls"],
  ["bend", "Bend", "Bend"],
  ["late", "Lazy", "Lazy"],
];

/** Where the way of playing stands on one knob, which goes from each to the next. */
const wayNow = () => living.get().beat.mix.reduce((sum, share, i) => sum + (share * i) / (WAYS.length - 1), 0);
function turnWay(value: number) {
  const at = value * (WAYS.length - 1);
  setMix(WAYS.map((_, i) => Math.max(0, 1 - Math.abs(at - i))));
}
const nextWay = () => {
  const { mix } = living.get().beat;
  const next = (mix.indexOf(Math.max(...mix)) + 1) % WAYS.length;
  setMix(
    WAYS.map((_, i) => (i === next ? 1 : 0)),
    "",
  );
  return WAYS[next].name;
};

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
    even: beat.rings[i].even ?? beat.rules.even,
    setEven: (even) => setRing(i, { even }),
    shift: beat.turns[i],
    setShift: (turn) => setRing(i, { turn }),
    repeats: () => lineRepeats(beat, i, first, bars),
  };
}

registerSurface("drums", {
  core: () => [
    rangeKnob({
      short: "Way",
      label: "Way of playing",
      get: wayNow,
      set: turnWay,
      text: () => {
        const { mix } = living.get().beat;
        return WAYS[mix.indexOf(Math.max(...mix))].name;
      },
      tap: nextWay,
    }),
    ...RULES.map(([id, short, label]) =>
      rangeKnob({
        short,
        label,
        get: () => living.get().beat.rules[id],
        set: (value) => setRule(id, value),
        start: startOfRule(id),
        text: () => `${Math.round(living.get().beat.rules[id] * 100)}%`,
      }),
    ),
    buttonKnob({
      short: "New",
      label: "New beat",
      press() {
        newBeat();
        return "New beat";
      },
    }),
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
  [
    { get: wayNow, set: turnWay, press: () => void nextWay() },
    ...RULES.map(([id]) => ({
      get: () => living.get().beat.rules[id],
      set: (value: number) => setRule(id, value),
      press: () => setRule(id, startOfRule(id)),
    })),
    { turn: () => {}, press: newBeat },
  ],
  [living],
);
