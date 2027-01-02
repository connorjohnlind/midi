/**
 * What can be done to the tracks of a beat, a lane for each thing that can change: where its hits are, its rhythm, how
 * loud they are, what is inside a hit, how it goes on over a few bars, and how it listens to the other tracks. Every rule
 * works on the hits that are there.
 */
import { evenly, groupings, NUMBER_RHYTHMS, startsOf } from "./counting.ts";
import type { Family } from "./deep.ts";
import { ACCENT, GHOST, HIT, strengthOf } from "./drums.ts";
import { type Figure, LONGEST_LINE, type Mark, type Marks, type Roll } from "./livingBeat.ts";
import { euclid, mix, STEPS } from "./rhythm.ts";
import { gcd, mod } from "./scale.ts";

export const DRUM_LANES = ["place", "rhythm", "loud", "detail", "form", "others"] as const;
export type DrumLane = (typeof DRUM_LANES)[number];

/** One hit with everything about it. */
export type Stroke = Mark & { velocity: number };
export type Loop = (Stroke | null)[];
export type DrumLoops = {
  loops: Loop[];
  /** What each track is called in the name of an idea. */
  names: string[];
  /** The tracks that change. */
  open: number[];
};
export const loopsOf = (figure: Figure, marks: Marks): Loop[] =>
  figure.map((line, i) => line.map((velocity, step) => (velocity ? { ...marks[i]?.[step], velocity } : null)));
const periodOf = (strokes: string[]) => {
  const size = Array.from({ length: strokes.length }, (_, i) => i + 1).find(
    (by) => strokes.length % by === 0 && strokes.every((stroke, at) => stroke === strokes[at % by]),
  );
  return strokes.slice(0, size);
};
/** For each loop, the same text as for any other that sounds like it. */
export function soundsOfLoops(loops: Loop[]): string[] {
  const textOf = (stroke: Stroke | null) => {
    if (!stroke) return "";
    const { velocity, late = 0, roll, turn } = stroke;
    return [velocity, late.toFixed(2), roll && Object.values(roll).join(" "), turn && `${turn.on}/${turn.of}`].join();
  };
  return loops.map((loop) => periodOf(loop.map(textOf)).join("|"));
}
/** The same for all of them together, or null when there is nothing to hear. */
export const soundOfLoops = ({ loops, open }: DrumLoops): string | null =>
  open.some((line) => loops[line].some(Boolean)) ? soundsOfLoops(loops).join("\n") : null;
/** Loops as a beat holds them. */
export const figureOf = (loops: Loop[]): { figure: Figure; marks: Marks } => ({
  figure: loops.map((loop) => loop.map((stroke) => stroke?.velocity ?? 0)),
  marks: loops.map((loop) =>
    Object.fromEntries(
      loop.flatMap((stroke, step) => {
        if (!stroke) return [];
        const { velocity: _, ...mark } = stroke;
        return Object.values(mark).some(Boolean) ? [[step, mark]] : [];
      }),
    ),
  ),
});

const MOST_WAYS = 40;
type Change = (loop: Loop, all: DrumLoops, line: number) => Loop | null;
type Way = { name: string; make: Change };
/** Ways that change every open track by itself. One that would fall silent stays as it is. */
const family = (id: string, why: string, ways: Way[]): Family<DrumLoops> =>
  evenly(ways, MOST_WAYS).map(({ name, make }) => ({
    ...{ id: `${id} ${name}`, name, why },
    make(all) {
      const loops = all.loops.map((loop, line) => {
        if (!all.open.includes(line) || !loop.some(Boolean)) return loop;
        const made = make(loop, all, line);
        return made?.some(Boolean) && made.length <= LONGEST_LINE ? made : loop;
      });
      return loops.every((loop, i) => loop === all.loops[i]) ? null : { ...all, loops };
    },
  }));

