import { chordIndexAt, type LoopChord, type Play, type SoundingNote } from "@connorjohnlind/midi/engine";

const VELOCITY = 100;

export type ChordOutput = {
  /** 1-16, for voices 1 to 4. */
  channel: number;
  bassChannel: number;
  /** Whether a note that stays from one chord to the next is struck again. */
  strikeAgain: boolean;
};

/**
 * Plays a loop of chords as held notes. It checks every 16th, so a change to the
 * chord that is sounding is heard at once.
 */
export function createChordPlay(read: () => ChordOutput & { loop: LoopChord[] }): Play {
  const held: SoundingNote[] = [];
  return (step, at, notes) => {
    const { loop, channel, bassChannel, strikeAgain } = read();
    const { index, start, end } = chordIndexAt(loop, step);
    const isFirst = step === start;
    // While the page is hidden a note can't ring until its end is due, so each chord is only struck once.
    if (notes.background && !isFirst) return;
    loop[index].notes.forEach((note, voice) => {
      const to = voice ? channel : bassChannel;
      const now = held[voice];
      if (now && notes.isSounding(now)) {
        if (now.note === note && now.channel === to && !(isFirst && strikeAgain)) {
          now.endTick = at.tickOf(end);
          return;
        }
        notes.end(now, at.tick);
      }
      held[voice] = notes.start({ channel: to, note, velocity: VELOCITY, time: at.time }, at.tickOf(end));
    });
  };
}
