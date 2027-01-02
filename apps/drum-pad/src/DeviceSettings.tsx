import { Select, useValue } from "@connorjohnlind/ui";
import { useState } from "react";
import { MOST_EARLY_MS, MOST_LATE_MS } from "./device.ts";
import { useBoxBpm, useSync } from "./hooks.ts";
import { MAX_BPM, MIN_BPM } from "./link.ts";
import { opened } from "./opened.ts";
import { SOUND } from "./sound/sound.ts";
import { bpm, device } from "./services.ts";
import { labelOf, tab } from "./tab.ts";

const TIMINGS = Array.from({ length: MOST_EARLY_MS + MOST_LATE_MS + 1 }, (_, i) => MOST_EARLY_MS - i).map((ms) => ({
  value: ms,
  label: ms ? `${Math.abs(ms)} ms ${ms > 0 ? "earlier" : "later"}` : "0, no change",
}));

/** The box or synth that plays the open tab, or the page itself. Each tab has its own. */
export const DeviceSelect = () => {
  const name = useValue(tab);
  const { outputs, picks } = useValue(device.state);
  return (
    <Select
      label={`Play ${labelOf(name)} on`}
      options={[...outputs, SOUND].map(({ id, name }) => ({ value: id, label: name }))}
      value={picks[name].id}
      onValueChange={(id) => device.choose(name, id)}
    />
  );
};

/** How early or late notes go out to the open tab's device. */
export const TimingSelect = () => {
  const name = useValue(tab);
  useValue(device.state);
  return (
    <Select
      label="Send notes"
      options={TIMINGS}
      value={device.early(name)}
      onValueChange={(early) => device.setEarly(name, early)}
      disabled={device.isOnSound(name)}
    />
  );
};

/** The page's own tempo, or the one of a box that sends a clock, which sets it instead. */
export const Tempo = () => {
  const ownBpm = useValue(bpm);
  const sync = useSync();
  const boxBpm = useBoxBpm();
  const isFollowing = (sync === "playing" || sync === "stopped") && boxBpm !== null;
  const link = useValue(opened);
  const [shownLink, setShownLink] = useState({ link, count: 0 });
  if (shownLink.link !== link) setShownLink({ link, count: shownLink.count + 1 });
  return (
    <label className="tempo">
      {isFollowing ? "Tempo, from the box" : "Tempo in BPM"}
      <input
        // Opening or closing a link, or following a box, changes the tempo, so the field starts over.
        key={isFollowing ? "box" : shownLink.count}
        type="number"
        disabled={isFollowing}
        inputMode="numeric"
        min={MIN_BPM}
        max={MAX_BPM}
        {...(isFollowing ? { value: boxBpm, readOnly: true } : { defaultValue: ownBpm })}
        onChange={(event) => {
          const next = event.target.valueAsNumber;
          if (next >= MIN_BPM && next <= MAX_BPM) bpm.set(next);
        }}
      />
    </label>
  );
};