const counted = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const ordinal = (at: number) => `${at}${["th", "st", "nd", "rd"][at] ?? "th"}`;
const hitsOf = (loop: Loop) => loop.flatMap((stroke, at) => (stroke ? [{ at, stroke }] : []));
const turned = (loop: Loop, by: number): Loop => loop.map((_, at) => loop[mod(at - by, loop.length)]);
/** As many strokes as there are places, the loop's own in order. */
const onPlaces = (loop: Loop, places: number[], size = loop.length): Loop => {
  const own = hitsOf(loop);
  const made = Array<Stroke | null>(size).fill(null);
  places.forEach((at, i) => {
    if (own.length && at < size) made[at] = own[i % own.length].stroke;
  });
  return made;
};
/** Steps chosen out of a loop by a count of its hits. */
const mapHits = (loop: Loop, make: (stroke: Stroke, i: number, count: number, at: number) => Stroke | null): Loop => {
  let i = 0;
  const count = hitsOf(loop).length;
  return loop.map((stroke, at) => stroke && make(stroke, i++, count, at));
};
const repeated = (loop: Loop, times: number, make: (loop: Loop, time: number) => Loop): Loop | null =>
  loop.length * times > LONGEST_LINE ? null : Array.from({ length: times }, (_, time) => make(loop, time)).flat();

/** The turn of some places that is nearest to the hits a loop has, so that it stays where it was. */
function nearOwn(loop: Loop, places: number[], size = loop.length): number[] {
  const at = (by: number) => places.map((place) => mod(place + by, size));
  const shared = (by: number) => at(by).reduce((sum, place) => sum + (loop[place % loop.length]?.velocity ?? 0), 0);
  // A turn that starts on the first step wins over one that doesn't.
  const ways = Array.from({ length: size }, (_, by) => ({ by, score: shared(by) + (at(by).includes(0) ? 20 : 0) }));
  return at(ways.reduce((best, next) => (next.score > best.score ? next : best)).by).sort((a, b) => a - b);
}

// Place: the same hits somewhere else

const QUARTERS = Array.from({ length: 256 }, (_, i) => [i >> 6, (i >> 4) & 3, (i >> 2) & 3, i & 3])
  .filter((order) => order.some((part, i) => part !== i))
  .map((order) => ({ order, moved: order.filter((part, i) => part !== i).length, same: 4 - new Set(order).size }))
  .sort((a, b) => a.moved + 0.6 * a.same - b.moved - 0.6 * b.same);
const PLACE = [
  family(
    "turn",
    "the same rhythm, and the bar starts somewhere else in it",
    [2, 1, -1, 4, 3, -2, 8, 6, -3, 5, 7].map((by) => ({
      name: `${counted(Math.abs(by), "step")} ${by > 0 ? "later" : "sooner"}`,
      make: (loop) => turned(loop, by),
    })),
  ),
  family(
    "one hit",
    "only one hit moves by a step",
    [1, 2, 3, 4, 5, 6].flatMap((which) =>
      [1, -1].map((by) => ({
        name: `${ordinal(which + 1)} hit ${by > 0 ? "later" : "sooner"}`,
        make: (loop: Loop) => {
          const hit = hitsOf(loop)[which];
          if (!hit || loop[mod(hit.at + by, loop.length)]) return null;
          return loop.with(hit.at, null).with(mod(hit.at + by, loop.length), hit.stroke);
        },
      })),
    ),
  ),
  family("backwards", "the same gaps from the end to the start", [
    { name: "Backwards", make: (loop) => loop.map((_, at) => loop[mod(-at, loop.length)]) },
    { name: "Backwards, from the last step", make: (loop) => [...loop].reverse() },
    {
      name: "There and back",
      make: (loop) => {
        const half = loop.slice(0, Math.ceil(loop.length / 2));
        return [...half, ...[...half].reverse()].slice(0, loop.length);
      },
    },
  ]),
  family(
    "quarters",
    "cuts it in four and puts the parts in another order, some twice",
    QUARTERS.map(({ order }) => ({
      name: `Quarters ${order.map((part) => part + 1).join(" ")}`,
      make(loop) {
        const size = loop.length / 4;
        return size % 1 ? null : order.flatMap((part) => loop.slice(part * size, (part + 1) * size));
      },
    })),
  ),
  family("gaps", "hits where it rested, and rests where it hit", [
    {
      name: "Swap hits and rests",
      make: (loop) =>
        loop.map((stroke, at) => (stroke ? null : { velocity: Math.round(mix(60, HIT, strengthOf(at))) })),
    },
    {
      name: "Rests become ghosts",
      make: (loop) => loop.map((stroke) => stroke ?? { velocity: GHOST }),
    },
    {
      name: "Hits half way through each gap",
      make(loop) {
        const own = hitsOf(loop);
        const made = [...loop];
        own.forEach(({ at }, i) => {
          const next = own[i + 1]?.at ?? own[0].at + loop.length;
          if (next - at > 2) made[Math.floor((at + next) / 2) % loop.length] = { velocity: 80 };
        });
        return made;
      },
    },
  ]),
  family(
    "fewer",
    "leaves hits out",
    [2, 3, 4, 5].flatMap((every) => [
      {
        name: `Without every ${ordinal(every)}`,
        make: (loop: Loop) => mapHits(loop, (stroke, i) => (i % every === every - 1 ? null : stroke)),
      },
      {
        name: `Only every ${ordinal(every)}`,
        make: (loop: Loop) => mapHits(loop, (stroke, i) => (i % every ? null : stroke)),
      },
    ]),
  ),
  family(
    "more",
    "adds hits on the steps that weigh most, or least",
    [1, 2, 3, 4].flatMap((count) =>
      (["strong", "weak"] as const).map((side) => ({
        name: `${counted(count, "more hit")}, ${side}`,
        make(loop: Loop) {
          const weight = (at: number) => strengthOf(at) * (side === "strong" ? 1 : -1) + (at % 7) * 0.01;
          const open = loop.flatMap((stroke, at) => (stroke ? [] : [at])).sort((a, b) => weight(b) - weight(a));
          return open.slice(0, count).reduce((made: Loop, at) => made.with(at, { velocity: HIT }), loop);
        },
      })),
    ),
  ),
  family(
    "side",
    "keeps the hits of one kind of step",
    (
      [
        ["Only on the beats", (at: number) => at % 4 === 0],
        ["Only between the beats", (at: number) => at % 4 !== 0],
        ["Only the first half", (at: number) => at % STEPS < 8],
        ["Only the second half", (at: number) => at % STEPS >= 8],
        ["Nothing on the one", (at: number) => at % STEPS !== 0],
      ] as const
    ).map(([name, has]) => ({ name, make: (loop) => loop.map((stroke, at) => (has(at) ? stroke : null)) })),
  ),
];

