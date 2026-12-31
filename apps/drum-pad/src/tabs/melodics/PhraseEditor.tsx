import {
  isNote,
  KEYS_ABOVE,
  type LineId,
  lowestKey,
  MOST_PHRASE_STEPS,
  MOST_SLOT_STEPS,
  mod,
  shiftSteps,
  type Slot,
  slotDuring,
  slotNote,
  startsOf,
  stepsIn,
  STEPS,
} from "@connorjohnlind/midi";
import { Button, Knob, Toggle, useValue } from "@connorjohnlind/ui";
import type { ReactNode } from "react";
import { Keyboard, type KeyMark } from "../../Keyboard.tsx";
import { fullName } from "../../keyLayout.ts";
import { barsText } from "../../text.ts";
import { stepsText } from "./knobs.ts";
import { melodics } from "./melodics.ts";
import {
  addNote,
  choose,
  chosen,
  clearNotes,
  copyLine,
  goBack,
  hold,
  page,
  type PhrasePage,
  removeNote,
  toggleRest,
  togglePin,
  turnLength,
  turnNote,
  writeKey,
} from "./phrase.ts";
import { WrittenNotes } from "./WrittenNotes.tsx";

const KNOB_SIZE = 44;
const OCTAVE = 12;

type PhraseProps = {
  id: LineId;
  /** The step of the song playing now, or null. */
  step: number | null;
};

/** What a line's own notes look like at a step. */
function readPhrase(id: LineId, step: number | null) {
  const slots = melodics.slotsOf(id)!;
  const { knobs, muted } = melodics.state.get().lines[id];
  const at = step ?? 0;
  const played = melodics.playedOf(id);
  const since = melodics.phraseStep(at);
  const noteOf = (slot: Slot, i: number) => slotNote(slot, melodics.placeOf(id, i, at));
  const during = step === null || muted ? -1 : slotDuring(played, knobs, since);
  const start = during < 0 ? null : melodics.startOf(id, during, at);
  // Drop can silence it, and Transpose can move it.
  const sounding = start === null || start > at ? null : melodics.noteOf(id, start);
  return { slots, played, knobs, muted, since, noteOf, now: sounding ? during : -1, sounding: sounding?.note ?? null };
}

/** The notes you wrote on a roll and on 25 keys, and the buttons for the chosen one. */
export const PhraseEditor = ({ id, step }: PhraseProps) => {
  const slot = useValue(chosen)[id];
  const { slots, played, knobs, muted, since, noteOf, sounding } = readPhrase(id, step);
  const total = stepsIn(slots);
  const loop = stepsIn(played);
  const { count, all } = melodics.loopOf(id);
  const starts = startsOf(slots);
  const now = slots[slot];
  const low = lowestKey(knobs);

  const marks = new Map<number, KeyMark>();
  const mark = (note: number, part: Partial<KeyMark>) => marks.set(note, { note, ...marks.get(note), ...part });
  for (let note = low; note <= low + KEYS_ABOVE; note += OCTAVE) mark(note, { label: fullName(note) });
  slots.forEach((each, i) => isNote(each) && mark(noteOf(each, i), { badge: "dot" }));
  const target = isNote(now) ? noteOf(now, slot) : null;
  if (target !== null) mark(target, { className: "chosen", label: fullName(target) });
  if (sounding !== null) mark(sounding, { className: sounding === target ? "on chosen" : "on" });

  return (
    <>
      {total ? (
        <WrittenNotes
          line={melodics.phraseLine(id, step ?? 0)!}
          step={step === null || !loop ? null : mod(since - shiftSteps(knobs), loop)}
          until={loop}
          muted={muted}
          chosen={now.length ? { step: starts[slot], length: now.length } : null}
          onChoose={(at) =>
            choose(
              id,
              starts.findLastIndex((start, i) => slots[i].length > 0 && start <= at),
            )
          }
        />
      ) : (
        <p className="phrase-empty">No notes yet. Press a key to write the first one.</p>
      )}
      <Keyboard
        low={low}
        label={`Keys to write note ${slot + 1}`}
        marks={[...marks.values()]}
        onPress={(note) => writeKey(id, note)}
      />
      <p className="phrase-info" role="status">
        <span>
          Note {slot + 1}: {!now.length ? "empty" : `${now.on ? fullName(target!) : "rest"}, ${stepsText(now.length)}`}
          {now.pinned ? ", pinned" : ""}
        </span>
        <span>
          {lengthText(loop)}
          {count < all ? `, ${count} of ${all} notes` : ""}
        </span>
      </p>
      <div className="actions phrase-actions">
        <Action onClick={() => toggleRest(id, slot)}>{isNote(now) ? "Rest" : "Note"}</Action>
        <Action onClick={() => togglePin(id, slot)}>{now.pinned ? "Unpin" : "Pin"}</Action>
        <Action off={!now.length || !slots.some(({ length }) => !length)} onClick={() => addNote(id)}>
          Add
        </Action>
        <Action off={!now.length} onClick={() => removeNote(id)}>
          Delete
        </Action>
      </div>
    </>
  );
};

