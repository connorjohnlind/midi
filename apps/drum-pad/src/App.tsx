import { STEPS } from "@connorjohnlind/midi";
import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import { useEffect, useState } from "react";
import { ControllerSettings } from "./ControllerSettings.tsx";
import { MAX_TRIM_MS } from "./device.ts";
import { MAX_BPM, MIN_BPM } from "./link.ts";
import { keep, opened, putBack } from "./opened.ts";
import { bpm, connect, connection, device, transport } from "./services.ts";
import { save, saved } from "./settings.ts";
import { ChordsTab } from "./tabs/chords/ChordsTab.tsx";
import { DrumsTab } from "./tabs/drums/DrumsTab.tsx";
import { MelodicsTab } from "./tabs/melodics/MelodicsTab.tsx";

const STATUS_MS = 250;
const TABS = { drums: DrumsTab, melodics: MelodicsTab, chords: ChordsTab };
type TabName = keyof typeof TABS;
const TAB_OPTIONS = [
  { value: "drums", label: "Drums" },
  { value: "melodics", label: "Melodics" },
  { value: "chords", label: "Chords" },
];
const TRIMS = Array.from({ length: MAX_TRIM_MS * 2 + 1 }, (_, i) => MAX_TRIM_MS - i).map((ms) => ({
  value: ms,
  label: ms ? `${Math.abs(ms)} ms ${ms > 0 ? "earlier" : "later"}` : "0, on the grid",
}));

const linkedTab = (): TabName | null => {
  const link = opened.get();
  return link && "kind" in link ? link.kind : null;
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
      <Status />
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
  const yours = link.kind === "drums" ? "drum pattern" : "loop";
  return (
    <section className="card link-note" aria-label="Link">
      <p role="status">
        Opened from a link{link.bpm ? `, written at ${link.bpm} BPM` : ""}. Your own {yours} is still saved, and Keep
        replaces it.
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

/** The tempo and bar, or what to do next. */
const Status = () => {
  const { state, message } = useValue(connection);
  const { output } = useValue(device.state);
  const ownBpm = useValue(bpm);
  const link = useValue(opened);
  const [shownLink, setShownLink] = useState({ link, count: 0 });
  if (shownLink.link !== link) setShownLink({ link, count: shownLink.count + 1 });
  const [{ isOwn, text }, setShown] = useState({ isOwn: true, text: "" });

  useEffect(() => {
    const update = () => {
      const { clock, ownTempo } = transport;
      const step = transport.stepAt(performance.now());
      const bar = step === null ? "" : `bar ${Math.floor(step / STEPS) + 1}`;
      const tempo = clock.bpm ? `${Math.round(clock.bpm)} BPM from the box` : "Clock found";
      const next = ownTempo ? bar : clock.running ? `${tempo}, ${bar}` : `${tempo}. Press play on the box.`;
      setShown((shown) => (shown.isOwn === ownTempo && shown.text === next ? shown : { isOwn: ownTempo, text: next }));
    };
    update();
    const timer = setInterval(update, STATUS_MS);
    return () => clearInterval(timer);
  }, []);

  const setup =
    message || (state === "open" && !output ? "Plug in the box or connect Bluetooth, and it shows up here." : "");
  return (
    <div className="status">
      {isOwn && (
        <label className="tempo">
          <input
            // Opening or closing a link changes the tempo, so the field starts over.
            key={shownLink.count}
            type="number"
            inputMode="numeric"
            aria-label="Tempo in BPM"
            min={MIN_BPM}
            max={MAX_BPM}
            defaultValue={ownBpm}
            onChange={(event) => {
              const next = event.target.valueAsNumber;
              if (next >= MIN_BPM && next <= MAX_BPM) bpm.set(next);
            }}
          />
          BPM
        </label>
      )}
      <span role="status">{setup || text}</span>
    </div>
  );
};

const DeviceSettings = () => {
  const { outputs, output, trim } = useValue(device.state);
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
      <Select label="Timing trim" options={TRIMS} value={trim} onValueChange={device.setTrim} disabled={!output} />
    </section>
  );
};
