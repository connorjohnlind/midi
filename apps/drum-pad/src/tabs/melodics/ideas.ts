import {
  CYCLE_SETS,
  type Key,
  type Line,
  type LineId,
  type Melody,
  type MelodyMove,
  moveMelody,
  moveTogether,
  resizeMelody,
  shiftMelody,
  slowMelody,
  speedMelody,
  type TogetherMove,
  way,
  weave,
  written,
} from "@connorjohnlind/midi";
import { harmony } from "../../services.ts";
import { melodics } from "./melodics.ts";

export type Idea = {
  id: string;
  name: string;
  /** What it does, in a few words. */
  text: string;
  /** Why it works. */
  why: string;
  /** Who works this way, or where it is heard. */
  from?: string;
  lines: Line[];
};
type Words = Omit<Idea, "id" | "lines">;
/** What an idea changes: the open line, or how several go together. */
export type IdeaGroup = "line" | "lines";

const NOTES: Partial<Record<MelodyMove, Words>> = {
  ownHabits: {
    name: "Same habits",
    text: "New order, same steps",
    why: "From each note it only goes where your tune has already gone, so it sounds like you.",
    from: "Autechre let chains like this write most of Oversteps.",
  },
  oneNote: {
    name: "One note",
    text: "The chords do the moving",
    why: "The same note means something new over each chord.",
    from: "Thom Yorke sings Dawn Chorus this way.",
  },
  holdColor: {
    name: "Hold a color",
    text: "Long, open notes",
    why: "A long note just outside the chord feels open, as if it is not finished yet.",
    from: "Heard in Olson and Pulsewidth.",
  },
  keepComingBack: {
    name: "Keep coming back",
    text: "One note in between",
    why: "One note stays still, so every other note sounds like it moves around it.",
    from: "Heard in Alpha And Omega and Vordhosbn.",
  },
  newEnding: {
    name: "Same start, new end",
    text: "Repeats, then lands",
    why: "You remember the start, so the new ending feels like an answer.",
    from: "Heard in Avril 14th and Xtal.",
  },
  phraseLower: {
    name: "Move the phrase",
    text: "Again, from elsewhere",
    why: "The ear knows the shape, so it can go somewhere new without getting lost.",
    from: "Heard in Chromakey Dreamcoat.",
  },
  threeNotes: {
    name: "Only a few notes",
    text: "Less is easier",
    why: "With so few notes, each one matters more.",
    from: "Heard in Julie And Candy and 1969.",
  },
  walkHome: {
    name: "Walk down home",
    text: "Ends in small steps",
    why: "Small steps to the home note tell the ear that the phrase is over.",
    from: "Heard in Pyramid Song and Reckoner.",
  },
  arpeggio: {
    name: "Roll the chord",
    text: "Its notes, in order",
    why: "The line alone lets you hear which chord is playing.",
    from: "Heard in Weird Fishes.",
  },
};

const RHYTHMS: Partial<Record<MelodyMove, Words>> = {
  turnThree: {
    name: "A few notes turning",
    text: "A new place each time",
    why: "A few notes never line up with the rhythm, so each turn sounds different.",
    from: "Heard in Reach For The Dead and 5-9-78.",
  },
  everyThree: {
    name: "Odd steps",
    text: "Rolls across the beat",
    why: "It pulls against the beat and meets it again a few bars later.",
    from: "Heard in Eggshell and Myxomatosis.",
  },
  leanOver: {
    name: "Lean over the bar",
    text: "Holds into the next",
    why: "The chord changes under a note that is still sounding, so the join is softer.",
    from: "Heard in Alberto Balsalm and Roygbiv.",
  },
  longLongShort: {
    name: "Long and short",
    text: "An uneven pulse",
    why: "Long hits push toward short ones, so it leans forward.",
    from: "Heard in Autriche.",
  },
  breathe: { name: "Breathe", text: "Silence at the end", why: "The silence lets you hear the last note ring." },
};

