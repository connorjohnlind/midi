/**
 * Common drum figures by genre, to try one after another. They are the shared vocabulary of each genre, written here,
 * and not the beat of any one song. Every kick goes with every snare, and every hat with every other sound on top.
 * They say nothing about the kit: each part can go to any line.
 */

/** One line of 16 steps: X is an accent, x a hit, m a softer one and o a ghost. */
type Written = string;
type Tops = { hats: Written[]; over: { open?: Written; perc?: Written; stab?: Written }[] };
export type Genre = { name: string; kicks: Written[]; snares: Written[] } & Tops;

const LOUDNESS: Record<string, number> = { X: 118, x: 100, m: 72, o: 45 };
const NOTHING = "................";
const BACKBEAT = "....X.......X...";
const EIGHTHS = "x.m.x.m.x.m.x.m.";
const OFFBEATS = "..x...x...x...x.";

export const GENRES: Genre[] = [
  {
    name: "Boom bap",
    kicks: [
      "X.........x.....",
      "X.x.......x.....",
      "X......x..x.....",
      "X..x......x.....",
      "X.....x...x..x..",
      "X.x....x..x.....",
      "X.......x.x.....",
      "X..x..x...x.....",
      "X......xx....x..",
    ],
    snares: [BACKBEAT, "....X..o....X...", "....X..o.o..X..o", "....X....o..X.o."],
    hats: [
      EIGHTHS,
      "x.x.x.x.x.x.x.x.",
      "x.m.x.mox.m.x.m.",
      "x.mox.m.x.mox.m.",
      "xomoxomoxomoxomo",
      "x.m.x.m.xox.x.m.",
      "x...x.m.x...x.m.",
      "x.m.xom.x.m.xomo",
    ],
    over: [
      {},
      { open: "..............x." },
      { open: "......x........." },
      { open: "..........x.....", perc: "...............o" },
      { perc: "......m.......m." },
      { open: "..............x.", perc: "...m......m....." },
    ],
  },
  {
    name: "Trip hop",
    kicks: [
      "X.........x.....",
      "X..x..x.........",
      "X.......x.......",
      "X.....x.........",
      "X..x......xx....",
      "X......x..x....x",
      "X.x.......x..x..",
    ],
    snares: [BACKBEAT, "....X.......X..o", "....X..o.o..X...", "....X.....o.X..o"],
    hats: [EIGHTHS, "x...m...x...m...", "x.m.x.m.x.mox.mo", "..m...m...m...m.", "xomoxomoxomoxomo", "x..m..x.x..m..x."],
    over: [
      {},
      { open: "..........x....." },
      { perc: "...o..m....o..m." },
      { open: "..............x.", stab: "x..............." },
      { perc: ".......m......m." },
    ],
  },
  {
    name: "Dub techno",
    kicks: ["X...X...X...X...", "X...X...X...X..o", "X...X..oX...X...", "X.......X......."],
    snares: [NOTHING, "............x...", "....o.......o...", "....m.......m..o", ".......o......o."],
    hats: [
      OFFBEATS,
      "..x...x...x...xo",
      "o.x.o.x.o.x.o.x.",
      "o.xoo.xoo.xoo.xo",
      "..m..om...m..om.",
      "omxoomxoomxoomxo",
    ],
    over: [
      { stab: "..x............." },
      { stab: "...x......x....." },
      { stab: "..x..x.........." },
      { stab: "......x.........", perc: ".....o......o..." },
      { open: "..............m.", stab: "...x............" },
      { stab: "..x.......x..x.." },
    ],
  },
  {
    name: "IDM",
    kicks: [
      "X..x......x..x..",
      "X.....xx..x.....",
      "X..x..x..x..x...",
      "X.x....x.x....x.",
      "X......x.xx....x",
      "X....x....x..x..",
      "Xx....x....x.x..",
      "X..........xx.x.",
    ],
    snares: [
      BACKBEAT,
      "....X..o.X..o.x.",
      "....X.....x.....",
      "...x..X..o..X..o",
      "....X.ox....X.xx",
      ".......X....o.X.",
    ],
    hats: [
      "xmommxomxmommxom",
      "x.xmo.xx.mo.xmo.",
      "x..x..x..x..x.xx",
      "xx.xx.xx.xx.xx.x",
      "x.omx.omx.omxxxx",
      ".xmo..xm.x.mo.xx",
    ],
    over: [
      {},
      { perc: "x..x..x..x..x..." },
      { perc: ".x....x..x....x.", stab: "...x............" },
      { open: "......x.........", perc: "..x....x..x....." },
      { perc: "....xx.....x.xxx" },
      { open: "..............x.", stab: "..x....x....x..." },
    ],
  },
  {
    name: "Electro",
    kicks: [
      "X.....x...x.....",
      "X..x......x.....",
      "X.....x.....x...",
      "X..x..x...x.....",
      "X.x...x...x..x..",
      "X......x..x.....",
    ],
    snares: [BACKBEAT, "....X.......X..x", "....X.......X.x.", "....X..x....X..."],
    hats: ["xmxmxmxmxmxmxmxm", EIGHTHS, "x.xxx.xxx.xxx.xx", "..xx..xx..xx..xx", "xxx.xxx.xxx.xxxx"],
    over: [
      {},
      { open: "..............x." },
      { perc: "x..x..x...x..x.." },
      { perc: "..x..x..x..x..x." },
      { open: "......x.......x.", perc: "...x......x....." },
    ],
  },
  {
    name: "House",
    kicks: ["X...X...X...X...", "X...X...X...X..x", "X...X...X..xX...", "X...X..xX...X..."],
    snares: [BACKBEAT, "....X..o....X...", "....X.......X..o", "....x..x....x.x."],
    hats: [OFFBEATS, "xmxmxmxmxmxmxmxm", "o.x.o.x.o.x.o.x.", "x.xxx.xxx.xxx.xx", "m.xom.xom.xom.xo"],
    over: [
      {},
      { open: OFFBEATS },
      { perc: "...x..x....x..x." },
      { perc: "x..x..x...x.x..." },
      { stab: "x..x..x..x..x..." },
      { open: "..x...x...x...x.", stab: "...x......x....." },
    ],
  },
  {
    name: "2-step",
    kicks: [
      "X.........x.....",
      "X......x..x.....",
      "X.........x..x..",
      "X..x......x.....",
      "X.....x...x.....",
      "X..........x....",
    ],
    snares: [BACKBEAT, "....X..o....X..o", "....X..o.o..X...", "....X.......X.o."],
    hats: ["..x...x...x...x.", "..xo..xo..xo..xo", "x.m.o.xmo.m.x.mo", ".xm..xm..xm..xm.", "x..mx.m.x..mx.m."],
    over: [
      {},
      { perc: ".......x......x." },
      { perc: "...m..m....m..m." },
      { open: "..........x....." },
      { open: "......x.........", perc: ".............x.o" },
    ],
  },
  {
    name: "Breaks",
    kicks: [
      "X.x.......xx....",
      "X.x.......x.....",
      "X.x....x..x.....",
      "X..x..x...xx....",
      "X.....x.x.x.....",
      "X.x.......x..x..",
    ],
    snares: ["....X..o.o..X..o", "....X..x....X...", "....X..o.o....X.", "....X..o.X..o.X.", BACKBEAT],
    hats: ["x.x.x.x.x.x.x.x.", EIGHTHS, "xmxmxmxmxmxmxmxm", "x.xmx.x.x.xmx.x.", "x.x.x.xxx.x.x.x."],
    over: [
      {},
      { open: "..........x....." },
      { open: "......x........." },
      { perc: "o.o.o.o.o.o.o.o." },
      { open: "..............x.", perc: "..m..m....m..m.." },
    ],
  },
];

