import { Select, useValue } from "@connorjohnlind/ui";
import { useState } from "react";
import { MOST_EARLY_MS, MOST_LATE_MS } from "./device.ts";
import { useSync } from "./hooks.ts";
import { MAX_BPM, MIN_BPM } from "./link.ts";
import { opened } from "./opened.ts";
import { bpm, device } from "./services.ts";
import { labelOf, tab } from "./tab.ts";

const TIMINGS = Array.from({ length: MOST_EARLY_MS + MOST_LATE_MS + 1 }, (_, i) => MOST_EARLY_MS - i).map((ms) => ({
  value: ms,
  label: ms ? `${Math.abs(ms)} ms ${ms > 0 ? "earlier" : "later"}` : "0, no change",
}));

/** The box or synth that plays the open tab. Each tab has its own. */
export const DeviceSelect = () => {
  const name = useValue(tab);
  const { outputs, picks } = useValue(device.state);
  return (
    <Select
      label={`Play ${labelOf(name)} on`}
      options={
        outputs.length
          ? outputs.map(({ id, name }) => ({ value: id, label: name }))
          : [{ value: "", label: "No device" }]
      }
      value={picks[name]?.id ?? ""}
      onValueChange={(id) => device.choose(name, id)}
      disabled={!picks[name]}
    />
  );
};

/** How early or late notes go out to the open tab's device. */
export const TimingSelect = () => {
  const name = useValue(tab);
  const { picks } = useValue(device.state);
  return (
    <Select
      label="Send notes"
      options={TIMINGS}
      value={device.early(name)}
      onValueChange={(early) => device.setEarly(name, early)}
      disabled={!picks[name]}
    />
  );
};

/** The page's own tempo. A box that sends a clock sets it instead. */
export const Tempo = () => {
  const ownBpm = useValue(bpm);
  const isFollowing = useSync() === "playing";
  const link = useValue(opened);
  const [shownLink, setShownLink] = useState({ link, count: 0 });
  if (shownLink.link !== link) setShownLink({ link, count: shownLink.count + 1 });
  return (
    <label className="tempo">
      {isFollowing ? "Tempo, from the box" : "Tempo in BPM"}
      <input
        // Opening or closing a link changes the tempo, so the field starts over.
        key={shownLink.count}
        type="number"
        disabled={isFollowing}
        inputMode="numeric"
        min={MIN_BPM}
        max={MAX_BPM}
        defaultValue={ownBpm}
        onChange={(event) => {
          const next = event.target.valueAsNumber;
          if (next >= MIN_BPM && next <= MAX_BPM) bpm.set(next);
        }}
      />
    </label>
  );
};