const TOGETHER: Record<TogetherMove, Words> = {
  fillGaps: {
    name: "Fill the gaps",
    text: "They share one rhythm",
    why: "Each line listens to the others all the time, so they share one tune even while they change.",
    from: "Autechre let voices listen to each other on Oversteps.",
  },
  canon: {
    name: "One after another",
    text: "The same tune, later",
    why: "You hear the tune again a moment apart, so a few lines make one texture.",
  },
  twoSpeeds: {
    name: "Two speeds",
    text: "The same tune, slower",
    why: "The slow one gives the fast one something to stand on, and they share every note.",
  },
  slideApart: {
    name: "Slide apart",
    text: "Each a little shorter",
    why: "They start as one, drift apart, and meet again much later.",
  },
  singLower: {
    name: "Sing along",
    text: "The rhythm, other notes",
    why: "Voices that move together make even a simple tune fuller.",
  },
};

type Setting = Words & { make: (melody: Melody, over: { take?: number }) => Melody | null };
const SETTINGS: Setting[] = [
  {
    name: "Rarely repeats",
    text: "Odd loops of notes",
    why: "Notes and accents loop at their own lengths, so they take a long time to meet.",
    make: (melody, over) =>
      melody.notes.length < 4
        ? null
        : {
            ...written(melody),
            pitchLoop: Math.min(way(over, [7, 5, 6, 3]), melody.notes.length - 1),
            accents: Array.from({ length: way(over, [9, 7, 11, 13, 5], 1) }, (_, i) => i % 3 === 0),
          },
  },
  {
    name: "Twice as slow",
    text: "The same tune, wider",
    why: "Every note gets twice the room, so the chords change under it more often.",
    make: slowMelody,
  },
  {
    name: "Twice as fast",
    text: "The same tune, closer",
    why: "It comes round twice as often and starts to work like a rhythm.",
    make: speedMelody,
  },
];

/** What changes from round to round. */
const CHANGES: Setting[] = [
  {
    name: "Moving hits",
    text: "The same notes return",
    why: "The pitches are a thread to follow while the rhythm never settles.",
    make: (melody) => ({ ...melody, leash: Math.max(melody.leash, LIVELY), changes: "rhythm" }),
  },
  {
    name: "Steady hits",
    text: "Only the notes wander",
    why: "The rhythm holds everything together while the notes wander.",
    make: (melody) => ({ ...melody, leash: Math.max(melody.leash, LIVELY), changes: "notes" }),
  },
];
/** What happens when the chord changes. The one in use changes nothing, so it is left out. */
const CHORDS: Setting[] = [
  {
    name: "Never move",
    text: "Chords change under it",
    why: "The same note feels different over each chord. Some may rub, and that is the color.",
    from: "Heard in Flim and Reach For The Dead.",
    make: (melody) => ({ ...melody, harmony: "stay" }),
  },
  {
    name: "Go with the chords",
    text: "The shape follows",
    why: "The line and the chord travel together, so it sounds sure of itself.",
    from: "Heard in Happy Cycling and Alpha And Omega.",
    make: (melody) => ({ ...melody, harmony: "follow" }),
  },
  {
    name: "Outline the chords",
    text: "Only chord notes",
    why: "The melody alone lets you hear which chord is playing.",
    make: (melody) => ({ ...melody, harmony: "chord" }),
  },
  {
    name: "Soften the clashes",
    text: "Only a rub moves",
    why: "The tune stays where it is, and only a note that rubs against the chord steps aside.",
    make: (melody) => ({ ...melody, harmony: "fit" }),
  },
];
/** How much a line changes at least once an idea is about its changes. */
const LIVELY = 0.6;

/** How many bars two ways of playing are compared over. */
const COMPARED = 8;

