import { type BassSound, type HandNote, mod, onKeys, STEPS } from "@connorjohnlind/midi";
import { bass, editFigure, groundNow, placeAt, soundsIn } from "./bass.ts";

/* A note changed by hand is kept as a distance from the ground, so it goes along when the ground moves. */

type Hand = Record<number, HandNote | null>;
const placeOf = (step: number) => mod(step, bass.get().figure.steps);
const byOf = (step: number, note: number) =>
  note - onKeys(groundNow()[placeAt(step).index].note, bass.get().figure.low);
const change = (kind: string, part: Hand) => {
  const { figure, isWritten } = bass.get();
  // The first note put in is the only one: no hits, and not the ground's own note at the top.
  if (!isWritten) return editFigure(kind, { hits: 0, hand: { 0: null, ...part } });
  editFigure(kind, { hand: { ...figure.hand, ...part } });
};

export const putAt = (step: number, note: number, length: number) =>
  change("", { [placeOf(step)]: { by: byOf(step, note), length } });
export const dropSound = ({ step }: BassSound) => change("", { [placeOf(step)]: null });
export const moveSound = (kind: string, sound: BassSound, to: { step: number; note: number; length: number }) =>
  change(kind, {
    [placeOf(sound.step)]: null,
    [placeOf(to.step)]: { by: byOf(to.step, to.note), length: to.length },
  });
/** Puts a hit on an empty step, on the note the bass rests on, or takes a hit out. */
export function tapStep(step: number) {
  const sound = soundsIn(Math.floor(step / STEPS)).find((each) => each.step === step);
  if (sound) dropSound(sound);
  else change("", { [placeOf(step)]: { by: 0, length: 1 } });
}
export const hasHand = () => Object.keys(bass.get().figure.hand).length > 0;
export const clearHand = () => editFigure("", { hand: {} });
