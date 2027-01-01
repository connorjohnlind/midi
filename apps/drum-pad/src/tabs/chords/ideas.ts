import {
  basses,
  bassNear,
  bridge,
  colored,
  colors,
  createChord,
  identify,
  type Key,
  line,
  type LoopChord,
  MAX_CHORDS,
  nameOf,
  noteName,
  random,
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

/** The notes of a chord as pitch classes. */
const classes = (notes: number[]) => new Set(notes.map(mod12));
const sharedBy = (a: number[], b: number[]) => [...classes(a)].filter((tone) => classes(b).has(tone)).length;
/** What a chord type costs for having been used already, in half steps of movement. It keeps the colors varied. */
const USED_COLOR = 10;
/** What a note costs that was in the chord before this one, so that the same chord leads on in another way after another. */
const HEARD_NOTE = 5;
/** How many chords in a row on theme ask for a surprise. */
const LONG_STAY = 3;

type Found = number[] | null | undefined | false;
/** How it sounds, why it works, how many of them to show and the chords that do it, the best first. */
type Move = [word: string, why: string, most: number, chords: Found[]];

/**
 * Chords to go to from the selected one, by what each does for the story so far: the chord it is on, how the last
 * two moved, and how far out the loop has gone. Each takes the place of the next chord, or is added at the end.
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

  /** The chords up to this one, and the one just before it. */
  const story = loop.slice(0, at).map(({ notes }) => notes);
  const before = story.at(-2) ?? null;
  const used = new Set(story.slice(-2).map((notes) => identify(notes).type?.id));
  /** How many notes of a chord were in the one before this one. */
  const heard = (notes: number[]) => (before ? sharedBy(notes, before) : 0);
  const cost = (notes: number[]) =>
    travel(now, notes) + heard(notes) * HEARD_NOTE + (used.has(identify(notes).type?.id) ? USED_COLOR : 0);

  /** The chord on a root, in the first voicing of these colors that moves the least, or a color not heard just now. */
  const reach = (to: number, colors: string[], pinned?: LoopChord) =>
    colors
      .map((id) => voice(mod12(to), id, now, { after, pinned }))
      .filter((notes) => notes !== null)
      .sort((a, b) => cost(a) - cost(b))[0];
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
    ...(before ? [{ name: `${nameOf(before)} to ${nameOf(now)}, and then`, moves: fromMove(before) }] : []),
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
        ["Heard before", "A chord from earlier in the loop, now that other chords lead to it.", 2, story.slice(1, -2)],
        [
          "Halfway home",
          `Between ${nameOf(now)} and ${nameOf(home)}, by the smallest steps.`,
          1,
          [selected > 0 && between(chord, loop[0])],
        ],
      ],
    },
  ];
  const seen = [now];
  // The ways back go first, so no other row takes their chords. The others leave out what the loop has already.
  const [back, ...onward] = [moves[moves.length - 1], ...moves.slice(0, -1)].map((group, i) => {
    if (i === 1) seen.push(...story);
    return {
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
    };
  });
  // What the loop has done so far decides what comes first: a way back after a chord from outside, a way out after a long stay.
  const isOut = outside(now) > 1;
  const isSettled = story.length >= LONG_STAY && story.slice(-LONG_STAY).every((notes) => !outside(notes));
  const first = isOut ? ["Stay close"] : isSettled ? ["Step outside", "Go darker"] : [];
  const rank = ({ name }: Group) => (first.includes(name) ? first.indexOf(name) - first.length : 0);
  const [own, rest] = before ? [onward.slice(0, 1), onward.slice(1)] : [[], onward];
  rest.sort((a, b) => rank(a) - rank(b));
  return [...own, ...(isOut ? [back, ...rest] : [...rest, back])].filter(({ ideas }) => ideas.length);

  /** Ways on that come from how the last two chords moved, and mean nothing after another pair. */
  function fromMove(before: number[]): Move[] {
    const was = identify(before);
    const [name, last] = [nameOf(now), nameOf(before)];
    const by = mod12(root - was.root);
    const [, ...wasHand] = before;
    const moved = now.map((note, voice) => note - before[voice]);
    const rising = moved.flatMap((by, voice) => (by && Math.abs(by) < 3 ? [voice] : [])).reverse();
    const held = moved.flatMap((by, voice) => (!by && voice ? [voice] : [])).reverse();
    const every = range(12).flatMap((step) => [...DARK, ...WIDE, ...OPEN].map((color) => reach(root + step, [color])));
    const found = every.filter((notes) => notes !== undefined);
    const known = [...before, ...now];
    const byMove = (a: number[], b: number[]) => cost(a) - cost(b);
    const fresh = (notes: number[]) => sharedBy(notes, known);
    const size = Math.min(by, 12 - by);
    return [
      [
        "Same move again",
        by
          ? `The root moved ${by > 6 ? "down" : "up"} ${size} half ${size === 1 ? "step" : "steps"} to ${name}. This does it once more.`
          : `${last} and ${name} share a root. This one keeps it too.`,
        2,
        [type && reach(root + by, [type.id]), was.type && reach(root + by, [was.type.id])],
      ],
      ...rising
        .slice(0, 2)
        .map((voice): Move => [
          `${voice ? noteName(now[voice], now) : "The bass"} keeps ${moved[voice] < 0 ? "falling" : "rising"}`,
          `It came from ${noteName(before[voice], before)}, so the ear already hears a line. This is its next note.`,
          1,
          byLine(voice, Math.sign(moved[voice])),
        ]),
      ...held.slice(0, 1).map((voice): Move => [
        `${noteName(now[voice], now)} stays again`,
        `${noteName(now[voice], now)} has held through both chords. It holds once more while the rest moves.`,
        3,
        [1, 8, 10, 3, 5, 2, 6, 9, 4, 11, 7]
          .map((step) => reach(root + step, [...DARK, ...WIDE], holding(voice)))
          .filter((notes) => notes !== undefined)
          .sort(byMove),
      ]),
      [
        "Both at once",
        `The hand of one chord over the bass of the other.`,
        2,
        [over(bassNear(before[0], bass, hand[0]), hand), over(bassNear(root, bass, wasHand[0]), wasHand)],
      ],
      [
        "Made of both",
        `Every note of it is in ${last} or ${name}, in a mix you haven’t heard.`,
        2,
        found.filter((notes) => fresh(notes) === classes(notes).size).sort(byMove),
      ],
      [
        "All new notes",
        `It has as little as possible from ${last} and ${name}, so it opens another room.`,
        2,
        found.filter((notes) => classes(notes).size > 3).sort((a, b) => fresh(a) - fresh(b) || byMove(a, b)),
      ],
      [
        "Changed return",
        `The root of ${last} comes back, but ${was.type?.minor ? "bright where it was dark" : "dark where it was bright"}.`,
        1,
        [reach(was.root, was.type?.minor ? WIDE : DARK)],
      ],
      [
        "Dodge",
        `After ${name} the ear expects the root to fall a fifth. This slips in beside that.`,
        2,
        // Only after a move by a fifth, or a chord that pulls by itself.
        by === 5 || /^(7|dim|m7♭5)/.test(type?.id ?? "") ? [reach(root + 6, same), reach(root + 1, WIDE)] : [],
      ],
      [
        "The pair, moved",
        `${last} again, slid a whole step or a half step, so the two chords become a pattern.`,
        2,
        [-2, 1, 3].map((by) => shift({ ...free, notes: before }, by)),
      ],
    ];
  }
}

