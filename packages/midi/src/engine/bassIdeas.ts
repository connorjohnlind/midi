/**
 * Ideas for a bass: rules for what a bass does, each one applied to the line that is there. None is a line of its own.
 * Each changes one thing and leaves the rest, and the knobs still work on what comes out.
 */
import { type BassAround, type BassFigure, type GroundNote, type Lead, bassPlaces } from "./bass.ts";
import { weightOf } from "./melody.ts";
import { STEPS } from "./rhythm.ts";
import { KEYS_ABOVE, mod, nearest, onKeys } from "./scale.ts";

export const BASS_IDEA_GROUPS = ["kick", "room", "ground", "notes", "touch"] as const;
export type BassIdeaGroup = (typeof BASS_IDEA_GROUPS)[number];
export type BassIdea = {
  id: string;
  group: BassIdeaGroup;
  name: string;
  why: string;
  figure: BassFigure;
  ground: GroundNote[];
};
type Made = Pick<BassIdea, "id" | "name" | "why"> & { figure?: Partial<BassFigure>; ground?: GroundNote[] };

const LEAD_ORDER: Exclude<Lead, "none">[] = ["half", "step", "fifth"];
const LEAD_WHY = { half: "a half step", step: "a step of the key", fifth: "its fifth" };
const OCTAVE = 12;
const MOST_NOTES = 8;
/** The shortest a note of the ground can be and still be cut in two. */
const LEAST_TO_SPLIT = 8;

/**
 * Everything to try with a bass. `take` counts the times others were asked for: an idea that can be done in several ways
 * goes to the next one, and one that draws draws again. Some can sound like what is there, so leave those out.
 */