/** Whether some line of `lines` sounds different from before. */
function isHeard(lines: Line[], before: Line[]) {
  const read = (all: Line[]) =>
    all.map(({ muted }, id) =>
      muted
        ? null
        : Array.from({ length: COMPARED }, (_, bar) =>
            melodics.barOf(id, bar, all).map(({ step, note, length, velocity }) => [step, note, length, velocity]),
          ),
    );
  return JSON.stringify(read(lines)) !== JSON.stringify(read(before));
}

const hitsOf = ({ notes, steps }: Melody) =>
  Array.from({ length: steps }, (_, step) => notes.some(({ at }) => at === step));

/** The lines a change over several lines writes: every other one that plays, or the next one while none does. */
const othersOf = (lines: Line[], id: LineId) => {
  const playing = lines.flatMap(({ muted }, i) => (i === id || muted ? [] : [i]));
  return playing.length ? playing : [(id + 1) % lines.length];
};

/**
 * What could come next, worked out from the lines by fixed rules. Every `take` makes the same ideas in another way, and
 * one that would change nothing is left out.
 */
export function ideasFor(group: IdeaGroup, lines: Line[], id: LineId, ids: LineId[], key: Key, take: number): Idea[] {
  const over = { chordAt: harmony.chordAt, home: key.root, take };
  const each = (make: (melody: Melody, i: number) => Melody | null) => {
    const made = lines.map((line, i) => {
      const next = ids.includes(i) ? make(line.melody, i) : null;
      return next?.notes.length ? { ...line, melody: next } : line;
    });
    return made.some((line, i) => line !== lines[i]) && isHeard(made, lines) ? made : null;
  };
  const moves = (words: Partial<Record<MelodyMove, Words>>) =>
    (Object.entries(words) as [MelodyMove, Words][]).map(([move, about]) => ({
      ...about,
      id: move as string,
      lines: each((melody) => moveMelody(melody, move, over)),
    }));
  const settings = (list: Setting[]) =>
    list.map(({ make, ...about }) => ({ ...about, id: about.name, lines: each((melody) => make(melody, over)) }));

  const found = {
    line: () => [...moves(NOTES), ...moves(RHYTHMS), ...settings(SETTINGS), ...settings(CHORDS), ...settings(CHANGES)],
    lines: () => {
      const others = othersOf(lines, id);
      const ids = [id, ...others];
      const shaped = lines.map((line, i) => (ids.includes(i) ? { ...line, muted: false } : line));
      const fitted = (make: (melody: Melody, place: number) => Melody) =>
        shaped.map((line, i) => (ids.includes(i) ? { ...line, melody: make(line.melody, ids.indexOf(i)) } : line));
      const against = CYCLE_SETS.filter(({ cycles }) => cycles.length > 1).map(({ name, cycles }) => ({
        name,
        text: `${cycles.slice(0, ids.length).join(" and ")} steps`,
        why: "Each line starts over at its own length, so they drift apart and take a long time to meet.",
        id: `lengths ${name}`,
        lines: fitted((melody, place) => resizeMelody(melody, around(cycles, place))),
      }));
      const shifts = weave(
        ids.map((i) => hitsOf(lines[i].melody)),
        "apart",
      );
      const gaps = {
        name: "Step aside",
        text: "Each where others rest",
        why: "Every line keeps its tune and only starts later, where it meets the fewest hits of the others.",
        id: "aside",
        lines: shifts.some(Boolean) ? fitted((melody, place) => shiftMelody(melody, shifts[place])) : null,
      };
      const moves = (Object.entries(TOGETHER) as [TogetherMove, Words][]).map(([move, about]) => {
        const made = moveTogether(
          lines.map(({ melody }) => melody),
          id,
          others,
          move,
          over,
        );
        const next =
          made && lines.map((line, i) => ({ ...line, melody: made[i], muted: line.muted && !others.includes(i) }));
        return { ...about, id: move as string, lines: next };
      });
      return [...moves, gaps, ...against];
    },
  }[group]();
  return found.flatMap(({ lines: made, ...idea }) => (made ? [{ ...idea, lines: made }] : []));
}

const around = <T>(list: readonly T[], at: number) => list[at % list.length];
