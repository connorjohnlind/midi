import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { type ComponentType, useDeferredValue, useMemo, useState } from "react";
import { useIsWide } from "../../hooks.ts";
import { journey } from "../../journey.ts";
import { Places } from "../../KnobPanel.tsx";
import { LinesPage } from "../../LinesPage.tsx";
import { harmony } from "../../services.ts";
import { isPlaying, knobsChanged, playAll } from "../../surface.ts";
import { ideasNow, type MelodicsPage, moreTunes, openPage, tools, tryIdea } from "./actions.ts";
import { dials } from "./controls.ts";
import type { Idea, IdeaGroup } from "./ideas.ts";
import { Keys } from "./Keys.tsx";
import { dropIdea, keepIdea, melodics, trying } from "./melodics.ts";
import { Preview } from "./Preview.tsx";

const PAGES: { value: MelodicsPage; label: string }[] = [
  { value: "ideas", label: "Ideas" },
  { value: "knobs", label: "Knobs" },
  { value: "keys", label: "Keys" },
  { value: "lines", label: "All lines" },
];
const GROUPS: { value: IdeaGroup; label: string }[] = [
  { value: "notes", label: "Notes" },
  { value: "rhythm", label: "Rhythm" },
  { value: "lines", label: "Lines" },
  { value: "new", label: "New" },
];
/** How many ideas a phone shows before the rest. */
const FIRST = 6;

/** Four ways to work on the same lines: pick an idea, turn knobs, play keys, or shape every line at once. */
export const Controls = () => {
  const { page } = useValue(tools);
  const Shown = SHOWN[page];
  return (
    <section className="card half" aria-label="Controls">
      <Toggle
        options={PAGES}
        value={page}
        onValueChange={(next) => openPage({ page: next as MelodicsPage })}
        ariaLabel="Way to work"
        uniformWidth
        fullWidth
      />
      <Shown />
    </section>
  );
};

/** The few dials that change a tune the most, to turn while it plays. */
const Knobs = () => {
  useValue(knobsChanged);
  useValue(tools);
  useValue(melodics.state);
  return (
    <div className="melody-page">
      <Places name="melody" knobs={dials()} isLarge />
    </div>
  );
};

/** Things to do with the tune, each played by one tap and kept by another. */
const Ideas = () => {
  const { group, seed, line, forAll } = useValue(tools);
  const { lines } = useValue(melodics.state);
  const now = useValue(trying);
  const key = useValue(harmony.key);
  const road = useValue(journey);
  const isWide = useIsWide();
  const [isAll, setIsAll] = useState(false);
  // Drawn after the knob that moves, so it never waits for them.
  const before = useDeferredValue(now?.before ?? lines);
  const all = useMemo(ideasNow, [group, seed, line, forAll, before, key, road]);
  const idea = now && all.find(({ id }) => id === now.id);
  const isShort = !isWide && all.length > FIRST;
  const press = (each: Idea) => {
    if (idea === each) return keepIdea();
    tryIdea(each);
    if (!isPlaying()) playAll();
  };
  return (
    <section className="melody-page" aria-label="Ideas">
      <Toggle
        options={GROUPS}
        value={group}
        onValueChange={(next) => openPage({ group: next as IdeaGroup })}
        ariaLabel="Kind of ideas"
        uniformWidth
        fullWidth
      />
      <header>
        <h2>{idea ? idea.name : "Tap to hear, tap again to keep"}</h2>
        {idea ? (
          <>
            <Button type="button" onClick={keepIdea}>
              Keep
            </Button>
            <Button type="button" variant="ghost" onClick={dropIdea}>
              Cancel
            </Button>
          </>
        ) : group === "new" ? (
          <Button type="button" variant="ghost" onClick={moreTunes}>
            6 more
          </Button>
        ) : (
          isShort && (
            <Button type="button" variant="ghost" onClick={() => setIsAll(!isAll)}>
              {isAll ? "Fewer" : `All ${all.length}`}
            </Button>
          )
        )}
      </header>
      <div className="moves-list">
        {(isShort && !isAll ? all.slice(0, FIRST) : all).map((each) => (
          <button key={each.id} type="button" aria-pressed={idea === each} onClick={() => press(each)}>
            <strong>{each.name}</strong>
            <small>{each.text}</small>
            <Preview lines={each.lines} before={before} />
          </button>
        ))}
      </div>
      <p aria-live="polite">
        {idea ? (
          <>
            {idea.why} {idea.from && <em>{idea.from}</em>}
          </>
        ) : (
          "The bright notes are what changes."
        )}
      </p>
    </section>
  );
};

const SHOWN: Record<MelodicsPage, ComponentType> = { ideas: Ideas, knobs: Knobs, keys: Keys, lines: LinesPage };
