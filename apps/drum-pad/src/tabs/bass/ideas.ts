import {
  BASS_ROLES,
  type BassRole,
  chordsOver,
  chordsOverAll,
  type GroundNote,
  nameOf,
  OVER_WAYS,
  type OverWay,
} from "@connorjohnlind/midi";

export type OverIdea = {
  id: string;
  name: string;
  why: string;
  /** What its chords are called, in an idea for all of them. */
  names?: string;
  isStrange?: boolean;
  ground: GroundNote[];
  /** The note it is for, or null for all of them. */
  index: number | null;
};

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

/** Chords for one note of the ground, grouped by what the note is in them. */
export function ideasOver(ground: GroundNote[], index: number, scale: number[], take: number) {
  const before = ground.length > 1 ? ground[(index - 1 + ground.length) % ground.length].over : null;
  const found = chordsOver(ground[index].note, scale, before, { skip: take });
  return BASS_ROLES.filter((role) => found[role].length).map((role) => ({
    ...ROLES[role],
    ideas: found[role].map(({ over, name, strange }): OverIdea => ({
      id: `${index} ${name} ${over.join()}`,
      name,
      why: sharedText(before, over),
      isStrange: Boolean(strange),
      ground: ground.with(index, { ...ground[index], over }),
      index,
    })),
  }));
}

/** Chords for the whole ground at once. Some can be left as they are. */
export function ideasOverAll(ground: GroundNote[], scale: number[], take: number): OverIdea[] {
  const put = (overs: number[][]) => ground.map((each, i) => ({ ...each, over: overs[i] }));
  const names = (overs: number[][]) => overs.map((over, i) => nameOf([ground[i].note, ...over])).join("\u2002");
  // With some chords already there, the smooth way keeps them.
  const isPart = ground.some(({ over }) => over) && ground.some(({ over }) => !over);
  return OVER_WAYS.flatMap((way) => {
    const isRest = isPart && way === "smooth";
    const overs = chordsOverAll(ground, scale, way, { fixed: isRest, take });
    if (!overs) return [];
    const told = isRest ? { name: "Fill the rest", why: "Yours stay, and the voices move little" } : WAYS[way];
    return [{ ...told, id: `${told.name} ${take}`, names: names(overs), ground: put(overs), index: null }];
  });
}