/** What the figures were written for. */
export const PATTERN_PARTS = ["Kick", "Snare", "Hat", "Open hat", "Perc", "Stab"];
const [KICK, SNARE, HAT, OPEN, PERC, STAB] = PATTERN_PARTS.keys();
/** What can be tried one after the other: a half of a beat, or one part alone. */
export const PATTERN_KINDS: { name: string; parts: number[] }[] = [
  { name: "Low half", parts: [KICK, SNARE] },
  { name: "Top half", parts: [HAT, OPEN, PERC, STAB] },
  ...PATTERN_PARTS.map((name, part) => ({ name, parts: [part] })),
];
const [LOW, TOP] = PATTERN_KINDS.keys();

const velocities = (figure?: Written) => Array.from(figure ?? NOTHING, (sign) => LOUDNESS[sign] ?? 0);

/** Pairs every one of a with every one of b, so that the first ones already show many of both. */
const pairs = <A, B>(a: A[], b: B[]): [A, B][] =>
  b.flatMap((_, by) => a.map((each, i): [A, B] => [each, b[(i + by) % b.length]]));

/** Every pattern of a kind in a genre: 16 velocities for each of its parts. */
export function patternsOf({ kicks, snares, hats, over }: Genre, kind: number): number[][][] {
  if (kind === LOW) return pairs(kicks, snares).map((figures) => figures.map((figure) => velocities(figure)));
  if (kind === TOP)
    return pairs(hats, over).map(([hat, { open, perc, stab }]) =>
      [hat, open, perc, stab].map((figure) => velocities(figure)),
    );
  const [part] = PATTERN_KINDS[kind].parts;
  const extra = (name: "open" | "perc" | "stab") => over.flatMap((each) => each[name] ?? []);
  const all = [kicks, snares, hats, extra("open"), extra("perc"), extra("stab")][part];
  return [...new Set(all)].filter((figure) => figure !== NOTHING).map((figure) => [velocities(figure)]);
}