// Rhythm: other steps, or another length

/** The same loop at another speed, as often as it takes to end on a step. What falls between two steps plays late. */
function atSpeed(loop: Loop, up: number, down: number): Loop | null {
  const times = up / gcd(up, loop.length * down);
  const size = (loop.length * down * times) / up;
  if (size > LONGEST_LINE || size < 1) return null;
  const made = Array<Stroke | null>(size).fill(null);
  for (let time = 0; time < times; time++)
    for (const { at, stroke } of hitsOf(loop)) {
      const to = ((time * loop.length + at) * down) / up;
      const step = Math.floor(to + 1e-6);
      const late = Math.max(0, to - step);
      if (step < size) made[step] ??= { ...stroke, late: late > 0.01 ? late : (stroke.late ?? 0) };
    }
  return made;
}
/** So many hits over so many steps, exactly as far apart as each other. */
const pulseOver = (loop: Loop, hits: number, steps: number): Loop | null => {
  const size = Math.max(loop.length, steps);
  if (size % steps) return null;
  const own = hitsOf(loop);
  const made = Array<Stroke | null>(size).fill(null);
  for (let i = 0; i < (hits * size) / steps; i++) {
    const to = (i * steps) / hits;
    const step = Math.floor(to + 1e-6);
    made[step] = { ...own[i % own.length].stroke, roll: undefined, late: to - step > 0.01 ? to - step : 0 };
  }
  return made;
};
const RHYTHM = [
  family(
    "spread",
    "so many hits, as evenly as they come (a Euclidean rhythm)",
    [5, 3, 7, 4, 9, 6, 11, 2, 13, 10, 8, 12].map((count) => ({
      name: `${count} spread out`,
      make: (loop) =>
        count > loop.length
          ? null
          : onPlaces(
              loop,
              nearOwn(
                loop,
                euclid(count, loop.length).flatMap((isHit, at) => (isHit ? [at] : [])),
              ),
            ),
    })),
  ),
  family(
    "groups",
    "groups of uneven size that fill the bar",
    [[3, 3, 4, 2, 4], [3, 3, 2, 3, 3, 2], [3, 4, 3, 2, 4], [4, 3, 3, 4, 2], ...groupings()].map((sizes) => ({
      name: sizes.join(" "),
      make: (loop) => onPlaces(loop, startsOf(sizes), STEPS),
    })),
  ),
  family(
    "length",
    "starts over at a length of its own and drifts against the others",
    [12, 14, 15, 10, 11, 7, 13, 9, 6, 5, 20, 24, 3, 18, 28, 40].map((steps) => ({
      name: `Over after ${steps}`,
      make(loop) {
        if (steps === loop.length) return null;
        // It starts where its first hit is when that would be cut off.
        const first = hitsOf(loop)[0].at;
        const own = first < steps ? loop : turned(loop, -first);
        return Array.from({ length: steps }, (_, at) => own[at % own.length]);
      },
    })),
  ),
  family(
    "speed",
    "the same figure at another speed against the others",
    (
      [
        [1, 2],
        [2, 1],
        [3, 2],
        [3, 4],
        [2, 3],
        [4, 3],
        [5, 4],
        [4, 5],
        [1, 4],
        [3, 1],
        [7, 4],
      ] as const
    ).map(([up, down]) => ({
      name: `Speed × ${down === 1 ? up : `${up}/${down}`}`,
      make: (loop) => atSpeed(loop, up, down),
    })),
  ),
  family(
    "pulse",
    "a pulse that divides the bar into a number that it doesn’t have, exactly",
    (
      [
        [3, 16],
        [3, 8],
        [5, 16],
        [7, 16],
        [6, 16],
        [5, 8],
        [9, 16],
        [7, 8],
        [11, 16],
        [5, 32],
        [7, 32],
        [13, 16],
      ] as const
    ).map(([hits, steps]) => ({
      name: `${hits} in ${steps === 8 ? "half a bar" : steps === 32 ? "two bars" : "a bar"}`,
      make: (loop) => pulseOver(loop, hits, steps),
    })),
  ),
  family(
    "numbers",
    "a rule of numbers chooses the steps",
    NUMBER_RHYTHMS.map(({ name, has }) => ({
      name,
      make: (loop) => onPlaces(loop, Array.from({ length: 32 }, (_, at) => at).filter(has), 32),
    })),
  ),
  family(
    "every",
    "the same distance all the time, across the bar",
    [4, 2, 3, 6, 5, 7, 8, 1, 9, 11].map((every) => ({
      name: every === 1 ? "Every step" : `Every ${every} steps`,
      make: (loop) => onPlaces(loop, [0], every),
    })),
  ),
];

