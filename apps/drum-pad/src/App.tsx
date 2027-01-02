import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { useLayoutEffect } from "react";
import { keep, opened, type Part, putBack } from "./opened.ts";
import { ProjectSettings } from "./ProjectSettings.tsx";
import { connect, connection, device, lookAgain } from "./services.ts";
import { chooseTab, tab as shownTab, TAB_OPTIONS, type TabName } from "./tab.ts";
import { BassTab } from "./tabs/bass/BassTab.tsx";
import { ChordsTab } from "./tabs/chords/ChordsTab.tsx";
import { DrumsTab } from "./tabs/drums/DrumsTab.tsx";
import { MelodicsTab } from "./tabs/melodics/MelodicsTab.tsx";

const TABS = { drums: DrumsTab, bass: BassTab, melodics: MelodicsTab, chords: ChordsTab };

const linkedTab = (): TabName | null => {
  const link = opened.get();
  return link && "parts" in link ? link.parts[0] : null;
};

export const App = () => {
  const tab = useValue(shownTab);
  const link = useValue(opened);
  useLayoutEffect(() => {
    // Shown for the link only. It isn't saved until you keep it.
    const linked = linkedTab();
    if (linked) shownTab.set(linked);
  }, [link]);
  const Tab = TABS[tab];

  return (
    <main>
      <h1 className="unseen">midi</h1>
      <Toggle
        options={[...TAB_OPTIONS]}
        value={tab}
        onValueChange={(next) => chooseTab(next as TabName)}
        ariaLabel="Instrument"
        uniformWidth
        fullWidth
      />
      <ConnectButton />
      <LinkNote />
      <Tab />
      <ProjectSettings />
    </main>
  );
};

/** Stays until a box is connected, and then the menu at the bottom shows which one. */
const ConnectButton = () => {
  const { state } = useValue(connection);
  useValue(device.state);
  if (state === "unsupported" || (state === "open" && device.hasBox())) return null;
  if (state === "open") {
    return (
      <Button type="button" variant="ghost" onClick={lookAgain}>
        Look for a box again
      </Button>
    );
  }
  return (
    <Button type="button" disabled={state !== "idle"} onClick={connect}>
      Connect MIDI
    </Button>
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
