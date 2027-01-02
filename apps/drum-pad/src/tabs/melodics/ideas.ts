import {
  deepList,
  type Family,
  type Line,
  type LineId,
  MELODY_LANES,
  type Melody,
  melodyIdeas,
  type MelodyLane,
  type MelodyOver,
  scaleOf,
  sourceOf,
  TOGETHER_LANES,
  type Together,
  togetherIdeas,
  type TogetherLane,
  withHits,
  withSeed,
} from "@connorjohnlind/midi";
import { harmony } from "../../services.ts";
import { chords } from "../chords/chords.ts";
import { rhythmsNow } from "../drums/rhythms.ts";
import { melodics } from "./melodics.ts";

/** What an idea can change: something about the open line, or how several go together. */
export type IdeaLane = MelodyLane | TogetherLane;
const isTogether = (lane: IdeaLane): lane is TogetherLane => (TOGETHER_LANES as readonly string[]).includes(lane);

/** How many bars two ways of playing are compared over. */
const COMPARED = 8;
/** Everything some lines play, muted or not. */
const soundOf = (lines: Line[], ids: LineId[]) =>
  ids
    .map((id) =>
      Array.from({ length: COMPARED }, (_, bar) =>
        melodics
          .barOf(id, bar, lines)
          .map(({ step, note, length, velocity }) => [step, note, length, velocity].join())
          .join(" "),
      ).join("|"),
    )
    .join("\n");

/** Rules for one melody, done to each of the chosen lines. */
const onEach = (families: Family<Melody>[], ids: LineId[]): Family<Line[]>[] =>
  families.map((family) =>
    family.map(({ make, ...rule }) => ({
      ...rule,
      make(lines) {
        const made = lines.map((line, id) => {
          const melody = ids.includes(id) ? make(line.melody) : null;
          return melody ? { ...line, melody } : line;
        });
        return made.some((line, id) => line !== lines[id]) ? made : null;
      },
    })),
  );
/** Rules for several melodies, done to these lines. They all play then. */
const onAll = (families: Family<Together>[], ids: LineId[]): Family<Line[]>[] =>
  families.map((family) =>
    family.map(({ make, ...rule }) => ({
      ...rule,
      make(lines) {
        const made = make({ melodies: ids.map((id) => lines[id].melody) });
        if (!made) return null;
        return lines.map((line, id) =>
          ids.includes(id) ? { ...line, muted: false, melody: made.melodies[ids.indexOf(id)] } : line,
        );
      },
    })),
  );

const FIRST_HITS = 5;
/** A melody drawn again with the settings it has. One without notes gets a few. */
export const drawn = (melody: Melody, seed: number) =>
  withSeed(melody.notes.length ? melody : withHits(melody, FIRST_HITS), seed, harmony.chordAt(0));

/** The lines that go with one: every other one that plays, or the next one while none does. */
const othersOf = (lines: Line[], id: LineId) => {
  const playing = lines.flatMap(({ muted, melody }, i) => (i === id || muted || !melody.notes.length ? [] : [i]));
  return playing.length ? playing : [(id + 1) % lines.length];
};

/** What can come of the lines in one lane, for the open line or for all the chosen ones. An empty one starts from a drawn tune. */
export function ideasFor(lane: IdeaLane, now: Line[], id: LineId, chosen: LineId[]) {
  const key = harmony.key.get();
  const over: MelodyOver = {
    ...{ chordAt: harmony.chordAt, home: key.root, key: scaleOf(key), rhythms: rhythmsNow() },
    round: chords.get().loop.reduce((sum, { length }) => sum + length, 0),
  };
  const ids = isTogether(lane) ? [id, ...othersOf(now, id)] : chosen;
  const lines = now.map((line, each) =>
    ids.includes(each) && !line.melody.notes.length
      ? { ...line, melody: drawn(line.melody, sourceOf(line.melody).seed) }
      : line,
  );
  const families = (each: IdeaLane) =>
    isTogether(each) ? onAll(togetherIdeas(each, over), ids) : onEach(melodyIdeas(each, over), ids);
  const others = [...(isTogether(lane) ? TOGETHER_LANES : []), ...MELODY_LANES].filter((each) => each !== lane);
  return deepList(lines, families(lane), (made) => soundOf(made, ids) || null, others.flatMap(families));
}
