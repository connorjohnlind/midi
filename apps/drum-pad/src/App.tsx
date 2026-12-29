import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import { useEffect, useState } from "react";
import { ControllerSettings } from "./ControllerSettings.tsx";
import { MOST_EARLY_MS, MOST_LATE_MS } from "./device.ts";
import { useSync } from "./hooks.ts";
import { MAX_BPM, MIN_BPM } from "./link.ts";
import { ConnectionNotice } from "./Notice.tsx";
import { keep, opened, type Part, putBack } from "./opened.ts";
import { bpm, connect, connection, device } from "./services.ts";
import { save, saved } from "./settings.ts";
import { ChordsTab } from "./tabs/chords/ChordsTab.tsx";
import { DrumsTab } from "./tabs/drums/DrumsTab.tsx";
import { MelodicsTab } from "./tabs/melodics/MelodicsTab.tsx";

const TABS = { drums: DrumsTab, melodics: MelodicsTab, chords: ChordsTab };
type TabName = keyof typeof TABS;
const TAB_OPTIONS = [
  { value: "drums", label: "Drums" },
  { value: "melodics", label: "Melodics" },
  { value: "chords", label: "Chords" },
];
const TIMINGS = Array.from({ length: MOST_EARLY_MS + MOST_LATE_MS + 1 }, (_, i) => MOST_EARLY_MS - i).map((ms) => ({
  value: ms,
  label: ms ? `${Math.abs(ms)} ms ${ms > 0 ? "earlier" : "later"}` : "0, no change",
}));

const linkedTab = (): TabName | null => {
  const link = opened.get();
  return link && "parts" in link ? link.parts[0] : null;
};

export const App = () => {
  const [tab, setTab] = useState<TabName>(
    linkedTab() ?? (saved.tab && saved.tab in TABS ? (saved.tab as TabName) : "drums"),
  );
  const link = useValue(opened);
  useEffect(() => setTab((shown) => linkedTab() ?? shown), [link]);
  const { state } = useValue(connection);
  const Tab = TABS[tab];

  return (
    <main>
      <h1 className="unseen">midi</h1>
      <Toggle
        options={TAB_OPTIONS}
        value={tab}
        onValueChange={(next) => {
          setTab(next as TabName);
          save("tab", next);
        }}
        ariaLabel="Instrument"
        uniformWidth
        fullWidth
      />
      <ConnectionNotice />
      {state !== "open" && (
        <Button type="button" disabled={state !== "idle"} onClick={connect}>
          Connect MIDI
        </Button>
      )}
      <LinkNote />
      <Tab />
      {state === "open" && <DeviceSettings />}
      {state === "open" && <ControllerSettings />}
    </main>
  );
};

const PART_NAMES: Record<Part, string> = { drums: "drums", melodics: "melodies", chords: "chords" };
const listOf = (names: string[]) => new Intl.ListFormat("en").format(names);

/** Says that a link's pattern is open, and what to do with it. */
const LinkNote = () => {
  const link = useValue(opened);
  if (!link) return null;
  if ("problem" in link) {
    return (
      <section className="card link-note" aria-label="Link">
        <p role="alert">This link’s pattern can’t be opened. {link.problem}</p>
        <div className="actions">
          <Button type="button" variant="ghost" onClick={putBack}>
            Close
          </Button>
        </div>
      </section>
    );
  }
  return (
    <section className="card link-note" aria-label="Link">
      <p role="status">
        Opened {listOf(link.parts.map((part) => PART_NAMES[part]))} from a link
        {link.bpm ? `, written at ${link.bpm} BPM` : ""}. Yours are still saved, and Keep replaces them.
      </p>
      <div className="actions">
        <Button type="button" onClick={keep}>
          Keep
        </Button>
        <Button type="button" variant="ghost" onClick={putBack}>
          Back to mine
        </Button>
      </div>
    </section>
  );
};

const DeviceSettings = () => {
  const { outputs, output, early } = useValue(device.state);
  const sync = useSync();
  return (
    <section className="settings" aria-label="Connection">
      <Select
        label="Device"
        options={
          outputs.length
            ? outputs.map(({ id, name }) => ({ value: id, label: name }))
            : [{ value: "", label: "No device" }]
        }
        value={output?.id ?? ""}
        onValueChange={device.choose}
        disabled={!output}
      />
      <Select label="Send notes" options={TIMINGS} value={early} onValueChange={device.setEarly} disabled={!output} />
      {(sync === "own" || sync === "lost") && <Tempo />}
    </section>
  );
};

/** The page's own tempo, for when no box sends a clock. */
const Tempo = () => {
  const ownBpm = useValue(bpm);
  const link = useValue(opened);
  const [shownLink, setShownLink] = useState({ link, count: 0 });
  if (shownLink.link !== link) setShownLink({ link, count: shownLink.count + 1 });
  return (
    <label className="tempo">
      Tempo in BPM
      <input
        // Opening or closing a link changes the tempo, so the field starts over.
        key={shownLink.count}
        type="number"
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
