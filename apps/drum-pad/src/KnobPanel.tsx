import { SURFACE_KNOBS, type SurfaceKnob, type SurfacePage } from "@connorjohnlind/midi";
import { Knob, Toggle, useValue } from "@connorjohnlind/ui";
import type { ReactNode } from "react";
import { Icon, SPEAKER_OFF, SPEAKER_ON } from "./components.tsx";
import { useIsWide, useSongStep } from "./hooks.ts";
import { goToPage, hasPage, knobPage, knobsChanged, knobsNow } from "./surface.ts";
import "./knobPanel.css";

const SIZE = { wide: 64, narrow: 48 };
/** With fewer clicks than this, a drag turns the knob by whole clicks. */
const LEAST_SMOOTH = 11;
/** Longer text goes under the name, where there is room. */
const MOST_INSIDE = 6;
const OWN = "own";
const PAGES: { value: SurfacePage; label: string }[] = [
  { value: "core", label: "Core" },
  { value: "write", label: "Write" },
  { value: "more", label: "More" },
  { value: "mix", label: "Mix" },
];

/** What the round buttons show, by their short name. */
const UNDO = "M5.5 3 2.5 6l3 3M2.5 6h7a3.7 3.7 0 0 1 0 7.4H6";
const ICONS: Record<string, string> = {
  New: "M8 3v10M3 8h10",
  Undo: UNDO,
  Back: UNDO,
  Clr: "M2.5 4h11M6 4V2.5h4V4M4 4l.6 9.5h6.8L12 4M6.7 6.5v4.5M9.3 6.5v4.5",
  Copy: "M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3",
  Keep: "m3 8.5 3.5 3.5L13 4.5",
  Row: "M13 8H3M7 4 3 8l4 4",
  All: SPEAKER_ON,
};

/** A page of controls made for a finger or a mouse, before the pages of knobs. */
export type OwnPage = { label: string; isOpen: boolean; setOpen: (isOpen: boolean) => void; content: ReactNode };

/** The 16 knobs as an E16 has them, four to a row, on the same pages. */
export const KnobPanel = ({ own }: { own?: OwnPage }) => {
  const { page } = useValue(knobPage);
  useValue(knobsChanged);
  // Some knobs show what sounds, so they are drawn again on every step.
  useSongStep(true);
  const knobs = knobsNow();
  return (
    <section className="card half" aria-label="Knobs">
      <Toggle
        options={[
          ...(own ? [{ value: OWN, label: own.label }] : []),
          ...PAGES.map((each) => ({ ...each, disabled: !hasPage(each.value) })),
        ]}
        value={own?.isOpen ? OWN : page}
        onValueChange={(next) => {
          own?.setOpen(next === OWN);
          if (next !== OWN) goToPage(next as SurfacePage);
        }}
        ariaLabel="Page of knobs"
        uniformWidth
        fullWidth
      />
      {own?.isOpen ? (
        own.content
      ) : (
        <div className="knob-panel">
          {Array.from({ length: SURFACE_KNOBS }, (_, i) => (
            <Place key={`${page} ${i}`} knob={knobs[i] ?? null} />
          ))}
        </div>
      )}
    </section>
  );
};

const Place = ({ knob }: { knob: SurfaceKnob | null }) => {
  const size = useIsWide() ? SIZE.wide : SIZE.narrow;
  if (!knob) return <div className="knob-place empty" aria-hidden="true" />;
  const { short, label, hint = "", clicks, hasStart, isButton, isOff, isChosen, isPinned, isSounding, isSilent } = knob;
  const { text: plain, fill } = knob.read();
  // An E16 has no ♭ to draw.
  const text = plain.replace(/^([A-G])b/, "$1♭");
  const isInside = text.length <= MOST_INSIDE;
  const className = [
    "knob-place",
    isChosen && "chosen",
    isPinned && "pinned",
    isSounding && "sounding",
    isSilent && "silent",
  ]
    .filter(Boolean)
    .join(" ");

  if (isButton) {
    const icon = text === "muted" ? SPEAKER_OFF : text === "on" ? SPEAKER_ON : ICONS[short];
    return (
      <div className={className}>
        <button type="button" disabled={isOff} aria-label={label} aria-pressed={isChosen} onClick={() => knob.tap?.()}>
          {icon ? <Icon path={icon} /> : text || short}
        </button>
        <span aria-hidden="true">{label}</span>
        <small>{hint}</small>
      </div>
    );
  }

  const shown = {
    label: isPinned ? `${label}, pinned` : label,
    showLabel: false,
    centerLabel: isInside ? text : "",
    value: Math.max(0, Math.min(1, fill)),
    size,
  };
  return (
    <div
      className={className}
      title={`Drag to turn. A double tap ${hasStart ? "puts it back" : "presses it"}.`}
      onPointerDown={() => knob.grab?.(true)}
      onPointerUp={() => knob.grab?.(false)}
      onPointerCancel={() => knob.grab?.(false)}
      onDoubleClick={() => void (hasStart ? knob.reset : knob.tap)?.()}
    >
      {clicks && clicks >= LEAST_SMOOTH ? (
        // Read again as it moves, since one drag can send many changes before the next drawing.
        <Knob {...shown} onChange={(value) => knob.turn(Math.round((value - knob.read().fill) * clicks))} />
      ) : (
        <Knob {...shown} onTurn={knob.turn} />
      )}
      <span aria-hidden="true">{label}</span>
      <small>{isInside ? hint : text}</small>
    </div>
  );
};
