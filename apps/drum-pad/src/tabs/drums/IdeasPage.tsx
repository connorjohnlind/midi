import {
  createValue,
  DRUM_LANES,
  deepList,
  type DrumLane,
  drumIdeas,
  type DrumLoops,
  soundOfLoops,
  soundsOfLoops,
  STEPS,
} from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { useDeferredValue, useMemo } from "react";
import { createLane, Ideas } from "../../Deep.tsx";
import { Chips } from "./Chips.tsx";
import { drumsPlayer } from "./drums.ts";
import { dropIdea, keepIdea, kit, loopsNow, tryIdea, trying } from "./state.ts";

const LANES: Record<DrumLane, string> = {
  place: "Place",
  rhythm: "Rhythm",
  loud: "Loud",
  detail: "Detail",
  form: "Form",
  others: "Others",
};
const lane = createLane<DrumLane>("place");
/** Whether ideas are for every track, or only for the open one. */
const isForAll = createValue(false);

/** The drums as the rules read them. */
function drumsOf(chosen: number, forAll: boolean): DrumLoops {
  const loops = loopsNow();
  const { parts } = kit.get();
  return {
    loops,
    names: parts.map(({ pad }) => `track ${pad + 1}`),
    open: forAll ? loops.map((_, line) => line) : [chosen],
  };
}

/** What the tracks can do next, each worked out from what they play. */
export const IdeasPage = () => {
  const now = useValue(kit);
  const tried = useValue(trying);
  const open = useValue(lane);
  const forAll = useValue(isForAll);
  const { beat } = tried?.before ?? now;
  const { chosen } = now;
  const pads = now.parts.map(({ pad }) => pad).join();
  // Found after whatever moves, so nothing waits for them.
  const home = useDeferredValue(beat.home);
  const from = useMemo(() => drumsOf(chosen, forAll), [home, beat.taps, chosen, forAll, pads]);
  const ideas = useMemo(() => {
    const others = DRUM_LANES.filter((each) => each !== open);
    return deepList(
      from,
      drumIdeas(open, from),
      soundOfLoops,
      others.flatMap((each) => drumIdeas(each, from)),
    );
  }, [from, open]);
  const track = `Track ${now.parts[chosen].pad + 1}`;
  return (
    <Ideas
      title={forAll ? "From these tracks" : `From ${track.toLowerCase()}`}
      lanes={LANES}
      lane={open}
      onLane={(next) => {
        keepIdea();
        lane.set(next);
      }}
      ideas={ideas}
      triedId={tried?.id}
      onTry={({ id, made }) => {
        tryIdea(id, made.loops);
        if (!drumsPlayer.on) drumsPlayer.start();
      }}
      onKeep={keepIdea}
      onDrop={dropIdea}
      empty={`${forAll ? "These tracks have" : `${track} has`} no hits to start from.`}
      draw={(made) => <Drawing made={made} from={from} />}
    >
      <Chips
        label="Tracks that change"
        columns={2}
        options={[
          { value: "one", label: `Only ${track.toLowerCase()}` },
          { value: "all", label: "Every track" },
        ]}
        value={forAll ? "all" : "one"}
        onChoose={(next) => {
          keepIdea();
          isForAll.set(next === "all");
        }}
      />
    </Ideas>
  );
};

const HEIGHT = 24;
/** The tracks an idea changes, a row each, for as long as the longest one lasts. What is new is in the accent color. */
const Drawing = ({ made, from }: { made: DrumLoops; from: DrumLoops }) => {
  const old = soundsOfLoops(from.loops);
  const rows = soundsOfLoops(made.loops).flatMap((sound, line) => (sound === old[line] ? [] : [line]));
  const width = Math.max(STEPS, ...rows.map((line) => made.loops[line].length));
  const tall = HEIGHT / rows.length;
  return (
    <svg viewBox={`0 0 ${width} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
      {rows.flatMap((line, y) =>
        Array.from({ length: width }, (_, step) => {
          const loop = made.loops[line];
          const before = from.loops[line];
          const stroke = loop[step % loop.length];
          if (!stroke) return null;
          const was = before[step % before.length];
          const isSame = JSON.stringify(stroke) === JSON.stringify(was);
          const height = tall * 0.85 * (0.25 + (0.75 * stroke.velocity) / 127);
          const wide = stroke.roll ? Math.max(0.9, stroke.roll.steps) : 0.75;
          return (
            <rect
              key={`${line} ${step}`}
              className={isSame ? "" : "new"}
              x={step + 0.1 + (stroke.late ?? 0)}
              y={(y + 1) * tall - height}
              width={Math.min(wide, width - step - 0.1)}
              height={height}
              opacity={stroke.turn ? 0.5 : 1}
            />
          );
        }),
      )}
    </svg>
  );
};