// Loud: the same steps with other accents

const velocityOf = (share: number) => Math.round(mix(GHOST, ACCENT, Math.max(0, Math.min(1, share))));
const loudBy = (share: (i: number, count: number, at: number, size: number, own: number) => number) => (loop: Loop) =>
  mapHits(loop, (stroke, i, count, at) => ({
    ...stroke,
    velocity: velocityOf(share(i, count, at, loop.length, stroke.velocity / 127)),
  }));
const LOUD = [
  family(
    "every",
    "the loud hits come at a distance of their own",
    [3, 2, 4, 5, 7].flatMap((every) =>
      [0, 1].map((from) => ({
        name: `Loud every ${ordinal(every)}${from ? ", from the 2nd" : ""}`,
        make: loudBy((i) => (i % every === from ? 1 : 0.4)),
      })),
    ),
  ),
  family(
    "steps",
    "the loud steps turn over the bar, whatever is hit on them",
    [3, 5, 6, 7, 9, 11].map((every) => ({
      name: `Loud every ${every} steps`,
      make: (loop) => {
        const size = Math.min(LONGEST_LINE, (loop.length * every) / gcd(loop.length, every));
        const long = Array.from({ length: size }, (_, at) => loop[at % loop.length]);
        return loudBy((_, _count, at) => (at % every ? 0.4 : 1))(long);
      },
    })),
  ),
  family("lines", "a shape of loudness over the whole loop", [
    { name: "Louder to the end", make: loudBy((_, _c, at, size) => at / size) },
    { name: "Softer to the end", make: loudBy((_, _c, at, size) => 1 - at / size) },
    { name: "One wave", make: loudBy((_, _c, at, size) => 0.5 - 0.5 * Math.cos((2 * Math.PI * at) / size)) },
    { name: "Two waves", make: loudBy((_, _c, at, size) => 0.5 + 0.5 * Math.cos((4 * Math.PI * at) / size)) },
    { name: "Three waves", make: loudBy((_, _c, at, size) => 0.5 + 0.5 * Math.cos((6 * Math.PI * at) / size)) },
    { name: "Five waves", make: loudBy((_, _c, at, size) => 0.5 + 0.5 * Math.cos((10 * Math.PI * at) / size)) },
  ]),
  family("weight", "loud where the bar is strong, or where it is weak", [
    { name: "Strong steps loud", make: loudBy((_, _c, at) => 0.2 + 0.8 * strengthOf(at)) },
    { name: "Weak steps loud", make: loudBy((_, _c, at) => 1 - 0.7 * strengthOf(at)) },
    { name: "Loud and soft swapped", make: loudBy((_, _c, _at, _s, own) => 1.25 - own) },
  ]),
  family("level", "the same loudness for all of it", [
    { name: "All the same", make: loudBy(() => 0.67) },
    { name: "All ghosts", make: loudBy(() => 0) },
    { name: "All loud", make: loudBy(() => 1) },
  ]),
  family(
    "one",
    "one hit stands out",
    [0, 1, 2, 3, 4, 5].map((which) => ({
      name: `Only the ${ordinal(which + 1)} loud`,
      make: loudBy((i) => (i === which ? 1 : 0.25)),
    })),
  ),
  family(
    "ghosts",
    "soft hits beside the ones that are there",
    (
      [
        ["Ghost before each", [-1]],
        ["Ghost after each", [1]],
        ["Ghosts on both sides", [-1, 1]],
        ["Ghost two before", [-2]],
        ["Ghost three after", [3]],
        ["Two ghosts before", [-2, -1]],
      ] as const
    ).map(([name, places]) => ({
      name,
      make(loop) {
        const made = [...loop];
        for (const { at } of hitsOf(loop))
          for (const by of places) made[mod(at + by, loop.length)] ??= { velocity: GHOST };
        return made;
      },
    })),
  ),
];