/** The chord that lies between two others by the smallest steps. */
function between(from: LoopChord, to: LoopChord): number[] | null {
  const found = bridge(
    [
      { ...from, length: 16 },
      { ...to, length: 16 },
    ],
    0,
    1,
    1,
  );
  return found?.[1].notes ?? null;
}

/** Chords to begin with: steps above the key's home note, what kind, and what each is like to start on. */
const STARTS: [step: number, color: string, why: string][] = [
  [0, "m9", "Dark and soft. It can go almost anywhere."],
  [0, "m(maj7)", "Dark, with one bright note that never settles."],
  [0, "m11", "Thick and still, good for staying a long time."],
  [8, "maj7♯11", "Bright, but floating, as if seen from far away."],
  [0, "7sus4", "It hides whether it is dark or bright, so the next chord decides."],
  [1, "maj7", "A bright chord leaning on the note above home."],
  [0, "m(add9)", "Bare and close, with one note that hurts a little."],
  [5, "m9", "It starts away from home, so home can come later."],
  [3, "maj9", "Warm on top of a dark key."],
  [2, "m7♭5", "Unstable from the first moment."],
  [0, "maj7♯5", "Strange and weightless."],
  [0, "sus2", "Almost nothing, and wide open."],
];
const RICH = ["m9", "m7", "m11", "m(add9)", "m(maj7)", "m6", "maj7", "maj9", "maj7♯11", "add9", "7sus4", "m7♭5"];
/** Chords to begin a loop with. The first ones are in the key, and every other seed draws from any root. */
export function startIdeas(loop: LoopChord[], key: Key, seed: number): Group[] {
  const [chord] = loop;
  const drawn = STARTS.map((start, i): [number, string, string] =>
    seed
      ? [
          Math.floor(random(seed, i, 1) * 12),
          RICH[Math.floor(random(seed, i, 2) * RICH.length)],
          "Drawn from any root. Keep it if it says something to you.",
        ]
      : start,
  );
  const seen = [nameOf(chord.notes)];
  const ideas = drawn.flatMap(([step, color, why]): Idea[] => {
    const notes = createChord(mod12(key.root + step), color).notes;
    const name = nameOf(notes);
    if (seen.includes(name)) return [];
    seen.push(name);
    const next = [{ ...chord, notes, pins: chord.pins.map(() => false) }];
    return [{ id: `start ${notes.join()}`, word: COLOR_WORDS[color], why, name, loop: next, at: 0, play: [0] }];
  });
  return [{ name: "A chord to begin with", ideas }];
}

