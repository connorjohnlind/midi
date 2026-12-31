import { createValue, isAway, type Journey, mod, type Play, STEPS } from "@connorjohnlind/midi";
import { save, saved } from "./settings.ts";

const START: Journey = { shape: "stay", bars: 8, distance: 0.6, seed: 1 };
/** How many places across the map has. A place stands for more than one bar on a long road. */
const MOST_PLACES = 8;

/** Where every part goes together, on every tab. */
export const journey = createValue<Journey>({ ...START, ...saved.journey });

export function changeJourney(part: Partial<Journey>) {
  if (part.bars) {
    heldBar.set(null);
    takePart.set(0);
  }
  journey.set({ ...journey.get(), ...part });
  save("journey", journey.get());
}

/** The most bars a box's pattern holds. A longer road is recorded in more than one part. */
export const TAKE_BARS = 8;
/** Which part of the road Record plays, counted from 0. */
export const takePart = createValue(0);
/** How many steps a take lasts: this part of the road, or the part's own length when it leads nowhere. */
export function takeLength(own: number) {
  const road = journey.get();
  return isAway(road) ? Math.min(road.bars, TAKE_BARS) * STEPS : own;
}
/** Plays a take from the same place every time, so that parts recorded one after another fit together. */
export const inTake =
  (play: Play, length: number): Play =>
  (step, at, notes) => {
    const place = (isAway(journey.get()) ? takePart.get() * TAKE_BARS * STEPS : 0) + mod(step, length);
    play(place, { ...at, tickOf: (other) => at.tickOf(other - place + step) }, notes);
  };

/** Leads to another place, as far away. */
export const newRoads = () => changeJourney({ seed: journey.get().seed + 1 });

/** The bar of the road that a step of the song is in. */
export const barOf = (step: number) => mod(Math.floor(step / STEPS), journey.get().bars);
/** How many bars one place of the map stands for. */
export const barsApart = ({ bars }: Journey) => Math.max(1, bars / MOST_PLACES);

/** The first bar of the place that plays over and over, or null while the song goes on. */
export const heldBar = createValue<number | null>(null);

/** Where in the song a step is heard: at the same point of the held place, if there is one. */
export const placeOf = (step: number) => {
  const held = heldBar.get();
  if (held === null) return step;
  const bar = barOf(step);
  return step + (held + (bar % barsApart(journey.get())) - bar) * STEPS;
};

/** Makes a part play the held place. Notes still end in the song's own time. */
export const inHold =
  (play: Play): Play =>
  (step, at, notes) => {
    const place = placeOf(step);
    play(place, place === step ? at : { ...at, tickOf: (other) => at.tickOf(other - place + step) }, notes);
  };
