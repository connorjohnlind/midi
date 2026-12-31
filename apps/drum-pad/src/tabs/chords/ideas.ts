import {
  basses,
  bassNear,
  colored,
  colors,
  identify,
  type Key,
  line,
  type LoopChord,
  MAX_CHORDS,
  nameOf,
  revoice,
  scaleOf,
  scalesFor,
  shades,
  shift,
  spreads,
  travel,
  turnTo,
  voice,
  VOICES,
} from "@connorjohnlind/midi";

/** One move that can be heard before it is kept. */
export type Idea = {
  id: string;
  /** How it sounds or what it does, in a word or two. */
  word: string;
  name: string;
  /** Why it works, in a sentence. */
  why: string;
  /** Whether it stays with the notes so far, for a new chord. */
  theme?: string;
  loop: LoopChord[];
  /** The chord to show and select. */
  at: number;
  /** The chords to hear, in order. */
  play: number[];
  /** The voice whose path is drawn, for a move through the whole loop. */
  voice?: number;
};
export type Group = { name: string; ideas: Idea[] };

const TOP = VOICES - 1;
const BASS = 0;

/** Major and minor chords that are rich without sounding sweet. The one that moves the least is used. */
const DARK = ["m9", "m7", "m(add9)"];
const WIDE = ["maj7", "add9", "maj9"];
const OPEN = ["sus2", "7sus4"];

/** What a chord does to the theme, by how many of its notes are in neither the key nor the first chord. */
const THEMES = ["On theme", "Bends it", "Breaks it"];

/** What each kind of chord sounds like. */
const COLOR_WORDS: Record<string, string> = {
  "5": "Hollow",
  sus2: "Open",
  sus4: "Waiting",
  "": "Plain",
  m: "Plain",
  "6": "Sweet",
  add9: "Airy",
  add11: "Crowded",
  "7sus4": "Floating",
  "7": "Bluesy",
  maj7: "Dreamy",
  "maj7♯5": "Strange",
  maj9: "Lush",
  "maj7♯11": "Magical",
  m6: "Bittersweet",
  "m(add9)": "Aching",
  m7: "Mellow",
  "m(maj7)": "Mysterious",
  m9: "Smoky",
  m11: "Deep",
  aug: "Unstable",
  dim: "Tense",
  "m7♭5": "Fragile",
  dim7: "Dramatic",
};

const isSame = (a: number[], b: number[]) => a.every((note, i) => note === b[i]);
const mod12 = (n: number) => ((n % 12) + 12) % 12;
const isChord = (notes: number[]) => identify(notes).type !== null;
const range = (count: number) => Array.from({ length: count }, (_, i) => i);

type Found = number[] | null | undefined | false;
/** How it sounds, why it works, how many of them to show and the chords that do it, the best first. */
type Move = [word: string, why: string, most: number, chords: Found[]];

/**
 * Chords to go to from the selected one, by what each does for the story. Each takes the place of the next chord, or is added at the end.
 */
