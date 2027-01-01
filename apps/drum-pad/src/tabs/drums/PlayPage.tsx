import { useValue } from "@connorjohnlind/ui";
import { type KeyboardEvent, type PointerEvent, useDeferredValue, useEffect, useMemo, useRef } from "react";
import { Places } from "../../KnobPanel.tsx";
import { knobsChanged } from "../../surface.ts";
import { Tracks } from "../../Tracks.tsx";
import { writeKnobs } from "./controls.ts";
import { inOrder, kit } from "./state.ts";
import "./play.css";
import { beatAt, setWriter, toggleHeld, wayOf } from "./writer.ts";

const COLUMNS = 8;
const ROWS = 6;
/** More lines than this would be too thin to see. */
const MOST_DRAWN = 6;
const KEY_STEP = 0.02;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

/** Every place is a beat: further right it breaks up, and further up it gets busier. */
const Field = () => {
  const now = useValue(kit);
  const { busy, broken } = now.writer.knobs;
  const canvas = useRef<HTMLCanvasElement>(null);
  // The picture can come a moment after the sound.
  const drawn = useDeferredValue(now);
  const { knobs, seed } = drawn.writer;
  const others = JSON.stringify([{ ...knobs, busy: 0, broken: 0 }, seed, drawn.parts]);
  const lines = inOrder(drawn).slice(0, MOST_DRAWN);
  const beats = useMemo(
    () =>
      Array.from({ length: COLUMNS * ROWS }, (_, i) =>
        beatAt(drawn, { broken: (i % COLUMNS) / (COLUMNS - 1), busy: 1 - Math.floor(i / COLUMNS) / (ROWS - 1) }),
      ),
    // Only what is not turned on the field itself changes the picture.
    [others],
  );
  const column = Math.round(broken * (COLUMNS - 1));
  const row = Math.round((1 - busy) * (ROWS - 1));

  useEffect(() => {
    const box = canvas.current!;
    const draw = () => {
      const scale = window.devicePixelRatio || 1;
      const { clientWidth: width, clientHeight: height } = box;
      box.width = width * scale;
      box.height = height * scale;
      const pen = box.getContext("2d")!;
      pen.scale(scale, scale);
      const wide = width / COLUMNS;
      const high = height / ROWS;
      beats.forEach((beat, i) => {
        const at = { x: (i % COLUMNS) * wide, y: Math.floor(i / COLUMNS) * high };
        const isHere = i === row * COLUMNS + column;
        pen.fillStyle = isHere ? "rgba(139, 124, 245, 0.28)" : "rgba(255, 255, 255, 0.03)";
        pen.fillRect(at.x + 1, at.y + 1, wide - 2, high - 2);
        const step = (wide - 8) / 16;
        const tall = (high - 8) / lines.length;
        lines.forEach((line, y) => {
          const own = beat[line];
          for (let x = 0; x < 16; x++) {
            const velocity = own[x % own.length];
            if (!velocity) continue;
            pen.fillStyle = `rgba(${isHere ? "255, 255, 255" : "160, 147, 250"}, ${0.25 + (0.75 * velocity) / 127})`;
            pen.fillRect(at.x + 4 + x * step, at.y + 4 + y * tall, Math.max(1, step - 0.5), Math.max(1, tall - 1));
          }
        });
      });
    };
    draw();
    const watcher = new ResizeObserver(draw);
    watcher.observe(box);
    return () => watcher.disconnect();
  }, [beats, column, row, lines.length]);

  // Lines that get longer move the field on a phone, so a drag goes by where the field was when it began.
  const held = useRef<DOMRect | null>(null);
  const go = ({ clientX, clientY }: PointerEvent) => {
    if (!held.current) return;
    const { left, top, width, height } = held.current;
    // The middle of the outer squares is as far as it goes, so that each square plays the beat drawn on it.
    const along = (at: number, size: number, count: number) =>
      Math.round(100 * clamp(((at / size) * count - 0.5) / (count - 1))) / 100;
    const next = { broken: along(clientX - left, width, COLUMNS), busy: 1 - along(clientY - top, height, ROWS) };
    const is = kit.get().writer.knobs;
    if (next.broken !== is.broken || next.busy !== is.busy) setWriter(next);
  };
  const key = (event: KeyboardEvent) => {
    const [x, y] = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key] ?? [0, 0];
    if (!x && !y) return;
    event.preventDefault();
    setWriter({ broken: clamp(broken + x * KEY_STEP), busy: clamp(busy + y * KEY_STEP) });
  };
  const place = (value: number, count: number) => `${((value * (count - 1) + 0.5) / count) * 100}%`;
  return (
    <div className="field">
      <div
        className="field-box"
        role="application"
        tabIndex={0}
        aria-label={`Beats by feel. Broken ${Math.round(broken * 100)}, busy ${Math.round(busy * 100)}. Use the arrow keys.`}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          held.current = event.currentTarget.getBoundingClientRect();
          go(event);
        }}
        onPointerMove={go}
        onLostPointerCapture={() => (held.current = null)}
        onKeyDown={key}
      >
        <canvas ref={canvas} />
        <i style={{ left: place(broken, COLUMNS), top: place(1 - busy, ROWS) }} />
      </div>
      <div className="field-ends" aria-hidden="true">
        <span>Straight</span>
        <span>Up is busier</span>
        <span>Broken</span>
      </div>
    </div>
  );
};

/** The tracks that the field and its knobs write: all of them, until one is tapped to leave it as it is. */
const Written = () => {
  const now = useValue(kit);
  const lines = inOrder(now);
  const isHeld = (line: number) => wayOf(now.parts[line], line) === "keep";
  const held = lines.filter(isHeld).length;
  return (
    <div className="written">
      <p className="page-note">
        {held ? `Plays ${lines.length - held} of ${lines.length} tracks.` : `Plays all ${lines.length} tracks.`} Tap one
        to {held ? "hold it or let it go" : "hold it as it is"}.
      </p>
      <Tracks
        label="Tracks it plays"
        trackAt={(track) => {
          const line = now.parts.findIndex(({ pad }) => pad === track - 1);
          const isUsed = line >= 0;
          return {
            label: isUsed ? `Play track ${track}` : `Track ${track} has no line`,
            isUsed,
            isOpen: isUsed && !isHeld(line),
          };
        }}
        onChoose={(track) => {
          const line = now.parts.findIndex(({ pad }) => pad === track - 1);
          if (line >= 0) toggleHeld(line);
        }}
      />
    </div>
  );
};

/** Beats under a finger, and the knobs they are written from. */
export const PlayPage = () => {
  useValue(knobsChanged);
  return (
    <div className="page">
      <Field />
      <Places knobs={writeKnobs()} name="write" />
      <Written />
    </div>
  );
};
