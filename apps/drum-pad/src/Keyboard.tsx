import { type KeyboardEvent, type MouseEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { fullName, KEY_COUNT, keyAt, keyLayout, type KeyPlace } from "./keyLayout.ts";
import "./keyboard.css";

const HOLD_MS = 450;

export type KeyMark = {
  note: number;
  /** One or more class names for the key. `on` lights it, `full` makes it bright, and `chosen` outlines it. */
  className?: string;
  /** Shown at the bottom of the key. */
  label?: string;
  isPinned?: boolean;
};

type KeyboardProps = {
  /** The MIDI note of the lowest key, a C. */
  low: number;
  /** What the keyboard is for, for screen readers. */
  label: string;
  className?: string;
  marks?: KeyMark[];
  /** Called as a key goes down. Without any of these handlers, the keyboard only shows. */
  onPress?: (note: number) => void;
  /** Called for each new key a finger slides to, with the key it went down on. */
  onDrag?: (from: number, to: number) => void;
  /** Called when the finger lifts. */
  onRelease?: () => void;
  /** Called when a key is held without moving. It ends the press, so no drag follows. */
  onHold?: (note: number) => void;
};

/** A 25-key piano that looks like `Piano` of `@connorjohnlind/ui` and can be written on, as wide as its place. Its height is the CSS variable `--keyboard-height`. */
export const Keyboard = ({ low, label, className, marks = [], ...handlers }: KeyboardProps) => {
  const { onPress, onDrag, onRelease, onHold } = handlers;
  const isPlayable = Boolean(onPress || onDrag || onHold);
  const [focused, setFocused] = useState(low);
  const press = useRef<{ from: number; to: number; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const focus = Math.max(low, Math.min(low + KEY_COUNT - 1, focused));
  useEffect(() => () => clearTimeout(press.current?.timer), []);

  const noteAt = (event: PointerEvent<HTMLElement>) => {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    return keyAt(low, (event.clientX - left) / width, (event.clientY - top) / height);
  };
  const release = () => {
    if (!press.current) return;
    clearTimeout(press.current.timer);
    press.current = null;
    onRelease?.();
  };
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || press.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const note = noteAt(event);
    const timer = onHold && setTimeout(() => (release(), onHold(note)), HOLD_MS);
    press.current = { from: note, to: note, timer };
    setFocused(note);
    onPress?.(note);
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const now = press.current;
    const note = now && noteAt(event);
    if (!now || note === now.to) return;
    clearTimeout(now.timer);
    now.to = note!;
    onDrag?.(now.from, now.to);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (by) {
      const next = Math.max(low, Math.min(low + KEY_COUNT - 1, focus + by));
      setFocused(next);
      event.currentTarget.querySelector<HTMLElement>(`[data-note="${next}"]`)?.focus();
      event.preventDefault();
    }
  };
  /** The Enter key and screen readers click a key without a pointer. */
  const onClick = (event: MouseEvent<HTMLElement>) => {
    const { note } = (event.target as HTMLElement).dataset;
    if (event.detail || !note) return;
    onPress?.(Number(note));
    onRelease?.();
  };

  const listeners = {
    onPointerDown,
    onPointerMove,
    onPointerUp: release,
    onPointerCancel: release,
    onKeyDown,
    onClick,
  };
  const keys = keyLayout(low);
  const Key = isPlayable ? "button" : "span";
  return (
    <div
      className={`keyboard${isPlayable ? " playable" : ""}${className ? ` ${className}` : ""}`}
      role={isPlayable ? "group" : "img"}
      aria-label={label}
      onContextMenu={(event) => event.preventDefault()}
      {...(isPlayable && listeners)}
    >
      {keys.map((key) => {
        const { note, x, width, height, isBlack } = key;
        const mark = marks.find((each) => each.note === note);
        return (
          <Key
            key={note}
            data-note={note}
            {...(isPlayable && { type: "button", tabIndex: note === focus ? 0 : -1, "aria-label": fullName(note) })}
            className={`${isBlack ? "black" : "white"}${mark?.className ? ` ${mark.className}` : ""}`}
            style={{ left: `${x * 100}%`, width: `${width * 100}%`, height: `${height * 100}%` }}
          >
            {!isBlack && mark?.className?.split(" ").includes("chosen") && <Notches white={key} keys={keys} />}
            {mark?.isPinned && <i />}
            {mark?.label && <b>{mark.label}</b>}
          </Key>
        );
      })}
    </div>
  );
};

/** Carries the outline of a white key around the black keys over it. */
const Notches = ({ white, keys }: { white: KeyPlace; keys: KeyPlace[] }) =>
  keys
    .filter(({ note, isBlack }) => isBlack && Math.abs(note - white.note) === 1)
    .map(({ note, x, width }) => (
      <span
        key={note}
        className="notch"
        style={{
          left: `calc(${((x - white.x) / white.width) * 100}% - 1px)`,
          width: `calc(${(width / white.width) * 100}% + 2px)`,
        }}
      />
    ));