// Detail: what is inside a hit, and between two steps

const TARGETS: { name: string; has: (i: number, count: number) => boolean }[] = [
  { name: "the last hit", has: (i, count) => i === count - 1 },
  { name: "every 2nd", has: (i) => i % 2 === 1 },
  { name: "every 3rd", has: (i) => i % 3 === 2 },
  { name: "the first hit", has: (i) => i === 0 },
  { name: "every 4th", has: (i) => i % 4 === 3 },
  { name: "every hit", has: () => true },
];
const ROLLS: { name: string; why: string; roll: Roll }[] = [
  { name: "Double", why: "two hits in the time of one", roll: { hits: 2, steps: 1, curve: 1 } },
  { name: "Flam", why: "a soft hit right before the loud one", roll: { hits: 2, steps: 0.25, curve: 1, swells: true } },
  {
    name: "Drag",
    why: "two soft hits that lead into the loud one",
    roll: { hits: 3, steps: 0.75, curve: 1, swells: true },
  },
  { name: "Triplet", why: "three hits in the time of two", roll: { hits: 3, steps: 2, curve: 1 } },
  { name: "Roll", why: "four quick hits that get softer", roll: { hits: 4, steps: 2, curve: 1 } },
  { name: "Rising roll", why: "six quick hits that get louder", roll: { hits: 6, steps: 2, curve: 1, swells: true } },
  { name: "Five in four", why: "five hits over four steps", roll: { hits: 5, steps: 4, curve: 1 } },
  { name: "Seven in four", why: "seven hits over four steps", roll: { hits: 7, steps: 4, curve: 1 } },
  { name: "Bouncing", why: "a ball that bounces faster and faster", roll: { hits: 7, steps: 4, curve: 0.55 } },
  { name: "Slowing down", why: "a roll that runs out of speed", roll: { hits: 6, steps: 4, curve: 1.7 } },
  { name: "Buzz", why: "so fast that it starts to have a pitch", roll: { hits: 8, steps: 1, curve: 1 } },
];
/** Where the four steps of a beat fall when it is divided by another number, in steps. */
const GRIDS: { name: string; why: string; at: (number | null)[] }[] = [
  { name: "In threes", why: "the steps of each beat fall on triplets", at: [0, 4 / 3, 8 / 3, null] },
  { name: "In fives", why: "the steps of each beat fall on fifths of it", at: [0, 1.6, 2.4, 3.2] },
  { name: "In sevens", why: "the steps of each beat fall on sevenths of it", at: [0, 8 / 7, 16 / 7, 24 / 7] },
  { name: "Late second", why: "the second step of each beat drags", at: [0, 1.35, 2, 3.35] },
  { name: "Everything a bit late", why: "behind the others by the same amount", at: [0.22, 1.22, 2.22, 3.22] },
  { name: "Late to the end", why: "each beat slows down", at: [0, 1.15, 2.35, 3.6] },
  { name: "Only the beats late", why: "off the beat is on time, and the beat itself drags", at: [0.3, 1, 2.1, 3] },
];
const DETAIL = [
  ...ROLLS.map(({ name, why, roll }) =>
    family(
      `roll ${name}`,
      why,
      TARGETS.map((target) => ({
        name: `${name}, ${target.name}`,
        make: (loop) => mapHits(loop, (stroke, i, count) => (target.has(i, count) ? { ...stroke, roll } : stroke)),
      })),
    ),
  ),
  ...GRIDS.map(({ name, why, at: grid }) =>
    family(`grid ${name}`, why, [
      {
        name,
        make: (loop) => {
          const made = Array<Stroke | null>(loop.length).fill(null);
          for (const { at, stroke } of hitsOf(loop)) {
            const to = grid[at % 4];
            if (to === null) continue;
            const place = at - (at % 4) + Math.floor(to + 1e-6);
            made[place % loop.length] = { ...stroke, late: to % 1 };
          }
          return made;
        },
      },
    ]),
  ),
  family(
    "drift",
    "each hit is a little later than the one before, until it starts over",
    [0.05, 0.1, 0.16].map((by, i) => ({
      name: ["Drag a little", "Drag", "Drag a lot"][i],
      make: (loop) => mapHits(loop, (stroke, at) => ({ ...stroke, late: Math.min(0.9, at * by) })),
    })),
  ),
  family("plain", "no rolls, and every hit on its step", [
    { name: "Plain hits", make: (loop) => mapHits(loop, ({ velocity, turn }) => ({ velocity, turn })) },
  ]),
];