const MOST_OTHERS = 8;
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
  /** Other roots for this place in the loop, under the same top note, by how close they are to both neighbors. */
  const others = () => {
    const next = loop[(selected + 1) % loop.length];
    if (!before) return [];
    const far = (notes: number[]) => travel(before.notes, notes) + travel(notes, next.notes);
    const pinned = { ...chord, pins: chord.pins.map((isPinned, i) => isPinned || i === TOP) };
    const best = range(12).flatMap((step) => {
      const [closest] = [...DARK, ...WIDE, ...OPEN]
        .map((id) => voice(mod12(root + step), id, chord.notes, { pinned }))
        .filter((notes) => notes !== null && !isSame(notes, before.notes) && !isSame(notes, next.notes))
        .sort((a, b) => far(a!) - far(b!));
      return step && closest ? [closest] : [];
    });
    const why = `Another root under the same top note, on the way from ${nameOf(before.notes)} to ${nameOf(next.notes)}.`;
    return colorOf(best.sort((a, b) => far(a) - far(b)).slice(0, MOST_OTHERS), why);
  };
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
    { name: "Another chord in its place", ideas: others() },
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
  const whole = (word: string, why: string, made: LoopChord[] | null): Idea[] =>
    made
      ? [
          {
            id: `loop ${word}`,
            word,
            why,
            name: made.map(({ notes }) => nameOf(notes)).join(" "),
            loop: made,
            at: 0,
            play: range(made.length),
            voice: TOP,
          },
        ]
      : [];
  const order: Group = {
    name: "The order",
    ideas: [
      ...whole("One later", "The same circle of chords, entered at the second one, so home moves.", [
        ...loop.slice(1),
        loop[0],
      ]),
      ...(loop.length > 2 ? whole("Backwards", "The same chords from last to first.", [...loop].reverse()) : []),
      ...whole("In between", "A small step between every two chords. The loop stays as long.", filled(loop)),
    ],
  };
  return [led(TOP, "Top note"), led(BASS, "Bass"), order].filter(({ ideas }) => ideas.length);
}

/** The loop with a chord between every two, or null when they don't fit. */
function filled(loop: LoopChord[]): LoopChord[] | null {
  if (loop.length * 2 > MAX_CHORDS) return null;
  let made: LoopChord[] | null = loop;
  for (let i = 0; i < loop.length && made; i++) made = bridge(made, i * 2, (i * 2 + 1) % made.length, 1);
  return made;
}

const upper = (letter: string) => letter.toUpperCase();
