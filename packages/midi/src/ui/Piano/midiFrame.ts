import type { MidiNote, MidiPart } from "../types.ts";

export type MidiFrame = {
  /** Pitches that light up. */
  active: Set<string>;
  /** Pitches the melody and the chord play together, which light up brighter. */
  accent: Set<string>;
  /** Every sounding pitch, switched off or not: they set the labels. */
  sounding: Set<string>;
};

type MidiFrameParams = {
  notes: MidiNote[];
  time: number;
  playing: boolean;
  /** Whether the piano has pills under it. */
  hasPills: boolean;
  shownParts?: MidiPart[];
  /** When a note's highlight ends, if not at the end of the note. */
  litEndByNote?: Map<MidiNote, number>;
};

/**
 * The song's notes to draw on the keys at one moment. While the song is
 * paused, the pills own the keys: drawing the paused chord too would mix it
 * into whichever pill is picked next.
 */
export const getMidiFrame = ({
  notes,
  time,
  playing,
  hasPills,
  shownParts,
  litEndByNote,
}: MidiFrameParams): MidiFrame => {
  const active = new Set<string>();
  const accent = new Set<string>();
  const sounding = new Set<string>();
  const frame = { active, accent, sounding };

  if ((!playing && hasPills) || time <= 0) return frame;

  const chord = new Set<string>();
  const melody = new Set<string>();
  for (const note of notes) {
    const litEnd = litEndByNote?.get(note) ?? note.time + Math.max(0.02, note.duration);
    if (time < note.time || time >= litEnd) continue;
    sounding.add(note.pitch);
    if (note.role && shownParts && !shownParts.includes(note.role)) continue;
    active.add(note.pitch);
    if (note.role === "chord" || note.role === "bass") chord.add(note.pitch);
    else melody.add(note.pitch);
  }
  for (const pitch of melody) {
    if (chord.has(pitch)) accent.add(pitch);
  }

  return frame;
};
