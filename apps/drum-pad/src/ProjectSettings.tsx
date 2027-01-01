import { type Mode, NOTE_NAMES } from "@connorjohnlind/midi";
import { Button, Select, useValue } from "@connorjohnlind/ui";
import { type ReactNode, useState } from "react";
import { ChannelSelect } from "./components.tsx";
import { ControllerSettings } from "./ControllerSettings.tsx";
import { DeviceSelect, Tempo, TimingSelect } from "./DeviceSettings.tsx";
import { device, harmony } from "./services.ts";
import { TAB_OPTIONS, type TabName } from "./tab.ts";
import { save, saved } from "./settings.ts";
import { bass, setBass } from "./tabs/bass/bass.ts";
import { chords, setOutput } from "./tabs/chords/chords.ts";
import { changeDrums, drums, OWN_CHANNELS } from "./tabs/drums/drums.ts";
import { melodics } from "./tabs/melodics/melodics.ts";
import { keyboardChannel, LINE_NAMES } from "./tabs/melodics/actions.ts";

const KEYS = (["minor", "major"] as Mode[]).flatMap((mode) =>
  NOTE_NAMES.map((name, root) => ({ value: `${root} ${mode}`, label: `${name} ${mode}` })),
);
const PAD_NOTES = [
  { value: 0, label: "Tracks 1–16" },
  { value: OWN_CHANNELS, label: "Channels 1–16" },
  { value: 60, label: "Notes from middle C" },
];
const KEYBOARDS = [
  { value: 0, label: "Its own port" },
  ...Array.from({ length: 16 }, (_, i) => ({ value: i + 1, label: `Channel ${i + 1}` })),
];
const HELD_NOTES = [
  { value: "ring", label: "Keep ringing" },
  { value: "again", label: "Are struck again" },
];
const SPLIT = [
  { value: "one", label: "Share a channel" },
  { value: "each", label: "A channel each" },
];

/** What the whole project shares, the same under every tab. The channels and the rest open below. */
export const ProjectSettings = () => {
  const key = useValue(harmony.key);
  const [isOpen, setIsOpen] = useState(saved.settingsOpen ?? false);
  return (
    <section className="card project" aria-label="Project settings">
      <div className="project-row">
        <Select
          label="Key"
          options={KEYS}
          value={`${key.root} ${key.mode}`}
          onValueChange={(next) => {
            const [root, mode] = next.split(" ");
            harmony.key.set({ root: Number(root), mode: mode as Mode });
          }}
        />
        <Tempo />
        <DeviceSelect />
        <TimingSelect />
        <Button
          type="button"
          variant="ghost"
          aria-expanded={isOpen}
          onClick={() => {
            setIsOpen(!isOpen);
            save("settingsOpen", !isOpen);
          }}
        >
          {isOpen ? "Less" : "Channels"}
        </Button>
      </div>
      {isOpen && (
        <>
          <AutoChannels />
          <DrumsSettings />
          <BassSettings />
          <ChordsSettings />
          <MelodicsSettings />
          <Group title="Controllers">
            <ControllerSettings />
            <KeyboardSelect />
          </Group>
        </>
      )}
    </section>
  );
};

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title}>
    <h2>{title}</h2>
    <div className="settings">{children}</div>
  </section>
);

/** The Auto Channel of every box, which reaches the track that is active there. */
const AutoChannels = () => {
  const { picks } = useValue(device.state);
  const boxes = new Map<string, TabName>(
    TAB_OPTIONS.flatMap(({ value }) => (picks[value] ? [[picks[value].name, value] as const] : [])),
  );
  return (
    boxes.size > 0 && (
      <Group title="Auto Channel, as the box has it">
        {[...boxes].map(([box, name]) => (
          <ChannelSelect
            key={box}
            label={box}
            value={device.autoOf(name)}
            onValueChange={(channel) => device.setAutoOf(name, channel)}
          />
        ))}
      </Group>
    )
  );
};

const DrumsSettings = () => {
  const { channel, firstNote } = useValue(drums);
  return (
    <Group title="Drums">
      <ChannelSelect
        label="Channel"
        value={channel}
        disabled={firstNote === OWN_CHANNELS}
        onValueChange={(next) => changeDrums({ channel: next })}
      />
      <Select
        label="Pads play"
        options={PAD_NOTES}
        value={firstNote}
        onValueChange={(next) => changeDrums({ firstNote: next })}
      />
    </Group>
  );
};

const BassSettings = () => (
  <Group title="Bass">
    <ChannelSelect
      label="Bass channel"
      value={useValue(bass).channel}
      onValueChange={(channel) => setBass({ channel })}
    />
  </Group>
);

const MelodicsSettings = () => {
  const { lines } = useValue(melodics.state);
  return (
    <Group title="Melody">
      {lines.map(({ channel }, id) => (
        <ChannelSelect
          key={id}
          label={`${LINE_NAMES[id]} channel`}
          value={channel}
          onValueChange={(next) => melodics.change(id, { channel: next })}
        />
      ))}
    </Group>
  );
};

const ChordsSettings = () => {
  const { channel, bassChannel, split, strikeAgain } = useValue(chords);
  return (
    <Group title="Chords">
      <ChannelSelect
        label={split ? "First channel" : "Channel"}
        value={channel}
        onValueChange={(next) => setOutput({ channel: next })}
      />
      <ChannelSelect
        label="Bass channel"
        value={bassChannel}
        onValueChange={(next) => setOutput({ bassChannel: next })}
      />
      <Select
        label="Voices"
        options={SPLIT}
        value={split ? "each" : "one"}
        onValueChange={(next) => setOutput({ split: next === "each" })}
      />
      <Select
        label="Notes that stay"
        options={HELD_NOTES}
        value={strikeAgain ? "again" : "ring"}
        onValueChange={(next) => setOutput({ strikeAgain: next === "again" })}
      />
    </Group>
  );
};

const KeyboardSelect = () => (
  <Select
    label="MIDI keyboard"
    options={KEYBOARDS}
    value={useValue(keyboardChannel)}
    onValueChange={keyboardChannel.set}
  />
);
