import type { MelodyLane, TogetherLane } from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { type ComponentType, useDeferredValue, useMemo } from "react";
import { Ideas as IdeaLanes } from "../../Deep.tsx";
import { Half } from "../../Half.tsx";
import { Places } from "../../KnobPanel.tsx";
import { harmony } from "../../services.ts";
import { knobsChanged } from "../../surface.ts";
import { ChannelTracks } from "../../Tracks.tsx";
import { chords } from "../chords/chords.ts";
import { kit } from "../drums/state.ts";
import { ideasNow, LINE_NAMES, type MelodicsPage, openPage, tools } from "./actions.ts";
import { chooseLine, shapeKnobs } from "./controls.ts";
import type { IdeaLane } from "./ideas.ts";
import { Keys } from "./Keys.tsx";
import { dropIdea, keepIdea, melodics, melodicsPlayer, trying, tryLines } from "./melodics.ts";
import { Preview } from "./Preview.tsx";

const PAGES: { value: MelodicsPage; label: string }[] = [
  { value: "shape", label: "Shape" },
  { value: "keys", label: "Keys" },
  { value: "ideas", label: "Ideas" },
];
/** Ideas for the open line, or for how several go together. */
type IdeaGroup = "line" | "lines";
const GROUPS: { value: IdeaGroup; label: string }[] = [
  { value: "line", label: "This line" },
  { value: "lines", label: "Lines together" },
];
const LANES: Record<IdeaGroup, Partial<Record<IdeaLane, string>>> = {
  line: {
    shape: "Shape",
    scale: "Scale",
    rhythm: "Rhythm",
    chords: "Chords",
    form: "Form",
  } satisfies Record<MelodyLane, string>,
  lines: { copies: "Copies", voices: "Voices", lengths: "Lengths" } satisfies Record<TogetherLane, string>,
};
const FIRST_LANES: Record<IdeaGroup, IdeaLane> = { line: "shape", lines: "copies" };
const groupOf = (lane: IdeaLane): IdeaGroup => (lane in LANES.line ? "line" : "lines");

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
        <Button type="button" variant="ghost" onClick={() => openPage({ page: "ideas", lane: FIRST_LANES.line })}>
          Ideas for this line
        </Button>
        <Button type="button" variant="ghost" onClick={() => openPage({ page: "ideas", lane: FIRST_LANES.lines })}>
          Lines together
        </Button>
      </div>
    </div>
  );
};

/** What can come of the tune, or of the lines together. A tap plays one, as often as you like, and Keep goes on from it. */
const Ideas = () => {
  const { lane, line, forAll } = useValue(tools);
  const { lines } = useValue(melodics.state);
  const now = useValue(trying);
  const key = useValue(harmony.key);
  const { loop } = useValue(chords);
  const { beat, parts } = useValue(kit);
  const group = groupOf(lane);
  // Found after the knob that moves, so it never waits for them.
  const before = useDeferredValue(now?.before ?? lines);
  const ideas = useMemo(ideasNow, [lane, line, forAll, before, key, loop, beat.home, parts]);
  return (
    <IdeaLanes
      title={group === "line" ? "From this line" : "From these lines"}
      lanes={LANES[group]}
      lane={lane}
      onLane={(next) => openPage({ lane: next })}
      ideas={ideas}
      triedId={now?.id}
      onTry={({ id, made }) => {
        tryLines(id, made);
        if (!melodicsPlayer.on) melodicsPlayer.start();
      }}
      onKeep={keepIdea}
      onDrop={dropIdea}
      empty="A line without notes has nothing to change. Turn Hits on Shape first."
      draw={(made) => <Preview lines={made} before={before} />}
    >
      <Toggle
        options={GROUPS}
        value={group}
        onValueChange={(next) => openPage({ lane: FIRST_LANES[next as IdeaGroup] })}
        ariaLabel="Kind of ideas"
        uniformWidth
        fullWidth
      />
    </IdeaLanes>
  );
};

const SHOWN: Record<MelodicsPage, ComponentType> = { shape: Shape, keys: Keys, ideas: Ideas };
