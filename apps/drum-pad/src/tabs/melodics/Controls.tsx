import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { type ComponentType, useDeferredValue, useMemo, useState } from "react";
import { useIsWide } from "../../hooks.ts";
import { Half } from "../../Half.tsx";
import { Places } from "../../KnobPanel.tsx";
import { harmony } from "../../services.ts";
import { knobsChanged } from "../../surface.ts";
import { ChannelTracks } from "../../Tracks.tsx";
import { ideasNow, LINE_NAMES, type MelodicsPage, moreIdeas, openPage, tools, tryIdea } from "./actions.ts";
import { chooseLine, shapeKnobs } from "./controls.ts";
import type { Idea, IdeaGroup } from "./ideas.ts";
import { Keys } from "./Keys.tsx";
import { dropIdea, keepIdea, melodics, melodicsPlayer, trying } from "./melodics.ts";
import { Preview } from "./Preview.tsx";

const PAGES: { value: MelodicsPage; label: string }[] = [
  { value: "shape", label: "Shape" },
  { value: "keys", label: "Keys" },
  { value: "ideas", label: "Ideas" },
];
const GROUPS: { value: IdeaGroup; label: string }[] = [
  { value: "line", label: "This line" },
  { value: "lines", label: "Lines together" },
];
/** How many ideas are shown before the rest, on a phone and on a wide screen. */
const FIRST = 6;
const FIRST_WIDE = 15;

/** Three ways to work on the same lines: 16 knobs that say nothing, your own notes, or ideas to change what is there. */
export const Controls = () => {
  const { page } = useValue(tools);
  const Shown = SHOWN[page];
  return (
    <Half label="Controls">
      <Toggle
        options={PAGES}
        value={page}
        onValueChange={(next) => openPage({ page: next as MelodicsPage })}
        ariaLabel="Way to work"
        uniformWidth
        fullWidth
      />
      <Shown />
      <Channels />
    </Half>
  );
};

/** The channel of the open line, and of the others. A tap on one of theirs opens that line. */
const Channels = () => {
  const { line } = useValue(tools);
  const { lines } = useValue(melodics.state);
  const others = lines
    .map(({ channel }, id) => ({ id, channel, mark: LINE_NAMES[id].at(-1)!, label: LINE_NAMES[id] }))
    .filter(({ id }) => id !== line);
  return (
    <ChannelTracks
      name="melodics"
      channel={lines[line].channel}
      onChoose={(channel) => {
        const other = others.find((each) => each.channel === channel);
        if (other) chooseLine(other.id);
        else melodics.change(line, { channel });
      }}
      others={others}
    />
  );
};

/** A line from nothing: all it can be, under 16 knobs, to turn while it plays. */
const Shape = () => {
  useValue(knobsChanged);
  useValue(tools);
  useValue(melodics.state);
  return (
    <div className="melody-page">
      <Places name="melody" knobs={shapeKnobs()} />
      <div className="page-row">
        <Button type="button" variant="ghost" onClick={() => openPage({ page: "keys" })}>
          Choose its notes
        </Button>
        <Button type="button" variant="ghost" onClick={() => openPage({ page: "ideas", group: "line" })}>
          Ideas for this line
        </Button>
        <Button type="button" variant="ghost" onClick={() => openPage({ page: "ideas", group: "lines" })}>
          Lines together
        </Button>
      </div>
    </div>
  );
};

/** Things to do with the tune, each played by one tap and kept by another. */
const Ideas = () => {
  const { group, take, line, forAll } = useValue(tools);
  const { lines } = useValue(melodics.state);
  const now = useValue(trying);
  const key = useValue(harmony.key);
  const isWide = useIsWide();
  const [isAll, setIsAll] = useState(false);
  // Drawn after the knob that moves, so it never waits for them.
  const before = useDeferredValue(now?.before ?? lines);
  const all = useMemo(ideasNow, [group, take, line, forAll, before, key]);
  const idea = now && all.find(({ id }) => id === now.id);
  const most = isWide ? FIRST_WIDE : FIRST;
  const isShort = all.length > most;
  const press = (each: Idea) => {
    if (idea === each) return keepIdea();
    tryIdea(each);
    if (!melodicsPlayer.on) melodicsPlayer.start();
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
        <h2>{idea ? idea.name : "Tap to hear, again to keep"}</h2>
        {idea ? (
          <>
            <Button type="button" onClick={keepIdea}>
              Keep
            </Button>
            <Button type="button" variant="ghost" onClick={dropIdea}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            {isShort && (
              <Button type="button" variant="ghost" onClick={() => setIsAll(!isAll)}>
                {isAll ? "Fewer" : `All ${all.length}`}
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={moreIdeas}>
              Others
            </Button>
          </>
        )}
      </header>
      <div className="moves-list scrolls">
        {(isShort && !isAll ? all.slice(0, most) : all).map((each) => (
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
          "The bright notes are what changes. Others makes the same ideas in another way."
        )}
      </p>
    </section>
  );
};

const SHOWN: Record<MelodicsPage, ComponentType> = { shape: Shape, keys: Keys, ideas: Ideas };
