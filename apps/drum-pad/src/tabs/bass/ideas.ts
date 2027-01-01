import { type BassIdea, bassIdeas, type BassSound, STEPS } from "@connorjohnlind/midi";
import { aroundOf, groundNow, type Line, soundsIn } from "./bass.ts";

const LONGEST = 8;

/** An idea as it would sound here, with the bars its drawing shows. */
export type HeardIdea = BassIdea & { follows: boolean; bars: number; sounds: BassSound[] };

const barsOf = (line: Line, count: number) => Array.from({ length: count }, (_, bar) => soundsIn(bar, line)).flat();
/** What makes two sounds the same to hear. */
export const keyOf = ({ step, note, length, accent, slides }: BassSound) => [step, note, length, accent, slides].join();

/** Every idea for a bass that would change what is heard, and that no other one sounds like. */
export function ideasFor(line: Line, take: number): HeardIdea[] {
  const ground = groundNow(line);
  const total = ground.reduce((sum, { length }) => sum + length, 0);
  const wide = Math.min(LONGEST, Math.max(2, Math.ceil(total / STEPS)));
  const sameAs = (sounds: BassSound[]) => sounds.map(keyOf).join(" ");
  const known = new Set([sameAs(barsOf(line, wide))]);
  return bassIdeas(line.figure, ground, aroundOf(line), take).flatMap((idea) => {
    // Only one that moves the ground stops it from following the chords.
    const follows = line.follows && idea.ground === ground;
    const all = barsOf({ ...idea, follows }, wide);
    const sound = sameAs(all);
    if (known.has(sound)) return [];
    known.add(sound);
    const bars = idea.group === "ground" ? wide : idea.figure.steps === STEPS ? 1 : 2;
    return [{ ...idea, follows, bars, sounds: all.filter(({ step }) => step < bars * STEPS) }];
  });
}
