import {
  createMelodics,
  createTake,
  createValue,
  type KnobId,
  type Line,
  type LineId,
  type MelodicsState,
  melodicsStart,
  newRow,
  type Row,
  START,
  STEPS,
  type WrittenLine,
} from "@connorjohnlind/midi";
import { harmony, transport } from "../../services.ts";
import { latest, save, saved, type Settings } from "../../settings.ts";

export const melodics = createMelodics(harmony, saved.melodics);
melodics.state.onChange((state) => save("melodics", state));

/** The knobs that change how a written line plays. The others shape a row. */
export const WRITTEN_KNOBS: KnobId[] = ["drop", "swing", "accent"];

/** Shows written lines, played as written until a knob is turned. One that is missing is muted. */
export function openLines(written: [WrittenLine | null, WrittenLine | null]) {
  const open = (line: Line, i: number): Line =>
    written[i] ? { ...line, written: written[i], knobs: START, muted: false } : { ...line, muted: true };
  const [a, b] = melodics.state.get().lines;
  melodics.state.set({ ...melodics.state.get(), linked: false, lines: [open(a, 0), open(b, 1)] });
  // Record then takes the whole of the longest line.
  const steps = Math.max(...written.map((line) => line?.steps ?? 0));
  takeBars.set(TAKE_BARS.find((bars) => bars * STEPS >= steps)!);
}

export function keepLines() {
  melodics.state.set(melodics.state.get());
  takeBars.set(takeBars.get());
}

/** Brings the saved lines back, on the channels chosen since. */
export function putBackLines() {
  const before: MelodicsState = latest().melodics ?? melodicsStart();
  const [a, b] = melodics.state.get().lines;
  const lines: [Line, Line] = [
    { ...before.lines[0], channel: a.channel },
    { ...before.lines[1], channel: b.channel },
  ];
  melodics.state.set({ ...before, lines });
  takeBars.set(takeBarsIn(latest()));
}

/** Fills a line with new notes, in place of a written one too. */
export function startRow(id: LineId, row: Row = newRow(Math.floor(Math.random() * 2 ** 31))) {
  if (melodics.state.get().lines[id].written) melodics.change(id, { written: null });
  melodics.setRow(id, row);
}

/** The numbers of bars a take can last, up to the longest pattern of an Elektron box. */
export const TAKE_BARS = [1, 2, 4, 8];
const takeBarsIn = ({ melodicsTakeBars: bars }: Settings) => (bars && TAKE_BARS.includes(bars) ? bars : 4);
export const takeBars = createValue(takeBarsIn(saved));
takeBars.onChange((bars) => save("melodicsTakeBars", bars));

/** Plays the lines that aren't muted once for the box to record. */
export const melodicsTake = createTake(transport, {
  length: () => takeBars.get() * STEPS,
  begin: () => {
    melodicsPlayer.stop();
    return melodics.play;
  },
});
export const melodicsPlayer = transport.add(melodics.play);
melodicsPlayer.onChange(() => melodicsPlayer.on && melodicsTake.cancel());
