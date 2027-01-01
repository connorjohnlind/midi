import { type BassSound, KEYS_ABOVE, mod, onKeys, scaleOf, STEPS } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { type PointerEvent, useRef } from "react";
import { fullName } from "../../keyLayout.ts";
import { harmony } from "../../services.ts";
import { bass, groundNow, hear, heldInto, placeAt, soundsIn } from "./bass.ts";
import { dropSound, moveSound, putAt } from "./hand.ts";

const OCTAVE = 12;
/** How close to its end a note is taken to change its length, in steps. */
const END = 0.4;
const percent = (steps: number) => `${(steps / STEPS) * 100}%`;
const PUT_LENGTH = 2;

/** `id` joins the changes of one drag, so that they are undone together. */
type Drag = { id: string; sound: BassSound; isEnd: boolean; x: number; isMoved: boolean };

/** One bar of the bass as it is heard, on its 25 keys, over the note it rests on. Tap to add or take out, and drag to move. */
export const BassRoll = ({ bar, step }: { bar: number; step: number | null }) => {
  const { figure, muted } = useValue(bass);
  const key = useValue(harmony.key);
  const grid = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const from = bar * STEPS;
  const sounds = soundsIn(bar);
  const held = heldInto(bar);
  const ground = groundNow();
  // Each stretch of the bar that rests on one note.
  const rests: { at: number; length: number; note: number }[] = [];
  for (let at = from; at < from + STEPS;) {
    const { index, end } = placeAt(at);
    const until = Math.min(end, from + STEPS);
    rests.push({ at: at - from, length: until - at, note: onKeys(ground[index].note, figure.low) });
    at = until;
  }

  const scale = scaleOf(key);
  const used = new Set([...[...held, ...sounds].map(({ note }) => note), ...rests.map(({ note }) => note)]);
  const window = Array.from({ length: KEYS_ABOVE + 1 }, (_, i) => figure.low + i);
  const rows = window.filter((note) => scale.includes(note % OCTAVE) || used.has(note)).reverse();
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
      drag.current = { id: `drag ${event.timeStamp}`, sound, isEnd, x, isMoved: false };
    } else {
      putAt(from + Math.floor(x), note, PUT_LENGTH);
      hear({ note, over: null });
    }
  };
  const move = (event: PointerEvent) => {
    const now = drag.current;
    if (!now) return;
    const { x, note } = placeUnder(event);
    const { sound, isEnd } = now;
    const by = Math.round(x - now.x);
    const start = Math.max(from, Math.min(from + STEPS - 1, sound.step + (isEnd ? 0 : by)));
    const length = isEnd ? Math.max(1, sound.length + by) : sound.length;
    const pitch = isEnd ? sound.note : note;
    if (start === sound.step && length === sound.length && pitch === sound.note) return;
    if (start !== sound.step && sounds.some((each) => each.step === start)) return;
    moveSound(now.id, sound, { step: start, note: pitch, length });
    if (pitch !== sound.note) hear({ note: pitch, over: null });
    const next = soundsIn(bar).find((each) => each.step === start);
    drag.current = next
      ? { id: now.id, sound: next, isEnd, x: isEnd || start !== sound.step ? now.x + by : now.x, isMoved: true }
      : null;
  };
  const up = () => {
    const now = drag.current;
    drag.current = null;
    if (now && !now.isMoved) dropSound(now.sound);
  };

  const now = step === null ? null : step - from;
  return (
    <div className="roll bass-roll" style={{ "--rows": rows.length } as React.CSSProperties}>
      <div className="roll-names" aria-hidden="true">
        {rows.map((note) => (
          <span key={note} className={note % OCTAVE === key.root ? "root" : ""}>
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
          <div key={note} />
        ))}
        {rests.map(({ at, length, note }) => (
          <i
            key={at}
            className="rest"
            style={{ left: percent(at), width: percent(length), top: top(note) }}
            title="The note it rests on"
          />
        ))}
        {now !== null && now >= 0 && now < STEPS && <s style={{ left: percent(now) }} />}
        {Array.from({ length: STEPS }, (_, i) => i)
          .filter((i) => i && mod(from + i, figure.steps) === 0)
          .map((at) => (
            <q key={at} style={{ left: percent(at) }} />
          ))}
        <svg viewBox={`0 0 ${STEPS} ${rows.length}`} preserveAspectRatio="none" aria-hidden="true">
          {sounds.flatMap(({ step: at, length, note, slides }) => {
            const next = sounds.find((each) => each.step === at + length);
            if (!slides || !next) return [];
            const x = at - from + length;
            const y = rows.indexOf(note) + 0.5;
            return [<line key={at} x1={x - 0.6} y1={y} x2={x + 0.15} y2={rows.indexOf(next.note) + 0.5} />];
          })}
        </svg>
        {[...held, ...sounds].map((sound) => {
          const start = Math.max(0, sound.step - from);
          const end = Math.min(STEPS, sound.step - from + sound.length);
          const isNow = now !== null && !muted && now >= sound.step - from && now < sound.step - from + sound.length;
          const className = [sound.accent && "accent", isNow && "sounding"].filter(Boolean).join(" ");
          return (
            <b
              key={sound.step}
              className={className}
              style={{ left: percent(start), width: percent(end - start), top: top(sound.note) }}
            >
              {sound.why === "hand" && <em title="Placed by hand" />}
            </b>
          );
        })}
      </div>
    </div>
  );
};
