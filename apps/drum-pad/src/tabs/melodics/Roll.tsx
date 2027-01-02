import { KEYS_ABOVE, type LineId, type MelodySound, scaleOf, STEPS } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { type PointerEvent, useRef } from "react";
import { fullName } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import { hear, NEW_LENGTH, placeSound, putAt, tapSound } from "./actions.ts";
import { heldInto, melodics, soundsIn, startsIn } from "./melodics.ts";

const OCTAVE = 12;
/** How close to its end a note is taken to change its length, in steps. */
const END = 0.4;
const percent = (steps: number) => `${(steps / STEPS) * 100}%`;

/** Where the rows are too low to name each one, only the notes of the key's own chord keep their names. */
const nameClass = (note: number, root: number, scale: number[]) =>
  note % OCTAVE === root ? "root" : [2, 4].includes(scale.indexOf(note % OCTAVE)) ? "" : "between";

type RollProps = {
  id: LineId;
  bar: number;
  /** The step of the song playing now, or null. */
  step: number | null;
};
type Drag = {
  sound: MelodySound;
  isEnd: boolean;
  /** Where in the bar the finger went down. */
  x: number;
  isMoved: boolean;
};

/** One bar of a line as it is heard, on its 25 keys. Tap to add or take out a note, and drag to move it. */
export const Roll = ({ id, bar, step }: RollProps) => {
  const { lines } = useValue(melodics.state);
  const key = useValue(harmony.key);
  const grid = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const { melody, muted } = lines[id];
  const from = bar * STEPS;
  const sounds = soundsIn(id, bar);
  const held = heldInto(id, bar);
  const others = lines.flatMap(({ muted }, i) => (i === id || muted ? [] : soundsIn(i, bar)));

  const chord = harmony.chordAt(from);
  const scale = scaleOf(key);
  const used = new Set([...held, ...sounds].map(({ note }) => note));
  const window = Array.from({ length: KEYS_ABOVE + 1 }, (_, i) => melody.low + i);
  const rows = [...new Set([...window.filter((note) => scale.includes(note % OCTAVE)), ...used])].sort((a, b) => b - a);
  const top = (note: number) => `${(rows.indexOf(note) / rows.length) * 100}%`;

  const placeUnder = (event: PointerEvent) => {
    const { left, top, width, height } = grid.current!.getBoundingClientRect();
    const row = Math.floor(((event.clientY - top) / height) * rows.length);
    return {
      x: Math.max(0, Math.min(STEPS - 0.01, ((event.clientX - left) / width) * STEPS)),
      note: rows[Math.max(0, Math.min(rows.length - 1, row))],
    };
  };
  const down = (event: PointerEvent) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const { x, note } = placeUnder(event);
    const sound = sounds.find(
      (each) => each.note === note && each.step - from <= x && x < each.step - from + each.length,
    );
    if (sound) {
      const isEnd = sound.length > 1 && sound.step - from + sound.length - x < END;
      drag.current = { sound, isEnd, x, isMoved: false };
    } else {
      putAt(id, from + Math.floor(x), note, NEW_LENGTH);
      hear(id, note);
    }
  };
  const move = (event: PointerEvent) => {
    const now = drag.current;
    if (!now) return;
    const { x, note } = placeUnder(event);
    const { sound, isEnd } = now;
    const by = Math.round(x - now.x);
    const start = Math.max(from, Math.min(from + STEPS - 1, sound.step + (isEnd ? 0 : by)));
    const lasts = isEnd ? Math.max(1, sound.length + by) : sound.length;
    const pitch = isEnd ? sound.note : note;
    if (start === sound.step && lasts === sound.length && pitch === sound.note) return;
    if (start !== sound.step && sounds.some((each) => each.step === start)) return;
    placeSound(id, now.isMoved ? "drag" : "", sound, { step: start, note: pitch, length: lasts });
    if (pitch !== sound.note) hear(id, pitch);
    const next = soundsIn(id, bar).find((each) => each.step === start);
    drag.current = next
      ? { sound: next, isEnd, x: isEnd || start !== sound.step ? now.x + by : now.x, isMoved: true }
      : null;
  };
  const up = () => {
    const now = drag.current;
    drag.current = null;
    if (now && !now.isMoved) tapSound(id, now.sound);
  };

  const now = step === null ? null : step - from;
  return (
    <div className="roll" style={{ "--rows": rows.length } as React.CSSProperties}>
      <div className="roll-names" aria-hidden="true">
        {rows.map((note) => (
          <span key={note} className={nameClass(note, key.root, scale)}>
            {fullName(note)}
          </span>
        ))}
      </div>
      <div
        ref={grid}
        className="roll-grid"
        role="application"
        aria-label={`Bar ${bar + 1}: ${sounds.map(({ note }) => fullName(note)).join(", ")}`}
        style={{ opacity: muted ? 0.5 : 1 }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => (drag.current = null)}
      >
        {rows.map((note) => (
          <div key={note} className={chord.tones.includes(note % OCTAVE) ? "tone" : ""} />
        ))}
        {now !== null && now >= 0 && now < STEPS && <s style={{ left: percent(now) }} />}
        {startsIn(melody, bar).map((at) => (
          <q key={at} style={{ left: percent(at) }} />
        ))}
        {others.map(
          ({ step: at, note, length: lasts }, i) =>
            rows.includes(note) && (
              <i
                key={i}
                style={{ left: percent(at - from), width: percent(Math.min(lasts, STEPS - at + from)), top: top(note) }}
              />
            ),
        )}
        {[...held, ...sounds].map((sound) => {
          const start = Math.max(0, sound.step - from);
          const end = Math.min(STEPS, sound.step - from + sound.length);
          const isNow = now !== null && !muted && now >= sound.step - from && now < sound.step - from + sound.length;
          const isPinned = !sound.isAdded && melody.notes[sound.index].pinned;
          const className = [sound.accent && "accent", sound.isAdded && "added", isNow && "sounding"];
          return (
            <b
              key={sound.step}
              className={className.filter(Boolean).join(" ")}
              style={{ left: percent(start), width: percent(end - start), top: top(sound.note) }}
            >
              {isPinned ? (
                <em title="Placed by hand" />
              ) : (
                sound.isStray && <em className="stray" title="Changed in this round" />
              )}
            </b>
          );
        })}
        {!melody.notes.length && <p>Tap Dice for a tune, or tap to put in a note.</p>}
      </div>
    </div>
  );
};
