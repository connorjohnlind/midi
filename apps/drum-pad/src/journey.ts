import { createValue, JOURNEY_BARS, type Journey, mod, type Play, STEPS } from "@connorjohnlind/midi";
import { save, saved } from "./settings.ts";

const START: Journey = { shape: "return", distance: 0, seed: 1 };

/** How far every part goes from home over the 8 bars, on every tab. */
export const journey = createValue<Journey>({ ...START, ...saved.journey });
export const isAway = () => journey.get().distance > 0;

export function changeJourney(part: Partial<Journey>) {
  journey.set({ ...journey.get(), ...part });
  save("journey", journey.get());
}

/** Takes other roads of the same shape and distance. */
export const newRoads = () => changeJourney({ seed: journey.get().seed + 1 });

/** The bar of the journey that a step of the song is in. */
export const barOf = (step: number) => mod(Math.floor(step / STEPS), JOURNEY_BARS);

/** The bar that plays over and over, or null while the song goes on. */
export const heldBar = createValue<number | null>(null);

/** Where in the song a step is heard: at the same place in the held bar, if there is one. */
export const placeOf = (step: number) => {
  const bar = heldBar.get();
  return bar === null ? step : step + (bar - barOf(step)) * STEPS;
};

/** Makes a part play the held bar. Notes still end in the song's own time. */
export const inHold =
  (play: Play): Play =>
  (step, at, notes) => {
    const place = placeOf(step);
    play(place, place === step ? at : { ...at, tickOf: (other) => at.tickOf(other - place + step) }, notes);
  };
