import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import type { ComponentType } from "react";
import { Places } from "../../KnobPanel.tsx";
import { knobsChanged } from "../../surface.ts";
import { chords, undoable } from "./chords.ts";
import { pulseKnobs, setScope, shapeKnobs, showPage } from "./controls.ts";
import { Strikes } from "./Strikes.tsx";
import { CHORDS_PAGES, type ChordsPage, setTools, tools } from "./tools.ts";
import { Write } from "./Write.tsx";

const PAGES = CHORDS_PAGES.map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
}));

/** Three ways to work on the same loop: 16 knobs on its chords, ideas for where to go, and their rhythm. */
export const Controls = () => {
  const { page } = useValue(tools);
  const Shown = SHOWN[page];
  return (
    <section className="card half" aria-label="Controls">
      <Toggle
        options={PAGES}
        value={page}
        onValueChange={(next) => showPage(next as ChordsPage)}
        ariaLabel="Page of controls"
        uniformWidth
        fullWidth
      />
      <Shown />
    </section>
  );
};

/** Draws again when a knob does. */
const useKnobs = () => {
  useValue(chords);
  useValue(undoable);
  useValue(knobsChanged);
};

const PulsePage = () => {
  useKnobs();
  return (
    <div className="groups">
      <Strikes />
      <Places name="pulse" knobs={pulseKnobs()} />
    </div>
  );
};

const SCOPES = [
  { value: "chord", label: "This chord" },
  { value: "loop", label: "Every chord" },
];
/** A chord under 16 knobs, with nothing suggested. The next one starts as a copy, or as an idea of Write. */
const Shape = () => {
  useKnobs();
  const { scope } = useValue(tools);
  return (
    <div className="groups">
      <Toggle
        options={SCOPES}
        value={scope}
        onValueChange={(next) => setScope(next as "chord" | "loop")}
        ariaLabel="What the knobs change"
        uniformWidth
        fullWidth
      />
      <Places name={`shape ${scope}`} knobs={shapeKnobs()} />
      <div className="page-row">
        <Button type="button" variant="ghost" onClick={() => suggest("change")}>
          Ideas for this chord
        </Button>
        <Button type="button" variant="ghost" onClick={() => suggest("next")}>
          Ideas for the next
        </Button>
      </div>
    </div>
  );
};
function suggest(part: "change" | "next") {
  setTools({ part });
  showPage("write");
}

const SHOWN: Record<ChordsPage, ComponentType> = { write: Write, pulse: PulsePage, shape: Shape };
