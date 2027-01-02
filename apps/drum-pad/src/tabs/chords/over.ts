import {
  BASS_ROLES,
  type BassRole,
  chordsOver,
  chordsOverAll,
  type GroundNote,
  groundIndexAt,
  type LoopChord,
  nameOf,
  OVER_WAYS,
  type OverWay,
  VOICES,
  withNotes,
  withBass,
} from "@connorjohnlind/midi";
import type { Idea } from "./ideas.ts";

/** A chord or a loop over a bass that stays. `names` has the chords of a whole loop. */
export type OverIdea = Idea & { names?: string; isStrange?: boolean };

const ROLES: Record<BassRole, { name: string; why: string }> = {
  root: { name: "Root", why: "settled" },
  third: { name: "3rd", why: "lighter, wants to move" },
  fifth: { name: "5th", why: "floats" },
  seventh: { name: "7th", why: "pulls down" },
  color: { name: "Color", why: "open, vague" },
  outside: { name: "Not in it", why: "two things at once" },
};
const WAYS: Record<OverWay, { name: string; why: string }> = {
  plain: { name: "Settled", why: "The bass is the root wherever it moves" },
  smooth: { name: "Smooth", why: "The voices move as little as they can" },
  hidden: { name: "Floating", why: "The bass is rarely the root, so nothing quite lands" },
  held: { name: "One note on top", why: "The same top note over every chord" },
  open: { name: "Open", why: "No thirds, so neither major nor minor" },
  strange: { name: "Out of the key", why: "Every chord has notes from outside it" },
};

const sharedText = (before: number[] | null, over: number[]) => {
  if (!before) return "";
  const stay = over.filter((note) => before.includes(note)).length;
  return stay ? `${stay} of 4 voices ${stay === 1 ? "stays" : "stay"}` : "Every voice moves";
};

/** The bass under each chord of a loop: the line the Bass tab wrote, or the chord's own lowest note. */
export function bassesUnder(loop: LoopChord[], own: GroundNote[] | null): number[] {
  let start = 0;
  return loop.map(({ notes, length }) => {
    const note = own ? own[groundIndexAt(own, start).index].note : notes[0];
    start += length;
    return note;
  });
}

/** Chords for the bass under one chord of the loop, grouped by what it is in them. */
export function ideasOver(loop: LoopChord[], at: number, bass: number, scale: number[], take: number) {
  const before = loop.length > 1 ? loop[(at - 1 + loop.length) % loop.length].notes.slice(1) : null;
  const found = chordsOver(bass, scale, before, { skip: take });
  return BASS_ROLES.filter((role) => found[role].length).map((role) => ({
    ...ROLES[role],
    ideas: found[role].map(({ over, name, strange }): OverIdea => {
      return {
        id: `over ${at} ${bass} ${over.join()}`,
        word: name,
        name,
        why: sharedText(before, over),
        isStrange: strange > 0,
        loop: loop.with(at, withNotes(loop[at], withBass(bass, over))),
        ...{ at, play: [at] },
      };
    }),
  }));
}

/**
 * Chords for the whole bass at once. They change where the chords do now, or where the bass does when it moves more often.
 */
export function ideasOverAll(loop: LoopChord[], own: GroundNote[] | null, scale: number[], take: number): OverIdea[] {
  const basses = bassesUnder(loop, own);
  const ground =
    own && own.length > loop.length ? own : loop.map(({ length }, i): GroundNote => ({ note: basses[i], length }));
  return OVER_WAYS.flatMap((way) => {
    const overs = chordsOverAll(ground, scale, way, { take });
    if (!overs) return [];
    const made = ground.map(({ note, length }, i): LoopChord => ({
      length,
      notes: withBass(note, overs[i]),
      pins: Array<boolean>(VOICES).fill(false),
    }));
    return [
      {
        id: `over all ${way} ${take} ${ground.map(({ note }) => note)}`,
        word: WAYS[way].name,
        name: WAYS[way].name,
        why: WAYS[way].why,
        names: made.map(({ notes }) => nameOf(notes)).join("\u2002"),
        loop: made,
        ...{ at: 0, play: made.map((_, i) => i) },
      },
    ];
  });
}