export function nextIdeas(loop: LoopChord[], selected: number, key: Key): Group[] {
  const chord = loop[selected];
  const at = selected + 1;
  const replaced = loop[at] ?? null;
  if (at === MAX_CHORDS) return [];
  const after = loop[at + 1]?.notes;
  const { linger: _linger, ...copy } = replaced ?? chord;
  const holding = (voice?: number): LoopChord => ({ ...copy, pins: chord.pins.map((_, i) => i === voice) });
  const free = holding();
  const { notes: now } = chord;
  const [bass, ...hand] = now;
  const home = loop[0].notes;
  const { root, type } = identify(now);
  const isMinor = type ? type.minor : now.some((note) => mod12(note - root) === 3);
  const theme = new Set([...scaleOf(key), ...home.map(mod12)]);
  const outside = (notes: number[]) => new Set(notes.map(mod12).filter((tone) => !theme.has(tone))).size;

  /** The chord on a root, in the first voicing of these colors that moves the least. */
  const reach = (to: number, colors: string[], pinned?: LoopChord) =>
    colors
      .map((id) => voice(mod12(to), id, now, { after, pinned }))
      .filter((notes) => notes !== null)
      .sort((a, b) => travel(now, a) - travel(now, b))[0];
  const same = isMinor ? DARK : WIDE;
  const other = isMinor ? WIDE : DARK;
  const from = (steps: number[], colors: string[]) => steps.map((step) => reach(root + step, colors));
  const inKey = (step: number, ...colors: string[]) => reach(key.root + step, colors);
  const over = (low: number, upper: number[] | undefined): Found =>
    upper && low < upper[0] && isChord([low, ...upper]) && [low, ...upper];
  const byLine = (voice: number, by: number) =>
    [scalesFor([chord])[0], null].map((scale) => line([chord, free], 0, { voice, by, through: 1, scale })?.[1].notes);
  const topStays = holding(TOP);

  const moves: { name: string; moves: Move[] }[] = [
    {
      name: "Keep it ambiguous",
      moves: [
        [
          "Double meaning",
          "Your hand stays still. A new bass turns the same notes into another chord.",
          2,
          [8, 5, 9, 2].map((step) => over(bassNear(mod12(root + step), bass, hand[0]), hand)),
        ],
        [
          "Walking bass",
          "The chord stays, and the bass walks to another of its notes.",
          2,
          (isMinor ? [3, 10, 7] : [4, 7, 11]).map((step) => over(bassNear(mod12(root + step), bass, hand[0]), hand)),
        ],
        [
          "Breathe",
          "The root stays, and the notes above it open or close.",
          2,
          [...OPEN, ...same, isMinor ? "m" : ""].map((color) => reach(root, [color])),
        ],
        [
          "Hanging",
          "The bass refuses to move while the chord above it changes.",
          2,
          (isMinor ? [1, 8, 10, 5] : [2, 10, 1, 5]).map((step) =>
            over(bass, reach(root + step, step === 5 && isMinor ? ["m"] : ["", "add9"])?.slice(1)),
          ),
        ],
        [
          "Same note, new light",
          "The top note stays, and the chord under it changes what it means.",
          2,
          [
            ...[8, 1, 6, 3].map((step) => reach(root + step, WIDE, topStays)),
            ...[9, 4, 2].map((step) => reach(root + step, DARK, topStays)),
          ],
        ],
        ["Undecided", "No third, so it won't say whether it is dark or bright.", 2, from([10, 5, 3, 7, 0], OPEN)],
      ],
    },
    {
      name: "Stay close",
      moves: [
        ["Drift", "Two main notes stay, so the change is hardly felt.", 2, from(isMinor ? [8, 3] : [9, 4], other)],
        ["Step", "The same kind of chord, a whole step away.", 1, from(isMinor ? [10, 2] : [2, 10], same)],
        [
          isMinor ? "Open sky" : "Cloud over",
          isMinor ? "A bright chord a whole step below a dark one." : "A dark chord a whole step above a bright one.",
          1,
          from(isMinor ? [10] : [2], isMinor ? ["", "add9"] : other),
        ],
        [
          "Leaning",
          "It stands on its third, so the bass moves less than the chord.",
          2,
          (isMinor ? [10, 5, 7] : [7, 5, 11]).map((step) => {
            const upper = reach(root + step, step === 11 ? ["m7"] : step === 10 || !isMinor ? ["", "add9"] : ["m7"]);
            const third = step === 11 || (isMinor && step !== 10) ? 3 : 4;
            return upper && over(bassNear(mod12(root + step + third), bass, upper[1]), upper.slice(1));
          }),
        ],
        ["Pull", "The root moves by a fifth, the clearest pull there is.", 2, from([5, 7], same)],
        ["Glow", "The root moves by a fourth, and dark and bright swap.", 1, from([5], other)],
        [
          "Late night",
          "A thick, smoky chord a fourth up. The mellow way out.",
          1,
          from([5], isMinor ? ["m11"] : ["maj9"]),
        ],
      ],
    },
    {
      name: "Go darker",
      moves: [
        ["Dread", "It leans on the note a half step above home.", 1, [inKey(1, "maj7", "maj7♯11")]],
        ["Shadow", "The fourth chord turns minor and pulls down.", 1, [inKey(5, ...DARK)]],
        ["Cold", "The fifth chord loses the note that points home.", 1, [inKey(7, ...DARK)]],
        ["Heavy", "The sixth step of the minor side, wide and low.", 1, [inKey(8, ...WIDE)]],
        ["Fragile", "Its fifth is lowered, so it can't stand on its own.", 1, [inKey(2, "m7♭5")]],
      ],
    },
    {
      name: "Follow a line",
      moves: [
        ["Falling bass", "The bass takes one step down. Repeat it to draw a line.", 2, byLine(BASS, -1)],
        ["Falling top", "The top note takes one step down. Repeat it to draw a line.", 2, byLine(TOP, -1)],
        ["Rising bass", "The bass takes one step up. Repeat it to draw a line.", 2, byLine(BASS, 1)],
        ["Rising top", "The top note takes one step up. Repeat it to draw a line.", 2, byLine(TOP, 1)],
      ],
    },
    {
      name: "Slide the shape",
      moves: [
        ["Drop", "The whole hand moves down a whole step and ignores the key.", 1, [shift(chord, -2)]],
        ["Climb", "The whole hand moves up a whole step and ignores the key.", 1, [shift(chord, 2)]],
        ["Jump", "The whole hand moves up three half steps, a favorite of modal jazz.", 1, [shift(chord, 3)]],
        ["Sideslip", "The whole hand slips a half step. It begs to slip back.", 2, [shift(chord, -1), shift(chord, 1)]],
      ],
    },
    {
      name: "Step outside",
      moves: [
        ["Change of light", "Same root, but dark turns bright or bright turns dark.", 1, from([0], other)],
        [
          "Cinematic",
          "The same kind of chord a third away, where the key doesn't expect it.",
          2,
          from([8, 4, 3, 9], same),
        ],
        ["Far away", "The root goes as far as it can.", 1, from([6], same)],
      ],
    },
    {
      name: "Come back",
      moves: [
        [
          "Back and forth",
          "Back to the chord you came from, so the two rock.",
          1,
          [selected > 0 && loop[selected - 1].notes],
        ],
        [
          "Half home",
          "Home without its third, so the loop never quite lands.",
          1,
          [selected > 0 && reach(identify(home).root, OPEN)],
        ],
        [
          "Haunted home",
          "The home chord returns over a foreign bass.",
          1,
          selected > 0
            ? [8, 9, 5].map((step) => over(bassNear(mod12(home[0] + step), bass, home[1]), home.slice(1)))
            : [],
        ],
        ["Home", "Back to the chord the loop starts on.", 1, [selected > 0 && home]],
      ],
    },
  ];
  const seen = [now];
  // The ways back go first, so no other row takes their chords, and are listed last.
  const [back, ...onward] = [moves[moves.length - 1], ...moves.slice(0, -1)].map((group) => ({
    name: group.name,
    ideas: group.moves.flatMap(([word, why, most, chords]) => {
      const kept: Idea[] = [];
      for (const notes of chords) {
        if (!notes || kept.length === most || seen.some((other) => nameOf(other) === nameOf(notes))) continue;
        seen.push(notes);
        const next = { ...free, notes };
        kept.push({
          word,
          why,
          id: `next ${notes.join()}`,
          name: nameOf(notes),
          theme: THEMES[Math.min(outside(notes), THEMES.length - 1)],
          loop: replaced ? loop.with(at, next) : [...loop, next],
          at,
          play: [selected, at],
        });
      }
      return kept;
    }),
  }));
  return [...onward, back].filter(({ ideas }) => ideas.length);
}

