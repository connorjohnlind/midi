/** Moving along a scale and staying on a small keyboard. */
const OCTAVE = 12;
/** The keys above the lowest one of a 25-key keyboard. */
export const KEYS_ABOVE = 24;

export const mod = (value: number, size: number) => ((value % size) + size) % size;

/** Moves a note up or down by steps of a scale. */
export function moveBy(note: number, degrees: number, scale: number[]): number {
  for (let left = Math.abs(degrees); left > 0;) {
    note += Math.sign(degrees);
    if (scale.includes(mod(note, OCTAVE))) left--;
  }
  return note;
}

/** Moves a note by octaves until it is on the 25 keys. */
export function onKeys(note: number, low: number): number {
  while (note < low) note += OCTAVE;
  while (note > low + KEYS_ABOVE) note -= OCTAVE;
  return note;
}

/** The closest note of some pitch classes, the lower one of two. */
export function nearest(pitchClasses: number[], note: number): number {
  for (let by = 0; by < OCTAVE; by++) {
    if (pitchClasses.includes(mod(note - by, OCTAVE))) return note - by;
    if (pitchClasses.includes(mod(note + by, OCTAVE))) return note + by;
  }
  return note;
}

/** How many scale steps lead from one note to another, below 0 when it is lower. */
export function stepsBetween(from: number, to: number, scale: number[]): number {
  const way = Math.sign(to - from);
  let count = 0;
  for (let note = from; note !== to;) {
    note += way;
    if (note === to || scale.includes(mod(note, OCTAVE))) count += way;
  }
  return count;
}

/** The place in a scale of the note nearest to this one. */
export const degreeIn = (scale: number[], note: number): number => scale.indexOf(mod(nearest(scale, note), OCTAVE));

/** A half step above a note of the chord, which is the one clash that always rubs. */
export const rubs = (pitchClass: number, tones: number[]) =>
  !tones.includes(pitchClass) && tones.some((tone) => mod(pitchClass - tone, OCTAVE) === 1);

export const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
