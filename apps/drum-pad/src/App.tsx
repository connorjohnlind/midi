import { STEPS, type Sync } from "@connorjohnlind/midi";
import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import { useEffect, useState } from "react";
import { ControllerSettings } from "./ControllerSettings.tsx";
import { MOST_EARLY_MS, MOST_LATE_MS } from "./device.ts";
import { MAX_BPM, MIN_BPM } from "./link.ts";
import { keep, opened, type Part, putBack } from "./opened.ts";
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

/** The tempo and bar, or what to do next. */
const Status = () => {
  const { state, message } = useValue(connection);
  const { output } = useValue(device.state);
  const ownBpm = useValue(bpm);
  const link = useValue(opened);
  const [shownLink, setShownLink] = useState({ link, count: 0 });
  if (shownLink.link !== link) setShownLink({ link, count: shownLink.count + 1 });
  const [{ sync, text }, setShown] = useState<{ sync: Sync; text: string }>({ sync: "own", text: "" });

  useEffect(() => {
    const update = () => {
      const { clock, sync, heardTransport } = transport;
      const step = transport.stepAt(performance.now());
      const bar = step === null ? "" : `, bar ${Math.floor(step / STEPS) + 1}`;
      const tempo = clock.bpm ? ` at ${Math.round(clock.bpm)} BPM` : "";
      const next = {
        own: `This page’s tempo${bar}`,
        playing: `Following the box${tempo}${bar}`,
        stopped: `${heardTransport ? "The box is stopped" : "Found the box"}${tempo}. Press play on it.`,
        noClock: "The box sent play, but no clock to follow.",
        lost: "The box’s clock went quiet.",
      }[sync];
      setShown((shown) => (shown.sync === sync && shown.text === next ? shown : { sync, text: next }));
    };
    update();
    const timer = setInterval(update, STATUS_MS);
    return () => clearInterval(timer);
  }, []);

  const setup =
    message || (state === "open" && !output ? "Plug in the box or connect Bluetooth, and it shows up here." : "");
  const hint = output && syncHint(sync, transport.heardTransport);
  return (
    <>
      <div className="status">
        {(sync === "own" || sync === "lost") && (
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
      {hint && !setup && <p className="status-hint">{hint}</p>}
    </>
  );
};

/** What to do when the page and the box aren't playing together. */
function syncHint(sync: Sync, heardTransport: boolean) {
  if (sync === "own")
    return "The box isn’t sending its clock. To play in time with it, turn on Clock Send and Transport Send on it, in Settings > MIDI Config > Sync.";
  if (sync === "stopped" && !heardTransport)
    return "If it’s already playing, stop it and press play again. If nothing changes, turn on Transport Send on it, in Settings > MIDI Config > Sync.";
  if (sync === "noClock") return "Turn on Clock Send on it, in Settings > MIDI Config > Sync, then press play again.";
  if (sync === "lost") return "Press play on the box again, or tap Stop and Start here to use this page’s tempo.";
  return "";
}

const DeviceSettings = () => {
  const { outputs, output, early } = useValue(device.state);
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
    </section>
  );
};
