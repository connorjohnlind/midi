/**
 * Write's lanes: one for each decision about a chord. Every option is the chord as it is now with that one decision
 * changed, placed from the chord before and toward the one after, so the lanes stack in any order.
 */
import {
  bassNear,
  BASS_HIGHEST,
  build,
  carryColor,
  chordInScale,
  CHORD_LEADS,
  type ChordType,
  cook,
  degreesOf,
  identify,
  isDark,
  isDropped,
  type Key,
  keysOf,
  type Kind,
  KIND_IDS,
  kindOf,
  KINDS,
  type LoopChord,
  LOWEST_NOTE,
  type Made,
  MAX_CHORDS,
  type Mode,
  MODES,
  nameOf,
  nearKeys,
  noteName,
  NOTE_NAMES,
  notesOf,
  type Placed,
  readRecipe,
  type Recipe,
  scaleOf,
  type Spread,
  typeOf,
  VOICES,
} from "@connorjohnlind/midi";
import {
  bentColors,
  chordsAround,
  type Color,
  colorsWith,
  colorsWithout,
  otherShells,
  mixes,
  scaleColors,
  triadsOver,
  uncentered,
} from "./colors.ts";
import { COLOR_WORDS, type Idea, nextIdeas, startIdeas } from "./ideas.ts";

/** In the order one decision leads to the next. */
export const LANES = ["key", "root", "kind", "color", "bass", "top", "spread"] as const;
export type Lane = (typeof LANES)[number];

const SHORT_KINDS: Record<Kind, string> = {
  minor: "minor",
  major: "major",
  dominant: "dom",
  open: "sus",
  bare: "5th",
  diminished: "dim",
  augmented: "aug",
};
const KIND_WORDS: Record<Kind, string> = {
  minor: "Dark",
  major: "Bright",
  dominant: "Pulls",
  open: "Hangs",
  bare: "Hollow",
  diminished: "Tense",
  augmented: "Unstable",
};
const KIND_WHYS: Record<Kind, string> = {
  minor: "Its third is low.",
  major: "Its third is high.",
  dominant: "A bright chord with a low seventh, which wants to fall a fifth.",
  open: "A second or a fourth in place of the third, so it waits.",
  bare: "No third at all, so it is neither dark nor bright.",
  diminished: "A low third and a low fifth. It wants to close in.",
  augmented: "A high third and a high fifth. It floats.",
};
const SPREADS: { spread: Spread | null; word: string; why: string }[] = [
  { spread: null, word: "Smoothest", why: "The hand goes wherever it moves the least from the chord before." },
  { spread: "tight", word: "Tight", why: "All four notes within a fifth or so." },
  { spread: "close", word: "Close", why: "All four notes within an octave." },
  { spread: "open", word: "Open", why: "One note drops out of the hand and leaves air in the middle." },
  { spread: "wide", word: "Wide", why: "The notes spread over two octaves." },
  { spread: "fourths", word: "Fourths", why: "Notes stacked four or five steps apart, which hides the kind of chord." },
  { spread: "fifths", word: "Fifths", why: "Notes stacked about a fifth apart, like open strings." },
  { spread: "cluster", word: "Cluster", why: "Neighbors side by side, so the notes rub and blur." },
  {
    spread: "drop2",
    word: "Drop 2",
    why: "A close hand with its second note from the top an octave down. The guitar's own.",
  },
  {
    spread: "drop3",
    word: "Drop 3",
    why: "A close hand with its third note from the top an octave down, far under the rest.",
  },
  { spread: "drop24", word: "Drop 2 and 4", why: "A close hand with every other note an octave down." },
  {
    spread: "crown",
    word: "Crown",
    why: "The third and the seventh lie low, and everything else stands over them.",
  },
];
const LEAD_WORDS: Record<(typeof CHORD_LEADS)[number]["name"], [word: string, why: string]> = {
  fifth: ["Pulls", "The root falls a fifth from here, the clearest pull there is."],
  slip: ["Slips in", "It stands a half step above and slides down. It has the same two pulling notes as the fifth."],
  tense: ["Closes in", "Every note is a small step away, and the root rises a half step."],
  backdoor: ["Back door", "It comes from a whole step below, softer than the fifth."],
  soft: ["Sighs", "A dark fourth chord, which sinks into it."],
  waiting: ["Waits", "The pull of the fifth with its third held back."],
};