// Form: how it goes on over a few bars

const FILLS = [
  [14, 15],
  [12, 14, 15],
  [12, 13, 14, 15],
  [11, 13, 14],
  [8, 11, 13, 14, 15],
  [10, 11, 13, 14],
];
const FORM = [
  ...(
    [
      ["The last hit", (i: number, count: number) => i === count - 1],
      ["Every 2nd hit", (i: number) => i % 2 === 1],
      ["The soft hits", (_: number, _c: number, stroke: Stroke) => stroke.velocity < 75],
      ["The second half", (i: number, count: number) => i >= count / 2],
      ["All but the first", (i: number) => i > 0],
    ] as const
  ).map(([what, has]) =>
    family(
      `turns ${what}`,
      "some hits wait for their time around, as the conditions of a Digitakt do",
      [2, 3, 4, 5, 8].map((of) => ({
        name: `${what}, one time in ${of}`,
        make: (loop) =>
          mapHits(loop, (stroke, i, count) =>
            has(i, count, stroke) ? { ...stroke, turn: { on: of - 1, of } } : stroke,
          ),
      })),
    ),
  ),
  family(
    "each its turn",
    "the hits take turns, so each time around has others",
    [2, 3, 4, 5].map((of) => ({
      name: `Hits take turns in ${of}`,
      make: (loop) => mapHits(loop, (stroke, i) => (i ? { ...stroke, turn: { on: i % of, of } } : stroke)),
    })),
  ),
  family(
    "fill",
    "the last bar of four ends full",
    FILLS.flatMap((fill) =>
      [4, 2].map((bars) => ({
        name: `Fill ${fill[0] + 1} to ${fill.at(-1)! + 1}, bar ${bars}`,
        make: (loop: Loop) =>
          repeated(loop, bars, (own, time) =>
            time < bars - 1
              ? own
              : own.map((stroke, at) =>
                  fill.includes(at - own.length + STEPS)
                    ? { velocity: Math.round(mix(75, 118, at / own.length)) }
                    : stroke,
                ),
          ),
      })),
    ),
  ),
  family("rests", "silence says that something ends", [
    {
      name: "The fourth bar stops",
      make: (loop) =>
        repeated(loop, 4, (own, time) => (time < 3 ? own : own.map((each, at) => (at < own.length / 2 ? each : null)))),
    },
    {
      name: "Every other bar rests",
      make: (loop) => repeated(loop, 2, (own, time) => (time ? own.map(() => null) : own)),
    },
    {
      name: "Comes in on the fourth bar",
      make: (loop) => repeated(loop, 4, (own, time) => (time < 3 ? own.map(() => null) : own)),
    },
    {
      name: "Half a bar each",
      make: (loop) =>
        repeated(loop, 2, (own, time) => own.map((each, at) => (at < own.length / 2 === !time ? each : null))),
    },
  ]),
  family("building", "one hit more each time, until all of it is there", [
    {
      name: "Build up",
      make: (loop) =>
        repeated(loop, 4, (own, time) =>
          mapHits(own, (stroke, i, count) => (i < Math.ceil(((time + 1) * count) / 4) ? stroke : null)),
        ),
    },
    {
      name: "Fall apart",
      make: (loop) =>
        repeated(loop, 4, (own, time) =>
          mapHits(own, (stroke, i, count) => (i < Math.ceil(((4 - time) * count) / 4) ? stroke : null)),
        ),
    },
    {
      name: "Build from the strong ones",
      make: (loop) =>
        repeated(loop, 4, (own, time) =>
          mapHits(own, (stroke, _, _c, at) => (strengthOf(at) >= [0.9, 0.6, 0.3, 0][time] ? stroke : null)),
        ),
    },
    {
      name: "Louder each bar",
      make: (loop) =>
        repeated(loop, 4, (own, time) =>
          mapHits(own, (stroke) => ({
            ...stroke,
            velocity: Math.max(1, Math.round(stroke.velocity * (0.4 + 0.2 * time))),
          })),
        ),
    },
  ]),
  family(
    "sliding",
    "each time it comes some steps later, until it meets the bar again",
    [1, 2, 3, 4, -1].map((by) => ({
      name: `Slide ${signedSteps(by)} a bar`,
      make: (loop) => repeated(loop, 4, (own, time) => turned(own, time * by)),
    })),
  ),
  family("answers", "the second time is the first one turned around", [
    { name: "Answer backwards", make: (loop) => repeated(loop, 2, (own, time) => (time ? [...own].reverse() : own)) },
    {
      name: "Answer half a bar later",
      make: (loop) => repeated(loop, 2, (own, time) => turned(own, time * (own.length / 2))),
    },
    {
      name: "Answer in the gaps",
      make: (loop) =>
        repeated(loop, 2, (own, time) => (time ? turned(own, 2).map((each, at) => (own[at] ? null : each)) : own)),
    },
    {
      name: "Answer twice as fast",
      make: (loop) => repeated(loop, 2, (own, time) => (time ? own.map((_, at) => own[(at * 2) % own.length]) : own)),
    },
  ]),
  family("bars", "one bar out of four is another one", [
    { name: "AABA", make: (loop) => repeated(loop, 4, (own, time) => (time === 2 ? turned(own, 8) : own)) },
    { name: "AAAB", make: (loop) => repeated(loop, 4, (own, time) => (time === 3 ? [...own].reverse() : own)) },
    {
      name: "ABAC",
      make: (loop) =>
        repeated(loop, 4, (own, time) => (time === 1 ? turned(own, 2) : time === 3 ? turned(own, -3) : own)),
    },
  ]),
];
function signedSteps(by: number) {
  return `${counted(Math.abs(by), "step")} ${by > 0 ? "later" : "sooner"}`;
}

