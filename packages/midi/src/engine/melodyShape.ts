/** A melody moved, cut, repeated or played at another speed. */
import { type Melody, type MelodyNote, MOST_MELODY_STEPS } from "./melody.ts";
import { gcd, mod } from "./scale.ts";

const byPlace = (a: MelodyNote, b: MelodyNote) => a.at - b.at;

/** Starts the melody later, and brings what passes its end back to its start. Notes that wait past the end stay there. */
export function shiftMelody(melody: Melody, by: number): Melody {
  const { steps } = melody;
  const moved = melody.notes
    .filter(({ at }) => at < steps)
    .map((note) => ({ ...note, at: mod(note.at + by, steps) }))
    .sort(byPlace);
  // A note can ring past the end, over the start of the next time round.
  const inside = moved.map((note, i) => ({
    ...note,
    length: Math.min(note.length, (moved[i + 1]?.at ?? moved[0].at + steps) - note.at),
  }));
  return {
    ...melody,
    shift: mod(melody.shift + by, steps),
    notes: [...inside, ...melody.notes.filter(({ at }) => at >= steps)],
  };
}

/** Gives the melody another length. Notes past the end wait there, and a longer one starts over inside. */
export function resizeMelody(melody: Melody, steps: number): Melody {
  if (steps <= melody.steps) return { ...melody, steps };
  const inside = melody.notes.filter(({ at }) => at < melody.steps);
  const waiting = melody.notes.filter(({ at }) => at >= melody.steps && at < steps);
  const again: MelodyNote[] = [];
  for (let from = melody.steps; from < steps && !waiting.length; from += melody.steps)
    for (const { pinned: _, ...note } of inside)
      if (from + note.at < steps)
        again.push({ ...note, at: from + note.at, length: Math.min(note.length, steps - from - note.at) });
  return { ...melody, steps, notes: [...inside, ...waiting, ...again] };
}

/**
 * Plays it `up` times as fast for every `down`, on the nearest steps. It comes as often as it takes to end on a step. Of
 * two notes that meet on one, the first stays. Null when it would be too long, or nothing would be left of it.
 */
export function speedOfMelody(melody: Melody, up: number, down: number): Melody | null {
  const times = up / gcd(up, melody.steps * down);
  const steps = (melody.steps * down * times) / up;
  if (steps > MOST_MELODY_STEPS || steps < 2) return null;
  const inside = melody.notes.filter(({ at }) => at < melody.steps);
  const notes = Array.from({ length: times }, (_, time) =>
    inside.map((note) => ({
      ...note,
      at: Math.round(((time * melody.steps + note.at) * down) / up),
      length: Math.max(1, Math.round((note.length * down) / up)),
    })),
  )
    .flat()
    .filter(({ at }, i, all) => at < steps && at !== all[i - 1]?.at);
  return {
    ...melody,
    steps,
    notes: notes.map((note, i) => ({ ...note, length: Math.min(note.length, (notes[i + 1]?.at ?? steps) - note.at) })),
  };
}