const TOP = VOICES - 1;
const mod12 = (n: number) => ((n % 12) + 12) % 12;
const range = (count: number) => Array.from({ length: count }, (_, i) => i);
export const keyName = ({ root, mode }: Key) => `${NOTE_NAMES[root]} ${mode}`;

/** The chord that is being made, in its place in the loop. */
export type Place = {
  /** The loop with the chord in it. */
  loop: LoopChord[];
  at: number;
  chord: LoopChord;
  /** What is decided about it so far, or null for notes without a name. */
  recipe: Recipe | null;
  /** The chord it comes from, which is the last one for the first. Null when it is alone. */
  before: LoopChord | null;
  beforeAt: number;
  after: LoopChord | null;
  /** The key at this place, the one before it, and the project's. */
  key: Key;
  keyBefore: Key;
  /** Whether its color was chosen here, so a new root or kind takes it along. */
  hasColor: boolean;
};

/** The place the lanes work on: the selected chord, or the one after it, with what is being tried in it. */
export function placeFor(
  part: "change" | "next",
  written: LoopChord[],
  selected: number,
  home: Key,
  trying: { loop: LoopChord[]; hasColor: boolean } | null,
): Place | null {
  const at = part === "next" ? selected + 1 : selected;
  if (at === MAX_CHORDS) return null;
  const base = trying?.loop ?? written;
  // A new chord starts as the one it follows, with its bass, top and spread left open.
  const isNew = at === base.length;
  const { linger: _linger, key: _key, built: _built, more, ...copy } = written[selected];
  const loop = isNew ? [...base, { ...copy, ...(more && { more }), pins: copy.pins.map(() => false) }] : base;
  const chord = loop[at];
  const beforeAt = (at - 1 + loop.length) % loop.length;
  const afterAt = (at + 1) % loop.length;
  const keys = keysOf(loop);
  const recipe = readRecipe(isNew ? written[selected] : chord);
  return {
    ...{ loop, at, chord, beforeAt },
    recipe: recipe && isNew ? { ...recipe, bass: null, top: null, low: null, spread: null } : recipe,
    before: loop.length > 1 ? loop[beforeAt] : null,
    after: loop.length > 2 || (loop.length > 1 && at === 0) ? loop[afterAt] : null,
    key: keys[at] ?? home,
    keyBefore: (at ? keys[at - 1] : null) ?? home,
    hasColor: trying?.hasColor ?? false,
  };
}

/** What each lane holds now, in a few letters. A lane with `isOpen` was left to the shortest way. */
export function readLanes({ recipe, key, chord, keyBefore }: Place): Record<Lane, { text: string; isOpen?: boolean }> {
  const { notes } = chord;
  const isNewKey = key.root !== keyBefore.root || key.mode !== keyBefore.mode;
  const keyText = { text: `${NOTE_NAMES[key.root]} ${key.mode.slice(0, 3)}`, isOpen: !isNewKey };
  const name = (voice: number) => spell(notes[voice], chord);
  const places = { bass: { text: name(0), isOpen: !recipe?.bass }, top: { text: name(TOP), isOpen: !recipe?.top } };
  const spacing = SPREADS.find(({ spread }) => spread === recipe?.spread)!;
  const isOpen = !recipe?.spread && !recipe?.low;
  const spread = { text: isOpen ? "auto" : recipe?.spread ? spacing.word : `on ${name(1)}`, isOpen };
  if (!recipe) {
    return { key: keyText, root: { text: "–" }, kind: { text: "–" }, color: { text: "–" }, ...places, spread };
  }
  return {
    key: keyText,
    root: { text: spell(recipe.root, chord) },
    kind: { text: SHORT_KINDS[kindOf(recipe.type)] },
    color: { text: colorText(recipe.type) },
    ...places,
    spread,
  };
}

/** A note as the chord's own name spells it. */
const spell = (note: number, chord: LoopChord) => noteName(note, notesOf(chord), false, chord.built);

