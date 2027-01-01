import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import type { ComponentType } from "react";
import { Group } from "../../Group.tsx";
import { Places } from "../../KnobPanel.tsx";
import { LinesPage } from "../../LinesPage.tsx";
import { knobsChanged } from "../../surface.ts";
import { chords, isKeepable, keepPlay, undoable } from "./chords.ts";
import { play, showPage } from "./controls.ts";
import { Pulse } from "./Pulse.tsx";
import { CHORDS_PAGES, type ChordsPage, tools } from "./tools.ts";
import { Write } from "./Write.tsx";

const PAGES = CHORDS_PAGES.map((value) => ({
  value,
  label: value === "mix" ? "All lines" : value[0].toUpperCase() + value.slice(1),
}));

/** Four ways to work on the same loop: finding chords, setting them in motion, shaping them all, and weaving every part. */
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
      <Pulse />
      <Places isLarge name="strikes" knobs={(["hits", "cycle", "apart", "change"] as const).map((id) => play(id))} />
      <Places isLarge name="sound" knobs={(["ring", "echo", "strum", "push"] as const).map((id) => play(id))} />
    </div>
  );
};

/** Changes heard at once and written down only with Keep. */
const Shape = () => {
  useKnobs();
  return (
    <div className="groups">
      <Group title="The notes of every chord">
        <Places isLarge name="notes" knobs={[play("color"), play("shade"), play("register"), play("spread")]} />
      </Group>
      <Group title="How the voices move">
        <Places isLarge name="voices" knobs={[play("voices"), play("linger"), play("drift"), play("leash")]} />
      </Group>
      <Button type="button" disabled={!isKeepable(chords.get())} onClick={keepPlay}>
        Keep in the loop
      </Button>
    </div>
  );
};

const SHOWN: Record<ChordsPage, ComponentType> = { write: Write, pulse: PulsePage, shape: Shape, mix: LinesPage };
