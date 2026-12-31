import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import type { ReactNode } from "react";
import { Group } from "../../Group.tsx";
import { Places } from "../../KnobPanel.tsx";
import { LinesPage } from "../../LinesPage.tsx";
import { swing } from "../../services.ts";
import { knobsChanged } from "../../surface.ts";
import { chords, isKeepable, keepPlay, undoable } from "./chords.ts";
import { play, showPage } from "./controls.ts";
import { Hits } from "./Hits.tsx";
import { Rhythms } from "./Rhythms.tsx";
import { CHORDS_PAGES, type ChordsPage, tools } from "./tools.ts";
import { Write } from "./Write.tsx";

const PAGES = CHORDS_PAGES.map((value) => ({
  value,
  label: value === "mix" ? "All lines" : value[0].toUpperCase() + value.slice(1),
}));

/** What each part of the work needs: choosing chords, striking them, changing them as they play, and muting. */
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
  useValue(swing);
  useValue(undoable);
  useValue(knobsChanged);
};

const Rhythm = () => {
  useKnobs();
  return (
    <div className="groups">
      <Hits />
      <Rhythms />
      <Group title="Where the hits fall">
        <Places name="where" knobs={[play("hits"), play("start"), play("span"), play("push")]} />
      </Group>
      <Group title="How they are played">
        <Places name="how" knobs={[play("swing"), play("accent"), play("strum"), play("gate")]} />
      </Group>
    </div>
  );
};

/** Changes heard at once and written down only with Keep. */
const Vary = () => {
  useKnobs();
  const canKeep = isKeepable(chords.get());
  return (
    <div className="groups">
      <Group title="Every chord">
        <Places isLarge name="all" knobs={[play("color"), play("shade"), play("register"), play("spread")]} />
      </Group>
      <Group title="Notes in each chord">
        <Places isLarge name="thin" knobs={[play("voices"), play("drop"), play("linger"), play("drift")]} />
      </Group>
      <Group title="Each time round">
        <div className="keep">
          <Places isLarge name="time" knobs={[play("pace"), play("mutate")]} />
          <Button type="button" disabled={!canKeep} onClick={keepPlay}>
            Keep in the loop
          </Button>
        </div>
      </Group>
    </div>
  );
};

const SHOWN: Record<ChordsPage, () => ReactNode> = { write: Write, rhythm: Rhythm, vary: Vary, mix: LinesPage };
