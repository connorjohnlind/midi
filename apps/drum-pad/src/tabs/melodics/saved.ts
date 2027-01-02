import {
  homeChord,
  type Key,
  type Line,
  type Melody,
  type MelodicsState,
  melodicsStart,
  moveBy,
  nearest,
  newMelodySettings,
  onKeys,
  rubs,
  type WrittenLine,
} from "@connorjohnlind/midi";
import { type OldRow, writeRow } from "./oldRows.ts";

const OCTAVE = 12;
const LOWEST = 12;
const HIGHEST = 84;

/** What an earlier version saved for a line: a row of random notes, and maybe notes from a link or written by hand. */
type OldLine = OldRow & {
  channel: number;
  muted: boolean;
  written?: WrittenLine | null;
  phrase?: { slots: { degree: number; alter: number; on: boolean; length: number }[]; isOn: boolean };
};
export type SavedMelodics = MelodicsState | { lines: OldLine[]; linked?: boolean };

/** Four lines without a note. */
const emptyLines = (lines: Line[]): Line[] =>
  lines.map((line) => ({ ...line, muted: false, melody: { ...line.melody, notes: [] } }));
const KEYS: Key[] = Array.from({ length: 2 * OCTAVE }, (_, i) => ({
  root: i % OCTAVE,
  mode: i < OCTAVE ? "minor" : "major",
}));
/** The melodies earlier versions began with, in every key. They aren't yours unless something was changed. */
const firstMelodies = (id: number) => KEYS.map((key) => JSON.stringify(melodicsStart(homeChord(key)).lines[id].melody));

/** The saved lines. An earlier version's notes and rows play as they did over the key's home chord. */
export function readMelodics(saved: SavedMelodics | undefined, key: Key): MelodicsState {
  const fresh = emptyLines(melodicsStart(homeChord(key)).lines);
  if (!saved) return { lines: fresh };
  return {
    lines: fresh.map((line, i) => {
      const old = saved.lines[i];
      if (!old) return line;
      if ("melody" in old) {
        const isFirst = old.melody.notes.length > 0 && firstMelodies(i).includes(JSON.stringify(old.melody));
        return isFirst ? { ...line, channel: old.channel } : old;
      }
      // Line B could read line A's row with its own knobs.
      const { row } = "linked" in saved && saved.linked ? (saved.lines[0] as OldLine) : old;
      return fromOld({ ...old, row }, line, key);
    }),
  };
}

function fromOld(old: OldLine, line: Line, key: Key): Line {
  const { channel, muted, knobs, written, phrase } = old;
  const { root, scale } = homeChord(key);
  if (phrase?.isOn) {
    const middle = Math.round(28 + 44 * knobs.register);
    const low = Math.floor((middle - 5) / OCTAVE) * OCTAVE;
    const home = nearest([root], middle);
    let at = 0;
    const notes = phrase.slots.flatMap(({ degree, alter, on, length }) => {
      const pitch = onKeys(moveBy(home, degree, scale) + alter, low);
      const note = on && length ? [{ at, length, pitch, pinned: true }] : [];
      at += length;
      return note;
    });
    if (notes.length) return { channel, muted, melody: { ...asWritten(at, low), accents: line.melody.accents, notes } };
  }
  if (written) return { channel, muted, melody: melodyFrom(written) };
  const chord = homeChord(key);
  const row = writeRow(old, chord);
  if (!row.notes.length) return { channel, muted: true, melody: line.melody };
  // A row moved with the chords. One with a note that rubs at home stays as it is, or that note would change.
  const isClean = row.notes.every(
    ({ note }) => !rubs(note % OCTAVE, chord.tones) || chord.tones.includes(note % OCTAVE),
  );
  return { channel, muted, melody: { ...melodyFrom(row), harmony: isClean ? "follow" : "stay" } };
}

/** A melody that plays exactly as it is written until something is changed. */
const asWritten = (steps: number, low: number): Omit<Melody, "notes"> => ({
  ...newMelodySettings(),
  steps,
  low,
  seed: 1,
  leash: 0,
  harmony: "stay",
  accents: [],
});

export function melodyFrom({ steps, notes }: WrittenLine): Melody {
  const lowest = Math.min(...notes.map(({ note }) => note));
  const low = Math.max(LOWEST, Math.min(HIGHEST, Math.floor(lowest / OCTAVE) * OCTAVE));
  return {
    ...asWritten(steps, low),
    notes: notes.map(({ step, note, length, velocity }, i) => ({
      at: step,
      length: Math.min(length, (notes[i + 1]?.step ?? steps) - step),
      pitch: note,
      velocity,
    })),
  };
}