/** Everything the selected chord can turn into, by what changes. */
export function chordIdeas(loop: LoopChord[], selected: number): Group[] {
  const chord = loop[selected];
  const { root, type } = identify(chord.notes);
  const seen = [chord.notes];
  const idea = (word: string, why: string, notes: number[] | null): Idea[] => {
    if (!notes || seen.some((other) => isSame(other, notes))) return [];
    seen.push(notes);
    return [
      {
        why,
        id: `chord ${notes.join()}`,
        word,
        name: nameOf(notes),
        loop: loop.with(selected, { ...chord, notes }),
        at: selected,
        play: [selected],
      },
    ];
  };
  const shaded = shades(chord, root);
  const mood = shaded.list.flatMap((notes, i) => {
    const by = i - shaded.at;
    const word = `${Math.abs(by) > 1 ? "Much " : ""}${by < 0 ? "darker" : "brighter"}`.replace(/^./, upper);
    return idea(word, `The same chord, with its notes from a ${by < 0 ? "darker" : "brighter"} scale.`, notes);
  });
  // The plain chord the other way round, when the modes don't reach it.
  if (type)
    mood.push(
      ...idea(
        type.minor ? "Happier" : "Sadder",
        `The third moves ${type.minor ? "up" : "down"} a half step, and the mood turns.`,
        colored(chord, root, type.flip),
      ),
    );

  const color = colors(chord);
  const after = color.list.slice(color.at + 1);
  const colorOf = (list: number[][], why: string) =>
    list.flatMap((notes) => idea(COLOR_WORDS[identify(notes).type?.id ?? ""] ?? "Other", why, notes));
  const full = [
    ...colorOf(after, "The same root with a cloudier mix of notes on top."),
    ...colorOf(
      color.list.slice(0, Math.max(0, color.at)).reverse(),
      "The same root with a barer mix of notes, which says less about its mood.",
    ),
  ];
  const before = loop.length > 1 ? loop[(selected - 1 + loop.length) % loop.length] : null;
  const low = basses(chord, before).flatMap(({ kind, notes }) => {
    const isDown = notes[0] < chord.notes[0];
    const { word, why } = {
      Root: { word: "Grounded", why: "The root goes back to the bass, so the chord stands firmly." },
      "In the chord": {
        word: "Lighter bass",
        why: "Another note of the chord takes the bass, so it wants to move on.",
      },
      Held: { word: "Bass stays", why: "It keeps the bass of the chord before, which adds tension." },
      Step: {
        word: `Bass ${isDown ? "slips down" : "slips up"}`,
        why: "The bass leaves the chord by a half step, which makes it rub.",
      },
    }[kind];
    return idea(word, why, notes);
  });
  const wide = spreads(chord);
  const place = [
    ...idea(
      "Higher on top",
      "The lowest note of the hand jumps over the top. The chord is the same.",
      revoice(chord, 1),
    ),
    ...idea(
      "Lower on top",
      "The highest note of the hand drops to the bottom. The chord is the same.",
      revoice(chord, -1),
    ),
    ...idea("Wider", "The same notes with more air between them.", turnTo(wide, chord.notes, 1)),
    ...idea("Closer", "The same notes packed tighter.", turnTo(wide, chord.notes, -1)),
    ...idea("Up a half step", "The whole shape slides and ignores the key.", shift(chord, 1, true)),
    ...idea("Down a half step", "The whole shape slides and ignores the key.", shift(chord, -1, true)),
    ...idea("Up a whole step", "The whole shape slides and ignores the key.", shift(chord, 2, true)),
    ...idea("Down a whole step", "The whole shape slides and ignores the key.", shift(chord, -2, true)),
  ];
  return [
    { name: "Mood", ideas: mood },
    { name: "Color", ideas: full },
    { name: "Bass", ideas: low },
    { name: "Place", ideas: place },
  ].filter(({ ideas }) => ideas.length);
}

