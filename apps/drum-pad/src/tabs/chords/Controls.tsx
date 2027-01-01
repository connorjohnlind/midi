import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import type { ComponentType } from "react";
import { Half } from "../../Half.tsx";
import { Places } from "../../KnobPanel.tsx";
import { knobsChanged } from "../../surface.ts";
import { ChannelTracks } from "../../Tracks.tsx";
import { chords, setOutput, undoable } from "./chords.ts";
import { pulseKnobs, setScope, shapeKnobs, showPage } from "./controls.ts";
import { Over } from "./Over.tsx";
import { channelOf } from "./player.ts";
import { Strikes } from "./Strikes.tsx";
import { CHORDS_PAGES, type ChordsPage, setTools, tools } from "./tools.ts";
import { Write } from "./Write.tsx";

const PAGES = CHORDS_PAGES.map((value) => ({
  value,
  label: value === "bass" ? "Over bass" : value[0].toUpperCase() + value.slice(1),
}));

/** Ways to work on the same loop: 16 knobs on its chords, ideas for where to go, other chords over its bass, and their rhythm. */
export const Controls = () => {
  const { page } = useValue(tools);
  const Shown = SHOWN[page];
  return (
    <Half label="Controls">
      <Toggle
        options={PAGES}
        value={page}
        onValueChange={(next) => showPage(next as ChordsPage)}
        ariaLabel="Page of controls"
        uniformWidth
        fullWidth
      />
      <Shown />
      <Channels />
    </Half>
  );
};

/** The voices of a split chord each have a channel, and the bass can have one too. */
const Channels = () => {
  const output = useValue(chords);
  const { channel, bassChannel, split } = output;
  const voices = split ? [2, 3, 4].map((voice) => channelOf(voice, output)) : [];
  return (
    <ChannelTracks
      name="chords"
      channel={channel}
      // The bass goes along until it has a channel of its own.
      onChoose={(next) => setOutput({ channel: next, ...(bassChannel === channel && { bassChannel: next }) })}
      others={[
        ...voices.map((each, i) => ({ channel: each, mark: String(i + 2), label: `voice ${i + 2}` })),
        ...(bassChannel === channel ? [] : [{ channel: bassChannel, mark: "B", label: "the bass" }]),
      ]}
    />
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

const SHOWN: Record<ChordsPage, ComponentType> = { write: Write, bass: Over, pulse: PulsePage, shape: Shape };