const lengthText = (steps: number) => {
  const text = steps && steps % STEPS === 0 ? barsText(steps / STEPS) : stepsText(steps);
  return `Loop: ${text}${steps === MOST_PHRASE_STEPS ? ", the longest" : ""}`;
};

type ActionProps = { off?: boolean; onClick: () => void; children: ReactNode };
const Action = ({ off, onClick, children }: ActionProps) => (
  <Button type="button" variant="ghost" disabled={off} onClick={onClick}>
    {children}
  </Button>
);

/** Undo, start over, or copy what the row or the link plays. */
export const PhraseTools = ({ id, isLink }: { id: LineId; isLink: boolean }) => (
  <>
    <Action off={!melodics.canGoBack(id)} onClick={() => goBack(id)}>
      Back
    </Action>
    <Action off={!stepsIn(melodics.slotsOf(id)!)} onClick={() => clearNotes(id)}>
      Clear
    </Action>
    <Action onClick={() => copyLine(id)}>{isLink ? "Copy link" : "Copy row"}</Action>
  </>
);

const PAGES = [
  { value: "notes", label: "Notes" },
  { value: "lengths", label: "Lengths" },
  { value: "shape", label: "Shape" },
];

export const PhrasePages = () => (
  <Toggle
    options={PAGES}
    value={useValue(page)}
    onValueChange={(next) => page.set(next as PhrasePage)}
    ariaLabel="Knobs"
    uniformWidth
    fullWidth
  />
);

/** How many of the notes play before they start again, and a way to start them over with the bar. */
export const LoopKnob = ({ id }: { id: LineId }) => {
  const { count, all } = melodics.loopOf(id);
  return (
    <Knob
      label="Loops"
      centerLabel={String(count)}
      hint={count < all ? `of ${all} notes` : "all notes"}
      value={all ? count / all : 0}
      start={1}
      onChange={(value) => melodics.setLoop(id, Math.round(value * all))}
    />
  );
};
export const LineUp = () => <Action onClick={melodics.lineUp}>Line up with the bar</Action>;

/** 16 knobs, one for each note: its pitch, or its length. */
export const PhraseKnobs = ({ id, step }: PhraseProps) => {
  const isNotes = useValue(page) === "notes";
  const slot = useValue(chosen)[id];
  const { slots, played, knobs, noteOf, now } = readPhrase(id, step);
  const low = lowestKey(knobs);
  return (
    <div className="note-knobs">
      {slots.map((each, i) => {
        const note = noteOf(each, i);
        const name = !each.length ? "–" : each.on ? fullName(note) : "rest";
        const length = each.length ? stepsText(each.length) : "empty";
        const states = [
          i === slot && "chosen",
          i === now && "sounding",
          !isNote(played[i]) && "silent",
          each.pinned && "pinned",
        ];
        return (
          <div
            key={i}
            className={states.filter(Boolean).join(" ")}
            title="Drag to turn. A double tap makes it a note or a rest."
            onPointerDown={() => {
              choose(id, i);
              hold(i);
            }}
            onPointerUp={() => hold(null)}
            onPointerCancel={() => hold(null)}
            onFocus={() => choose(id, i)}
          >
            <Knob
              label={`Note ${i + 1}${isNotes ? "" : " length"}`}
              showLabel={false}
              centerLabel={isNotes ? name : String(each.length || "–")}
              value={isNotes ? (isNote(each) ? (note - low) / KEYS_ABOVE : 0) : each.length / MOST_SLOT_STEPS}
              size={KNOB_SIZE}
              onTurn={(steps) => (isNotes ? turnNote : turnLength)(id, i, steps)}
              onReset={() => toggleRest(id, i)}
            />
            <span aria-hidden="true">{isNotes ? length : name}</span>
          </div>
        );
      })}
    </div>
  );
};
