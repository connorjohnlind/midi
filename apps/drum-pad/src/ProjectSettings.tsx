import { type LineId, type Mode, NOTE_NAMES } from "@connorjohnlind/midi";
import { Button, Select, Toggle, useValue } from "@connorjohnlind/ui";
import { type ReactNode, useState } from "react";
import { ChannelSelect, Choice } from "./components.tsx";
import { ControllerSettings } from "./ControllerSettings.tsx";
import { DeviceSelect, Tempo, TimingSelect } from "./DeviceSettings.tsx";
import { harmony } from "./services.ts";
import { save, saved } from "./settings.ts";
import { chords, setOutput } from "./tabs/chords/chords.ts";
import { changeDrums, drums, OWN_CHANNELS } from "./tabs/drums/drums.ts";
import { melodics } from "./tabs/melodics/melodics.ts";
import { keyboardChannel } from "./tabs/melodics/phrase.ts";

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
const MOVES = [
  { value: "off", label: "Every step" },
  { value: "on", label: "Every hit" },
];
const OFF_ON = [
  { value: "off", label: "Off" },
  { value: "on", label: "On" },
];
const LINES: { id: LineId; name: string }[] = [
  { id: 0, name: "Line A" },
  { id: 1, name: "Line B" },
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
          <DrumsSettings />
          <MelodicsSettings />
          <ChordsSettings />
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

const MelodicsSettings = () => {
  const { lines, linked, restart } = useValue(melodics.state);
  const change = (part: { linked?: boolean; restart?: boolean }) =>
    melodics.state.set({ ...melodics.state.get(), ...part });
  return (
    <Group title="Melodics">
      {LINES.map(({ id, name }) => (
        <ChannelSelect
          key={id}
          label={`${name} channel`}
          value={lines[id].channel}
          onValueChange={(channel) => melodics.change(id, { channel })}
        />
      ))}
      <Switch label="Restart every 8 bars" value={restart} onValueChange={(next) => change({ restart: next })} />
      <Switch
        label="B plays A’s notes"
        value={linked}
        disabled={lines.some(({ written }) => written)}
        onValueChange={(next) => change({ linked: next })}
      />
      {LINES.map(({ id, name }) => (
        <Switch
          key={id}
          label={`${name}’s row moves`}
          options={MOVES}
          value={lines[id].everyHit}
          onValueChange={(everyHit) => melodics.change(id, { everyHit })}
        />
      ))}
      {LINES.map(({ id, name }) => (
        <Switch
          key={id}
          label={`Chords move ${name}`}
          value={melodics.followsChords(id)}
          // Only notes you wrote have something to move.
          disabled={!melodics.slotsOf(id)}
          onValueChange={(next) => melodics.setFollows(id, next)}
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

type SwitchProps = {
  label: string;
  value: boolean;
  options?: { value: string; label: string }[];
  disabled?: boolean;
  onValueChange: (value: boolean) => void;
};
const Switch = ({ label, value, options = OFF_ON, disabled = false, onValueChange }: SwitchProps) => (
  <Choice label={label}>
    <Toggle
      options={options.map((option) => ({ ...option, disabled }))}
      value={value ? "on" : "off"}
      onValueChange={(next) => onValueChange(next === "on")}
      ariaLabel={label}
      size="xs"
      uniformWidth
      fullWidth
    />
  </Choice>
);