/** What a chord type adds to its kind. */
function colorText(type: string) {
  const [first = "", ...others] = type
    .replace(/^m(?!aj)/, "")
    .split(/[(),]+/)
    .filter(Boolean);
  const text = [first, ...others].join(" ");
  if (["", "5", "dim", "aug"].includes(text)) return "plain";
  return text.length > 7 && others.length ? `${first.replace("maj", "M")}+${others.length}` : text;
}

type Option = {
  word: string;
  why: string;
  recipe: Recipe;
  /** Its notes, when they are more than the shortest way. */
  made?: Made | null;
  key?: Key | null;
  hasColor?: boolean;
  /** Whether its word says more than the name of its chord. */
  isWordFirst?: boolean;
  /** Whether it stays with the key and the first chord. */
  theme?: string;
};
export type LaneIdea = Idea & { hasColor: boolean };
export type LaneGroup = { name: string; ideas: LaneIdea[] };

/** Every option of a lane, in groups that say what it does after the chord before. */
export function laneIdeas(lane: Lane, place: Place, seed = 0): LaneGroup[] {
  const { loop, at, chord, before, beforeAt, after, key } = place;
  const recipe = place.recipe ?? { root: mod12(chord.notes[0]), type: "", bass: null, top: null, spread: null };
  const from = before?.notes ?? chord.notes;
  const scale = scaleOf(key);
  const around = { before: from, after: after?.notes, pinned: chord };
  const name = before && nameOf(notesOf(before), before.built);

  const keepsPins = (notes: number[]) => notes.every((note, i) => !chord.pins[i] || note === chord.notes[i]);
  const made = (title: string, options: Option[]): LaneGroup => {
    const seen: string[] = [];
    const ideas = options.flatMap((option): LaneIdea[] => {
      const { word, why, recipe: next, made: own, key: into, hasColor, isWordFirst, theme } = option;
      const hand = own && keepsPins(own.notes) ? own : build(next, around);
      if (!hand || hand.notes.some((note, i) => i > 0 && note <= hand.notes[i - 1])) return [];
      const { notes } = hand;
      if (next.spread && lane === "spread" && !isDropped([...notes.slice(1), ...hand.more], next.spread)) return [];
      const { key: _key, ...rest } = cook(next, chord, hand);
      const keyed = into === undefined ? chord.key : into;
      const cooked: LoopChord = { ...rest, ...(keyed && { key: keyed }) };
      const id = `${lane} ${title} ${word} ${notes.join()} ${hand.more.join()} ${next.type} ${next.root}${into ? keyName(into) : ""}`;
      const called = nameOf(notesOf(cooked), cooked.built);
      const told = ["root", "kind", "color"].includes(lane) ? `${called} ${next.spread}` : `${word} ${notes.join()}`;
      if (seen.includes(told)) return [];
      seen.push(told);
      return [
        {
          ...{ id, why, theme, at },
          ...(isWordFirst ? { name: word, word: called } : faceOf(word, called, notes[TOP], cooked)),
          loop: loop.with(at, cooked),
          play: before ? [beforeAt, at] : [at],
          hasColor: hasColor ?? place.hasColor,
        },
      ];
    });
    return { name: title, ideas };
  };
  /** A card says what its lane decides first. */
  const faceOf = (word: string, called: string, top: number, cooked: LoopChord) => {
    if (lane === "key") return { name: word, word: called };
    if (lane === "top") return { name: spell(top, cooked), word };
    return lane === "spread" ? { name: word, word: "" } : { name: called, word };
  };
  /** Options in two groups: the ones whose notes are all in the key, and the ones that leave it. */
  const byKey = (options: Option[]) => {
    const isIn = (type: string) =>
      [...degreesOf(type).values()].every((tone) => scale.includes(mod12(recipe.root + tone)));
    return [
      made(
        `In ${keyName(key)}`,
        options.filter((option) => isIn(option.recipe.type)),
      ),
      made(
        "Leaves the key",
        options.filter((option) => !isIn(option.recipe.type)),
      ),
    ];
  };
  const groups = { key: byKeys, root: roots, kind: kinds, color: colors, bass: basses, top: tops, spread: spreads };
  return groups[lane]().filter(({ ideas }) => ideas.length);

  /** The same place in another key. Without a chord before it, its own notes say how far the key is. */
  function byKeys() {
    const { keyBefore } = place;
    const step = mod12(recipe.root - key.root);
    const old = new Set(from.map(mod12));
    const option = (into: Key, word: string, why: string): Option => {
      const next = scaleOf(into);
      // The chord keeps its place in the key, or comes home when that place isn't in the scale.
      const root = next.includes(mod12(into.root + step)) ? mod12(into.root + step) : into.root;
      const type = chordInScale(root, recipe.type, next);
      const isStay = into.root === keyBefore.root && into.mode === keyBefore.mode;
      return { word, why, recipe: { ...recipe, root, type }, key: isStay && at ? null : into };
    };
    const options = nearKeys(keyBefore).map(({ key: into, shared }) => {
      const out = [...old].filter((tone) => !scaleOf(into).includes(tone)).length;
      const why = `${shared} of the 7 notes of ${keyName(keyBefore)} stay.`;
      return { out, option: option(into, keyName(into), why) };
    });
    const byMode = (root: number) =>
      MODES.map((mode) => {
        const into = { root, mode };
        const [bright, usual] = [scaleOf(into), scaleOf({ root, mode: isDark(mode) ? "minor" : "major" })];
        const new_ = bright.filter((tone) => !usual.includes(tone)).map((tone) => NOTE_NAMES[tone]);
        const why = new_.length ? `It differs from the plain scale by ${new_.join(" and ")}.` : "The plain scale.";
        return option(into, keyName(into), why);
      });
    const centers = [...new Set([keyBefore.root, recipe.root, ...(after ? [mod12(after.notes[0])] : [])])];
    const isMoved = key.root !== keyBefore.root || key.mode !== keyBefore.mode;
    const own = name ?? nameOf(notesOf(chord), chord.built);
    return [
      ...(isMoved
        ? [made("Back to the key before", [option(keyBefore, keyName(keyBefore), "No change of key here.")])]
        : []),
      ...[`${own} is in both keys`, `${own} has one note outside`, `A jump from ${own}`].map((title, far) =>
        made(
          title,
          options.filter(({ out }) => Math.min(out, 2) === far).map(({ option }) => option),
        ),
      ),
      ...centers.map((root) => made(`Every light on ${NOTE_NAMES[root]}`, byMode(root))),
    ];
  }

  function roots() {
    const isCarried = place.hasColor;
    const own: Option[] = scale.map((root) => {
      const shared = before ? sharedWith(root, chordInScale(root, recipe.type, scale)) : 0;
      return {
        word: ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th"][scale.indexOf(root)],
        why: `The chord on step ${scale.indexOf(root) + 1} of ${keyName(key)}.${before ? ` It keeps ${shared} of the notes of ${name}.` : ""}`,
        recipe: { ...recipe, root, type: chordInScale(root, recipe.type, scale) },
      };
    });
    const leads = (to: number, minor: boolean): Option[] =>
      CHORD_LEADS.map(({ name: lead, by, type }) => {
        const [word, why] = LEAD_WORDS[lead];
        const pulling = lead === "fifth" && minor ? "7♭9" : type;
        const root = mod12(to + by);
        return {
          word,
          why,
          recipe: { ...recipe, root, type: isCarried ? carryColor(recipe.type, kindOf(type)) : pulling },
        };
      });
    const target = after && identify(notesOf(after), after.built);
    const isHomeNext = target?.root === key.root;
    // The first chord comes after the last, and has nowhere to come back to.
    const ways = at ? nextIdeas(loop, at - 1, key) : before ? nextIdeas(loop.slice(1), loop.length - 2, key) : [];
    const moves = ways
      .filter(({ name: title }) => at || title !== "Come back")
      .map((group) =>
        made(
          group.name,
          group.ideas.flatMap((idea) => fromIdea(idea, isCarried)),
        ),
      );
    const starts = before
      ? []
      : startIdeas([chord], key, seed).map((group) =>
          made(
            group.name,
            group.ideas.flatMap((idea) => fromIdea(idea, isCarried)),
          ),
        );
    const any = made(
      `${KIND_WORDS[kindOf(recipe.type)]} on any root`,
      range(12).map((by) => ({
        word: intervalWord(by),
        why: "The same kind and color on another root, whatever the key says.",
        recipe: { ...recipe, root: mod12(recipe.root + by) },
      })),
    );
    // Each other step of the key has chords that lead to it, so a chord can prepare one that isn't there yet.
    const steps = scale
      .filter((root) => root !== key.root && root !== target?.root)
      .map((root) => {
        const type = chordInScale(root, recipe.type, scale);
        return made(
          `Leads to ${NOTE_NAMES[root]}${isMinor(typeOf(type)) ? "m" : ""}`,
          leads(root, isMinor(typeOf(type))),
        );
      });
    const borrowed = MODES.filter((mode) => mode !== key.mode).flatMap((mode: Mode) => {
      const other = scaleOf({ root: key.root, mode });
      return other.flatMap((root) => {
        const type = chordInScale(root, recipe.type, other);
        const isOwn = typeOf(type).tones.every((tone) => scale.includes(mod12(root + tone)));
        const why = `It belongs to ${keyName({ root: key.root, mode })}, with the same home.`;
        return isOwn ? [] : [{ word: mode, why, recipe: { ...recipe, root, type } }];
      });
    });
    return [
      ...starts,
      made(`In ${keyName(key)}`, own),
      ...(after && target
        ? [made(`Leads to ${nameOf(notesOf(after), after.built)}`, leads(target.root, isMinor(target.type)))]
        : []),
      ...(before && !isHomeNext ? [made(`Leads to ${keyName(key)}`, leads(key.root, key.mode === "minor"))] : []),
      ...moves,
      ...steps,
      made(`From other lights on ${NOTE_NAMES[key.root]}`, borrowed),
      any,
      ...KIND_IDS.filter((kind) => kind !== kindOf(recipe.type)).map((kind) =>
        made(
          `${KIND_WORDS[kind]} on any root`,
          range(12).map((by) => ({
            word: intervalWord(by),
            why: "Another kind on any root, with the same color bent to fit it.",
            recipe: { ...recipe, root: mod12(recipe.root + by), type: carryColor(recipe.type, kind) },
          })),
        ),
      ),
    ];
  }
  /** An idea with the bass, top, spread and color that are decided already. */
  function fromIdea({ word, why, theme, loop: found, at: where }: Idea, isCarried: boolean): Option[] {
    const notes = found[where].notes;
    const read = readRecipe({ notes });
    if (!read) return [];
    const type = isCarried ? carryColor(recipe.type, kindOf(read.type)) : read.type;
    const bass = read.bass ?? recipe.bass;
    const isOwn = type === read.type && !recipe.top && !recipe.low && !recipe.spread && (read.bass || !recipe.bass);
    return [
      {
        word,
        why,
        theme,
        recipe: { ...read, type, bass, top: recipe.top, low: recipe.low, spread: recipe.spread },
        made: isOwn ? { notes, more: [] } : null,
      },
    ];
  }
  function sharedWith(root: number, type: string) {
    const old = from.map(mod12);
    return [...degreesOf(type).values()].filter((tone) => old.includes(mod12(root + tone))).length;
  }

  function kinds() {
    return [
      ...byKey(
        KIND_IDS.map((kind) => ({
          word: KIND_WORDS[kind],
          why: KIND_WHYS[kind],
          recipe: { ...recipe, type: carryColor(recipe.type, kind) },
        })),
      ),
      ...otherShells(recipe.type).map(({ name: title, colors }) => made(title, colors.map(asOption))),
    ];
  }

  function colors() {
    const old = from.map(mod12);
    const plain = KINDS[kindOf(recipe.type)][0];
    const has = [...degreesOf(plain).values()];
    const usual = byKey(
      KINDS[kindOf(recipe.type)].map((type) => {
        const added = [...degreesOf(type).values()]
          .filter((tone) => !has.includes(tone))
          .map((tone) => mod12(recipe.root + tone));
        const stays = before ? added.filter((tone) => old.includes(tone)) : [];
        const why = stays.length
          ? `It keeps ${stays.map((tone) => spell(tone, chord)).join(" and ")} from ${name}.`
          : added.length
            ? `It adds ${added.map((tone) => spell(tone, chord)).join(" and ")}.`
            : "Nothing added.";
        return { word: COLOR_WORDS[type], why, recipe: { ...recipe, type }, hasColor: true };
      }),
    );
    const called = nameOf(notesOf(chord), chord.built);
    const { type } = recipe;
    const tonesOutside = (id: string) =>
      typeOf(id).tones.filter((tone) => !scale.includes(mod12(recipe.root + tone))).length;
    /** The ones that stay in the key first. */
    const near = (list: Color[]) => list.toSorted((a, b) => tonesOutside(a.type) - tonesOutside(b.type));
    const group = (title: string, list: Color[]) => made(title, near(list).map(asOption));
    return [
      ...usual,
      group(`Add to ${called}`, colorsWith(type)),
      group("Bend a note", bentColors(type)),
      group("Take one out", colorsWithout(type)),
      ...mixes(type).map(({ name: title, colors: list }) => group(title, list)),
      ...triadsOver(type, recipe.root).map(({ name: title, colors: list }) => group(title, list)),
      group("All of a scale", scaleColors(type)),
      ...uncentered(type, recipe.root).map(({ name: title, colors: list }) => made(title, list.map(asOption))),
      ...(before
        ? [
            made(
              `Mixed with ${name}`,
              chordsAround(
                type,
                from.map((note) => mod12(note - recipe.root)),
              ).map(asOption),
            ),
          ]
        : []),
    ];
  }
  function asOption({ word, why, type, isCrowned, isWordFirst }: Color): Option {
    const spread = isCrowned ? "crown" : recipe.spread;
    return { word, why, recipe: { ...recipe, type, spread }, hasColor: true, isWordFirst };
  }

  /** How a voice gets to a note from where it was. */
  function motion(note: number, was: number) {
    const by = note - was;
    if (!by) return "Stays";
    const way = by > 0 ? "up" : "down";
    return Math.abs(by) === 1 ? `Creeps ${way}` : Math.abs(by) === 2 ? `Steps ${way}` : `Leaps ${way}`;
  }

  function basses() {
    const [was] = from;
    const hand = chord.notes.slice(1);
    const option = (at: Placed, why: string): Option => {
      const isRoot = at.degree === 1;
      // Only the bass moves while the hand leaves room for it.
      const keeps = at.note < hand[0] && !chord.pins[0];
      return {
        word: before ? motion(at.note, was) : isRoot ? "Root" : `${ordinal(at.degree)}`,
        why,
        recipe: { ...recipe, bass: at },
        made: keeps ? { notes: [at.note, ...hand], more: chord.more ?? [] } : null,
      };
    };
    const own = [...degreesOf(recipe.type)].map(([degree, tone]) => {
      const note = bassNear(mod12(recipe.root + tone), was, hand[0]);
      return { degree, note };
    });
    const inChord = own
      .filter(({ note }) => note !== undefined)
      .sort(byDistance(was))
      .map((each) =>
        option(
          each,
          each.degree === 1
            ? "On its root, so it stands firmly."
            : `On its ${ordinal(each.degree)}, so it wants to move on.`,
        ),
      );
    const tones = own.map(({ note }) => mod12(note));
    const outside = (notes: number[]) =>
      [...new Set(notes)].filter((note) => note >= LOWEST_NOTE && note <= BASS_HIGHEST && !tones.includes(mod12(note)));
    const held = before ? outside([was]) : [];
    const to = after?.notes[0];
    const walks =
      to === undefined
        ? outside([chord.notes[0] - 1, chord.notes[0] + 1])
        : outside([to - 1, to + 1, to - 2, to + 2]).filter(
            (note) => scale.includes(mod12(note)) || Math.abs(note - to) === 1,
          );
    return [
      made("In the chord", inChord),
      made(
        `Held from ${name}`,
        held.map((note) => option({ degree: null, note }, "The bass stays while the chord over it changes.")),
      ),
      made(
        after ? `On the way to ${nameOf(notesOf(after), after.built)}` : "Beside the chord",
        walks
          .filter((note) => !held.includes(note))
          .map((note) =>
            option({ degree: null, note }, "A note outside the chord, one step from where the bass goes next."),
          ),
      ),
      made(
        "Any other note",
        range(12)
          .filter((tone) => !tones.includes(tone))
          .map((tone) => ({ degree: null, note: bassNear(tone, was, hand[0]) }))
          .filter(({ note }) => note !== undefined)
          .sort(byDistance(was))
          .map((each) => option(each, "A note from outside under the whole chord, so it is heard as another one.")),
      ),
      made(
        "Another octave",
        own.flatMap(({ degree, note }) =>
          [note - 12, note + 12]
            .filter((each) => each >= LOWEST_NOTE && each <= BASS_HIGHEST)
            .map((each) => option({ degree, note: each }, "The same part of the chord, an octave away.")),
        ),
      ),
    ];
  }

  function tops() {
    const was = from[TOP];
    const notes = [...degreesOf(recipe.type)]
      .flatMap(([degree, tone]) => {
        const up = was + mod12(recipe.root + tone - was);
        return [up, up - 12, up + 12, up - 24].map((note) => ({ degree, note }));
      })
      .filter(({ note }) => Math.abs(note - was) <= 14)
      .sort(byDistance(was));
    const option = ({ degree, note }: { degree: number; note: number }): Option => ({
      word: before ? motion(note, was) : ordinal(degree),
      why: `Its ${ordinal(degree)} is on top.`,
      recipe: { ...recipe, top: { degree, note } },
    });
    /** A note the chord doesn't have joins its color, so any melody can be harmonized from here. */
    const added = colorsWith(recipe.type).flatMap(({ type, tone, word, why }) => {
      const up = was + mod12(recipe.root + tone! - was);
      const degree = [...degreesOf(type)].find(([, each]) => each === tone)![0];
      return [up, up - 12]
        .filter((note) => Math.abs(note - was) <= 12)
        .map((note) => ({
          note,
          option: { word, why, recipe: { ...recipe, type, top: { degree, note } }, hasColor: true } as Option,
        }));
    });
    const newTops = made(
      "A new color on top",
      added.sort(byDistance(was)).map(({ option }) => option),
    );
    const isClose = ({ note }: { note: number }) => Math.abs(note - was) <= 2;
    const open = made("The shortest way", [
      { word: "Smoothest", why: "The top note goes where the hand moves least.", recipe: { ...recipe, top: null } },
    ]);
    if (!before) return [open, made("On top", notes.map(option)), newTops];
    const line = `${spell(was, before)} of ${name}`;
    return [
      open,
      made(`A line from the ${line}`, notes.filter(isClose).map(option)),
      made(`A leap from the ${line}`, notes.filter((each) => !isClose(each)).map(option)),
      newTops,
    ];
  }

  /** A note of the chord near where the hand was lowest. */
  function lowNear(tone: number) {
    const up = mod12(recipe.root + tone - from[1]);
    return from[1] + (up > 6 ? up - 12 : up);
  }

  function spreads() {
    return [
      made(
        before ? `From ${name}` : "The hand",
        SPREADS.map(({ spread, word, why }) => ({ word, why, recipe: { ...recipe, spread } })),
      ),
      made("The hand stands on", [
        ...(recipe.low
          ? [{ word: "Any note", why: "The lowest note is wherever the hand lands.", recipe: { ...recipe, low: null } }]
          : []),
        ...[...degreesOf(recipe.type)].map(([degree, tone]) => ({
          word: `Its ${ordinal(degree)}`,
          why: "The same notes turned over, so another one is lowest. The bass stays.",
          recipe: { ...recipe, low: { degree, note: lowNear(tone) } },
        })),
      ]),
      ...[...degreesOf(recipe.type)].map(([degree, tone]) =>
        made(
          `On its ${ordinal(degree)}, and`,
          SPREADS.filter(({ spread }) => spread).map(({ spread, word, why }) => ({
            word,
            why,
            recipe: { ...recipe, spread, low: { degree, note: lowNear(tone) } },
          })),
        ),
      ),
    ];
  }
}

const byDistance = (was: number) => (a: { note: number }, b: { note: number }) =>
  Math.abs(a.note - was) - Math.abs(b.note - was);
const intervalWord = (by: number) => (by ? `${by > 6 ? "−" : "+"}${Math.min(by, 12 - by)}` : "Same");
const isMinor = (type: ChordType | null) => type?.minor ?? false;
function ordinal(degree: number | null) {
  if (degree === null) return "Outside";
  const whole = Math.floor(degree);
  return degree === 1 ? "root" : degree === 3 ? "3rd" : `${whole < degree ? "higher " : ""}${whole}th`;
}