export function bassIdeas(figure: BassFigure, ground: GroundNote[], around: BassAround, take = 0): BassIdea[] {
  const pick = <T>(ways: readonly T[]) => ways[take % ways.length];
  const places = bassPlaces(figure);
  const { low } = figure;
  const seed = figure.seed + take;
  /** Hits on these steps, in place of the ones drawn and of those put in by hand. */
  const on = (steps: number[], part: Partial<BassFigure> = {}): Partial<BassFigure> => {
    const sorted = [...new Set(steps)].sort((a, b) => a - b);
    return { places: sorted, hits: sorted.length, steps: STEPS, even: 0, kick: 0.5, hand: {}, ...part };
  };
  /** The ones that weigh most in a bar. */
  const strongest = (count: number) => [...places].sort((a, b) => weightOf(a) - weightOf(b)).slice(0, count);
  const inBar = places.filter((at) => at < STEPS);
  /** The first beat of every bar left empty. */
  const noOne = (steps: number) =>
    Object.fromEntries(Array.from({ length: Math.ceil(steps / STEPS) }, (_, bar) => [bar * STEPS, null]));

  // With the kick

  const kicks = Array.from({ length: STEPS }, (_, at) => at).filter((at) => around.kickAt?.(at));
  const behind = pick([2, 3, 1]);
  const withKick: Made[] = kicks.length
    ? [
        {
          ...{ id: "between", name: "Between the kicks", why: "Never on a kick, so each has the low end to itself" },
          figure: { kick: 0, seed },
        },
        {
          ...{ id: "together", name: "On the kick", why: "Both land as one sound" },
          figure: { kick: 1, seed, hand: {} },
        },
        {
          id: "behind",
          name: "Right behind it",
          why: `Comes ${behind} ${behind > 1 ? "steps" : "step"} after each kick, like its tail`,
          figure: on(
            kicks.map((at) => mod(at + behind, STEPS)),
            { hand: noOne(STEPS) },
          ),
        },
      ]
    : [];

  // Room and time

  const late = pick([2, 3, 4]);
  const early = pick([12, 14, 10]);
  const every = pick([2, 4, 1]);
  const fill = pick([
    [10, 12, 14],
    [12, 13, 14],
    [11, 14],
  ]);
  const second = inBar.filter((at) => at >= STEPS / 2);
  const room: Made[] = [
    {
      ...{
        id: "late",
        name: "Skip the one",
        why: `The first beat is left to the drums. It comes in ${late} steps later`,
      },
      figure: {
        ...on([late, ...places.filter((at) => at % STEPS > late)]),
        ...{ steps: figure.steps, hand: noOne(figure.steps) },
      },
    },
    {
      ...{ id: "off", name: "Off the beat", why: "Every hit falls between two beats" },
      figure: on(
        pick([
          [2, 6, 10, 14],
          [2, 6, 7, 10, 14, 15],
          [2, 3, 6, 7, 10, 11, 14, 15],
        ]),
        { hand: noOne(STEPS) },
      ),
    },
    {
      ...{ id: "less", name: "Half as much", why: "Only the hits that weigh most are left" },
      figure: { ...on(strongest(Math.ceil(places.length / 2))), steps: figure.steps, kick: figure.kick },
    },
    {
      ...{ id: "fill", name: "Wait, then move", why: "One long note, and a few more just before the bar ends" },
      figure: on([0, ...fill], { hold: 0.9 }),
    },
    {
      ...{ id: "answer", name: "Every other bar answers", why: "The second bar rests first, and only plays its end" },
      figure: {
        ...on([...inBar, STEPS, ...(second.length ? second : fill).map((at) => at + STEPS)]),
        steps: 2 * STEPS,
      },
    },
    {
      ...{ id: "threes", name: "In threes", why: "Groups of three against the four of the drums" },
      figure: on(
        pick([
          [0, 3, 6, 9, 12],
          [0, 3, 6, 8, 11, 14],
          [0, 3, 6, 10, 13],
        ]),
      ),
    },
    {
      ...{
        id: "steady",
        name: "Steady",
        why: `A hit ${every === 1 ? "on every step" : `every ${every} steps`}, so only the notes move`,
      },
      figure: on(Array.from({ length: STEPS / every }, (_, i) => i * every)),
    },
    {
      ...{
        id: "uneven",
        name: "Shorter than the bar",
        why: `Starts over after ${early} steps, so it falls elsewhere each time`,
      },
      figure: { ...on([0, ...inBar.filter((at) => at < early)]), steps: early },
    },
  ];

  // Where it goes, under the chords that are there

  const starts = ground.map((_, i) => ground.slice(0, i).reduce((sum, { length }) => sum + length, 0));
  const tones = starts.map((start) => around.groundAt(start).tones);
  const { scale } = around.groundAt(0);
  const [{ note: first }] = ground;
  const withNotes = (noteAt: (each: GroundNote, i: number) => number) =>
    ground.map((each, i) => ({ ...each, note: onKeys(noteAt(each, i), low) }));
  const where: Made[] = [];
  const hasChords = tones.some(Boolean);
  if (ground.length > 1) {
    where.push({
      ...{ id: "pedal", name: "One note under it all", why: "It stays home while everything over it moves" },
      ground: withNotes(() => first),
    });
    const way = pick([-1, 1]);
    let at = first;
    where.push({
      id: "steps",
      name: way < 0 ? "Small steps down" : "Small steps up",
      why: hasChords
        ? "The nearest note of each chord, so the chords turn over"
        : "Through the key, one note at a time",
      ground: withNotes((_, i) => {
        if (i) at = nextIn(tones[i] ?? scale, at, way, low);
        return at;
      }),
    });
    where.push({
      ...{ id: "halves", name: "Down by half steps", why: "A slow slide down. Some notes leave the key" },
      ground: withNotes((_, i) => first - i),
    });
    const ahead = pick([2, 4, 1]);
    if (ground.every(({ length }) => length > ahead))
      where.push({
        id: "early",
        name: "Move early",
        why: `Each new note comes ${ahead} ${ahead > 1 ? "steps" : "step"} before its time, and home lands on the one`,
        ground: ground.map((each, i) => ({
          ...each,
          length: each.length + (i === 0 ? -ahead : i === ground.length - 1 ? ahead : 0),
        })),
      });
    where.push({
      ...{ id: "half", name: "Move half as often", why: "Each note stays for two, so the chords change over it" },
      ground: ground
        .filter((_, i) => i % 2 === 0)
        .map((each, i) => ({ ...each, length: each.length + (ground[i * 2 + 1]?.length ?? 0) })),
    });
  }
  if (hasChords) {
    const member = pick([
      { at: 1, name: "On the thirds", why: "Lighter, and each chord wants to go on" },
      { at: 2, name: "On the fifths", why: "Each chord floats" },
      { at: 3, name: "On the sevenths", why: "Each chord pulls down" },
    ]);
    where.push({
      ...{ id: "member", name: member.name, why: `${member.why}. The first one stays home` },
      ground: withNotes(({ note }, i) => {
        const tone = i ? tones[i]?.[member.at] : undefined;
        return tone === undefined ? note : nearest([tone], note);
      }),
    });
  }
  if (ground.length * 2 <= MOST_NOTES && ground.every(({ length }) => length >= LEAST_TO_SPLIT))
    where.push({
      ...{ id: "twice", name: "Move twice as often", why: "Goes to another note of the chord half way" },
      ground: ground.flatMap(({ note, length }, i) => {
        const inside = (tones[i] ?? [note + 7])
          .map((tone) => mod(tone, OCTAVE))
          .filter((tone) => tone !== mod(note, OCTAVE));
        const other = inside.length ? onKeys(nearest([pick(inside)], note), low) : note;
        const half = Math.floor(length / 2);
        return [
          { note, length: length - half },
          { note: other, length: half },
        ];
      }),
    });

  // What it plays around that, and how it is played

  const lead = pick(LEAD_ORDER.filter((each) => each !== figure.lead));
  const notes: Made[] = [
    {
      ...{ id: "only", name: "Only its note", why: "Nothing but the note it rests on, so the harmony is clear" },
      figure: { around: 0, jumps: 0, hand: {} },
    },
    {
      ...{ id: "octaves", name: "Octaves", why: "The same note low and high: it moves, and the harmony doesn’t" },
      figure: { around: 0, jumps: pick([0.5, 0.35, 0.7]), seed, hand: {} },
    },
    {
      ...{ id: "around", name: "Further around", why: "More notes of the chord, and then of the key" },
      figure: { around: Math.min(1, figure.around + 0.35), seed },
    },
    {
      ...{
        id: "lead",
        name: "Point at the next",
        why: `The last note before each move is ${LEAD_WHY[lead]} away from it`,
      },
      figure: { lead },
    },
  ];
  const loud = pick([1, 2, 5]);
  const touch: Made[] = [
    {
      ...{ id: "long", name: "Long and low", why: "Two notes at most in a bar, held. More to feel than to follow" },
      figure: { ...on(strongest(2).filter((at) => at < STEPS)), around: 0, jumps: 0, hold: 1, slide: 0 },
    },
    {
      ...{ id: "short", name: "Short", why: "Leaves the air after each hit, so the rhythm is clearer" },
      figure: { hold: 0, slide: 0 },
    },
    {
      ...{
        id: "slides",
        name: "Slide through",
        why: "Most notes glide into the next. Set the sound to mono and legato",
      },
      figure: { slide: 0.8, hold: Math.max(0.7, figure.hold), seed },
    },
    {
      ...{
        id: "loud",
        name: "Lean on a few",
        why: `${loud} loud ${loud > 1 ? "steps" : "step"} in a bar, and the rest stay back`,
      },
      figure: { accents: loud },
    },
  ];
  const all: Record<BassIdeaGroup, Made[]> = { kick: withKick, room, ground: where, notes, touch };
  return BASS_IDEA_GROUPS.flatMap((group) =>
    all[group].map(({ figure: part, ground: other, ...idea }) => ({
      ...idea,
      group,
      figure: { ...figure, ...part },
      ground: other ?? ground,
    })),
  );
}

/** The nearest other key with one of these pitch classes, the one in the way it goes when two are about as near. */
function nextIn(pitchClasses: number[], from: number, way: number, low: number): number {
  const cost = (note: number) => Math.abs(note - from) + (Math.sign(note - from) === way ? 0 : 1.5);
  const keys = Array.from({ length: KEYS_ABOVE + 1 }, (_, i) => low + i);
  const open = keys.filter((note) => note !== from && pitchClasses.includes(mod(note, OCTAVE)));
  return open.sort((a, b) => cost(a) - cost(b))[0] ?? from;
}