const WALKS = [
  { word: "stays", by: 0, inScale: false, why: "stays the same while the chords change around it" },
  { word: "falls", by: -1, inScale: true, why: "goes down the scale one step for each chord" },
  { word: "rises", by: 1, inScale: true, why: "goes up the scale one step for each chord" },
  { word: "sinks", by: -1, inScale: false, why: "goes down a half step for each chord" },
  { word: "creeps up", by: 1, inScale: false, why: "goes up a half step for each chord" },
];

/** Ways to tie the chords of a loop together with one note that runs through all of them. */
export function loopIdeas(loop: LoopChord[], selected: number): Group[] {
  if (loop.length < 2) return [];
  const last = loop.length - 1;
  const scale = scalesFor(loop)[0];
  const led = (voice: number, part: string): Group => ({
    name: `By the ${part.toLowerCase()}`,
    ideas: WALKS.flatMap(({ word, by, inScale, why }) => {
      const found = line(loop, 0, { voice, by, through: last, scale: inScale ? scale : null });
      if (!found || found.every(({ notes }, i) => isSame(notes, loop[i].notes))) return [];
      return [
        {
          id: `loop ${voice} ${word}`,
          word: `${part} ${word}`,
          name: found.map(({ notes }) => nameOf(notes)).join(" "),
          why: `The ${part.toLowerCase()} ${why}. The chords change to fit it.`,
          loop: found,
          at: selected,
          play: range(found.length),
          voice,
        },
      ];
    }),
  });
  return [led(TOP, "Top note"), led(BASS, "Bass")].filter(({ ideas }) => ideas.length);
}

const upper = (letter: string) => letter.toUpperCase();