// Others: what it does about another track

const soundsAt = (loop: Loop, at: number) => !!loop[mod(at, loop.length)];
/** A rule for one track about one of the others. Each of them in turn is another way. */
function aboutEach(
  { names, loops, open }: DrumLoops,
  id: string,
  why: string,
  ways: { name: (track: string) => string; make: (loop: Loop, other: Loop) => Loop | null }[],
): Family<DrumLoops> {
  const others = loops.flatMap((loop, i) => (loop.some(Boolean) && !(open.length === 1 && open[0] === i) ? [i] : []));
  return family(
    id,
    why,
    ways.flatMap(({ name, make }) =>
      others.map((other) => ({
        name: name(names[other]),
        make: (loop: Loop, { loops: now }: DrumLoops, line: number) => (line === other ? null : make(loop, now[other])),
      })),
    ),
  );
}
const others = (all: DrumLoops): Family<DrumLoops>[] => [
  aboutEach(all, "apart", "leaves the steps of another track free", [
    {
      name: (track) => `Never with ${track}`,
      make: (loop, other) => loop.map((each, at) => (soundsAt(other, at) ? null : each)),
    },
  ]),
  aboutEach(all, "with", "plays only where another track does", [
    {
      name: (track) => `Only with ${track}`,
      make: (loop, other) => loop.map((each, at) => (soundsAt(other, at) ? each : null)),
    },
  ]),
  aboutEach(
    all,
    "after",
    "answers every hit of another track some steps later",
    [2, 1, 3, 4, -1, 6].map((by) => ({
      name: (track) => `${Math.abs(by)} ${by > 0 ? "after" : "before"} ${track}`,
      make: (loop, other) =>
        onPlaces(
          loop,
          other.flatMap((each, at) => (each ? [mod(at + by, other.length)] : [])).sort((a, b) => a - b),
          other.length,
        ),
    })),
  ),
  aboutEach(all, "rests", "plays exactly where another track rests", [
    {
      name: (track) => `In the gaps of ${track}`,
      make: (loop, other) =>
        onPlaces(
          loop,
          other.flatMap((each, at) => (each ? [] : [at])).filter((at) => at % 2 === 0),
          other.length,
        ),
    },
  ]),
  aboutEach(all, "either", "both rhythms at once, without the hits they share", [
    {
      name: (track) => `It or ${track}, not both`,
      make: (loop, other) =>
        loop.map((each, at) =>
          each ? (soundsAt(other, at) ? null : each) : soundsAt(other, at) ? { velocity: 85 } : null,
        ),
    },
  ]),
  aboutEach(all, "doubled", "its own hits, and softly those of another track", [
    {
      name: (track) => `And ${track}, softly`,
      make: (loop, other) => loop.map((each, at) => each ?? (soundsAt(other, at) ? { velocity: GHOST } : null)),
    },
  ]),
  aboutEach(all, "turned other", "the rhythm of another track, turned around", [
    {
      name: (track) => `${track} backwards`,
      make: (loop, other) =>
        onPlaces(
          loop,
          other.flatMap((each, at) => (each ? [mod(-at, other.length)] : [])).sort((a, b) => a - b),
          other.length,
        ),
    },
    {
      name: (track) => `${track} half a bar later`,
      make: (loop, other) =>
        onPlaces(
          loop,
          other.flatMap((each, at) => (each ? [mod(at + 8, other.length)] : [])).sort((a, b) => a - b),
          other.length,
        ),
    },
    {
      name: (track) => `${track} twice as slow`,
      make: (loop, other) =>
        onPlaces(
          loop,
          other.flatMap((each, at) => (each ? [at * 2] : [])),
          Math.min(LONGEST_LINE, other.length * 2),
        ),
    },
  ]),
  // The rhythms change places, so each sound says what another one said.
  [1, -1, 2, 3, -2].map((by) => ({
    ...{
      id: `hand on ${by}`,
      name:
        by === 1
          ? "Every rhythm to the next track"
          : `Every rhythm ${by > 0 ? `${by} tracks on` : counted(-by, "track") + " back"}`,
    },
    why: "the rhythms change places, so each sound says what another one said",
    make(now) {
      if (now.open.length < 2) return null;
      return {
        ...now,
        loops: now.loops.map((loop, line) => {
          const at = now.open.indexOf(line);
          return at < 0 ? loop : now.loops[now.open[mod(at - by, now.open.length)]];
        }),
      };
    },
  })),
];

/** Every family of a lane, for the open tracks of a beat. */
export const drumIdeas = (lane: DrumLane, all: DrumLoops): Family<DrumLoops>[] =>
  lane === "others" ? others(all) : { place: PLACE, rhythm: RHYTHM, loud: LOUD, detail: DETAIL, form: FORM }[lane];
