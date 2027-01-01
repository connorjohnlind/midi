/** Writes whole beats onto the lines, from a few knobs for the beat and a behavior for each line. */
import {
  type Behavior,
  behaviorAt,
  CHAOS_START,
  LINE_START,
  phraseOf,
  reshape,
  STEPS,
  WRITE_START,
  writeBeat,
  type WriteKnob,
  type WriteKnobs,
  type WriterRow,
} from "@connorjohnlind/midi";
import { takeBars } from "./drums.ts";
import { type DrumPart, type DrumsNow, edit, kit } from "./state.ts";

export const wayOf = ({ way, isHeld }: DrumPart, line: number) => (isHeld ? "keep" : (way ?? behaviorAt(line)));
export const chaosOf = (part: DrumPart, line: number) => part.chaos ?? CHAOS_START[wayOf(part, line)];
const rankOf = ({ rank }: DrumPart, line: number) => rank ?? line;
/** The lines by who comes first. The first is the anchor, and each fits around the ones before it. */
export const orderNow = ({ parts } = kit.get()) =>
  parts.map((_, line) => line).sort((a, b) => rankOf(parts[a], a) - rankOf(parts[b], b) || a - b);

type Writing = Pick<DrumsNow, "parts" | "writer">;
const rowsOf = ({ parts, beat }: Pick<DrumsNow, "parts" | "beat">): WriterRow[] =>
  parts.map((part, line) => ({ way: wayOf(part, line), chaos: chaosOf(part, line), kept: beat.home[line] }));
/** The beat that some knobs write, without putting it on the lines. */
export const beatAt = (now: DrumsNow, knobs: Partial<WriteKnobs> = {}) =>
  writeBeat({
    seed: now.writer.seed,
    knobs: { ...now.writer.knobs, ...knobs },
    rows: rowsOf(now),
    order: orderNow(now),
  });

/** Puts what is written now on the lines. What was tapped by hand stays, unless it is another beat altogether. */
function write(change: Partial<Writing>, what = "", isOther = false) {
  const next = { ...kit.get(), ...change };
  const lines = beatAt(next);
  const isWritten = (line: number) => wayOf(next.parts[line], line) !== "keep";
  edit(
    (beat, bar) =>
      reshape(
        {
          ...beat,
          phases: beat.phases.map((phase, line) => (isWritten(line) ? 0 : phase)),
          taps: beat.taps.map((taps, line) => (isWritten(line) && isOther ? {} : taps)),
        },
        bar,
        {
          figure: beat.figure.map((own, line) => (isWritten(line) ? lines[line] : own)),
          // What shapes a line by hand would hide what is written here. How it sounds stays.
          values: beat.values.map((own, line) =>
            isWritten(line)
              ? { ...own, length: null, amount: null, even: LINE_START.even, turn: LINE_START.turn }
              : own,
          ),
        },
      ),
    what,
    { ...change, picks: {} },
  );
}

const newSeed = () => Math.floor(Math.random() * 2 ** 31);
/** Turns knobs of the beat. Turns of the same ones are undone together. */
export function setWriter(knobs: Partial<WriteKnobs>) {
  const { writer } = kit.get();
  const next = { ...writer, knobs: { ...writer.knobs, ...knobs } };
  write({ writer: next }, `write ${Object.keys(knobs).join()}`);
  // A take is as long as the phrase.
  if (phraseOf(next.knobs) !== phraseOf(writer.knobs)) takeBars.fit(phraseOf(next.knobs) * STEPS);
}
export const resetWriter = (name: WriteKnob) => setWriter({ [name]: WRITE_START[name] });
/** Another beat from the same knobs. */
export const writeOther = () => write({ writer: { ...kit.get().writer, seed: newSeed() } }, "", true);

const changePart = (line: number, part: Partial<DrumPart>) =>
  kit.get().parts.map((own, i) => (i === line ? { ...own, ...part } : own));
/** Changes how a line moves. Its chaos goes to where that usually starts. */
export const setWay = (line: number, way: Behavior) =>
  write({ parts: changePart(line, { way, chaos: undefined, isHeld: false }) });
/** Leaves a line as it is when a beat is written, or writes it again the way it moved before. */
export function toggleHeld(line: number) {
  const part = kit.get().parts[line];
  if (wayOf(part, line) !== "keep") return write({ parts: changePart(line, { isHeld: true }) });
  const way = part.way === "keep" ? undefined : part.way;
  write({ parts: changePart(line, { isHeld: false, way }) });
}
export const setChaos = (line: number, chaos: number) => write({ parts: changePart(line, { chaos }) }, `chaos ${line}`);
const ranked = (order: number[], parts = kit.get().parts) =>
  parts.map((part, line) => ({ ...part, rank: order.indexOf(line) }));
/** Makes a line the one that the others fit around. The rest keep their order after it. */
export const setAnchor = (line: number) =>
  write({ parts: ranked([line, ...orderNow().filter((other) => other !== line)]) });
/** Another order and other amounts of chaos for the lines that are written. */
export function shuffleLines() {
  const order = orderNow()
    .map((line) => ({ line, at: Math.random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ line }) => line);
  const parts = ranked(order).map((part, line) =>
    wayOf(part, line) === "keep" ? part : { ...part, chaos: Math.round(Math.random() * 20) / 20 },
  );
  write({ parts });
}
