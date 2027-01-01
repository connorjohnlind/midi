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
  type WrittenLine,
} from "@connorjohnlind/midi";

const OCTAVE = 12;
const LOWEST = 12;
const HIGHEST = 84;

/** What an earlier version saved for a line: a row of random notes, and maybe notes from a link or written by hand. */
type OldLine = {
  channel: number;
  muted: boolean;
  knobs: { register: number };
  written?: WrittenLine | null;
  phrase?: { slots: { degree: number; alter: number; on: boolean; length: number }[]; isOn: boolean };
};
export type SavedMelodics = MelodicsState | { lines: OldLine[] };

/** The saved lines. Notes written with an earlier version stay, and its generated rows give way to new tunes. */
export function readMelodics(saved: SavedMelodics | undefined, key: Key): MelodicsState {
  const { lines: fresh } = melodicsStart(homeChord(key));
  if (!saved) return { lines: fresh };
  return {
    lines: fresh.map((line, i) => {
      const old = saved.lines[i];
      return !old ? line : "melody" in old ? old : fromOld(old, line, key);
    }),
  };
}

function fromOld({ channel, muted, knobs, written, phrase }: OldLine, line: Line, key: Key): Line {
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
  return { channel, muted, melody: written ? melodyFrom(written) : line.melody };
}

/** A melody that plays exactly as it is written, wherever the journey goes, until something is changed. */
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
